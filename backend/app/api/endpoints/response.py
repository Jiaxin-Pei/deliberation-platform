from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from sqlalchemy.orm import Session
from uuid import UUID
from datetime import datetime
from fastapi.responses import StreamingResponse
from ...core.deps import get_db, get_current_user, get_session_id
from ...crud import response as response_crud, deliberation as deliberation_crud, participant as participant_crud
from ...schemas.response import Response, ResponseCreate, ResponseUpdate, ResponseFlagCreate
from ...schemas.deliberation import DeliberationStatus
from ...models.user import User
import csv
import io

router = APIRouter()

@router.get("/deliberation/{deliberation_id}", response_model=List[Response])
def list_responses(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    include_flagged: bool = Query(True, description="Include flagged responses")
):
    """List all responses for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    return response_crud.get_responses(
        db=db,
        deliberation_id=deliberation_id,
        skip=skip,
        limit=limit,
        include_flagged=include_flagged
    )

@router.get("/deliberation/{deliberation_id}/flagged", response_model=List[Response])
def list_flagged_responses(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100)
):
    """List all flagged responses for a deliberation (admin only)."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Check if user is the creator of the deliberation
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to view flagged responses")
    
    return response_crud.get_flagged_responses(
        db=db,
        deliberation_id=deliberation_id,
        skip=skip,
        limit=limit
    )

@router.post("/deliberation/{deliberation_id}", response_model=Response)
def create_response(
    deliberation_id: UUID,
    response: ResponseCreate,
    db: Session = Depends(get_db),
    session_id: str = Depends(get_session_id),
    x_access_code: Optional[str] = Header(None, alias="X-Access-Code")
):
    """Create a new anonymous response for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.status != DeliberationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    # Validate access control
    if deliberation.access_type == 'group_code':
        if not x_access_code:
            raise HTTPException(status_code=401, detail="Access code required for this deliberation")
        
        # Check if the provided access code is valid
        valid_codes = [group.get('code', '') for group in deliberation.access_groups if group.get('code')]
        if x_access_code not in valid_codes:
            raise HTTPException(status_code=403, detail="Invalid access code")
    
    elif deliberation.access_type == 'individual_participation_code':
        if not x_access_code:
            raise HTTPException(status_code=401, detail="Participation code required for this deliberation")
        
        # Check if the provided participation code is valid
        participant = participant_crud.get_participant_by_code(db, deliberation_id, x_access_code)
        if not participant or not participant.is_active:
            raise HTTPException(status_code=403, detail="Invalid participation code")
    
    # Check if response already exists for this session
    existing_response = response_crud.get_response_by_session(
        db=db, 
        deliberation_id=deliberation_id, 
        session_id=session_id
    )
    if existing_response:
        raise HTTPException(status_code=400, detail="Response already exists for this session")
    
    # Create a copy of the response metadata to avoid modifying the original
    response_metadata = response.response_metadata.copy() if response.response_metadata else {}
    
    # Track when the response was submitted
    response_metadata['_submitted_at'] = datetime.utcnow().isoformat()
    
    # Add access control metadata
    if deliberation.access_type == 'group_code' and x_access_code:
        # Find the matching group
        matching_group = None
        for group in deliberation.access_groups:
            if group.get('code') == x_access_code:
                matching_group = group
                break
        
        # Get the access_granted_at from frontend metadata or set current time
        access_granted_at = (
            response_metadata.get('_access_control', {}).get('access_granted_at') or 
            datetime.utcnow().isoformat()
        )
        
        response_metadata['_access_control'] = {
            'type': 'group_code',
            'group_name': matching_group.get('name', '') if matching_group else '',
            'group_id': matching_group.get('id', '') if matching_group else '',
            'participation_code': x_access_code,
            'access_granted_at': access_granted_at
        }
    
    elif deliberation.access_type == 'individual_participation_code' and x_access_code:
        # Find the matching participant
        from ...crud.participant import get_participant_by_code
        participant = get_participant_by_code(db, deliberation_id, x_access_code)
        
        # Get the access_granted_at from frontend metadata or set current time
        access_granted_at = (
            response_metadata.get('_access_control', {}).get('access_granted_at') or 
            datetime.utcnow().isoformat()
        )
        
        response_metadata['_access_control'] = {
            'type': 'individual_participation_code',
            'participant_id': participant.id if participant else None,
            'participant_email': participant.email if participant else '',
            'participant_name': participant.full_name if participant else '',
            'participation_code': x_access_code,
            'access_granted_at': access_granted_at
        }
    else:
        # Get the access_granted_at from frontend metadata or set current time
        access_granted_at = (
            response_metadata.get('_access_control', {}).get('access_granted_at') or 
            datetime.utcnow().isoformat()
        )
        
        response_metadata['_access_control'] = {
            'type': 'public',
            'access_granted_at': access_granted_at
        }
    
    # Create response with all required fields
    response_data = ResponseCreate(
        deliberation_id=deliberation_id,
        session_id=session_id,
        vote=response.vote,
        opinion_text=response.opinion_text,
        response_metadata=response_metadata
    )
    
    created_response = response_crud.create_response(
        db=db,
        response=response_data
    )
    
    # Mark participant as responded if using individual participation code
    if deliberation.access_type == 'individual_participation_code' and x_access_code:
        participant = get_participant_by_code(db, deliberation_id, x_access_code)
        if participant:
            from ...crud.participant import mark_participant_responded
            mark_participant_responded(db, participant.id)
    
    return created_response

@router.post("/{response_id}/flag", response_model=Response)
def flag_response(
    response_id: int,
    flag_data: ResponseFlagCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Flag a response as harmful (admin only)."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    
    # Check if user is the creator of the deliberation
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to flag responses")
    
    # Allow updating the reason if already flagged, otherwise flag the response
    reason = flag_data.reason.strip() if flag_data.reason else None
    if not reason:  # Convert empty strings to None
        reason = None
        
    if response.is_flagged:
        # Update the reason for an already flagged response
        response.flag_reason = reason
        db.commit()
        db.refresh(response)
        flagged_response = response
    else:
        # Flag the response for the first time
        flagged_response = response_crud.flag_response(
            db=db,
            response_id=response_id,
            user_id=current_user.id,
            reason=reason
        )
    
    return flagged_response

@router.post("/{response_id}/unflag", response_model=Response)
def unflag_response(
    response_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Remove flag from a response (admin only)."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    
    # Check if user is the creator of the deliberation
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to unflag responses")
    
    # Check if response is actually flagged
    if not response.is_flagged:
        raise HTTPException(status_code=400, detail="Response is not flagged")
    
    unflagged_response = response_crud.unflag_response(
        db=db,
        response_id=response_id
    )
    
    return unflagged_response

@router.get("/deliberation/{deliberation_id}/module/{module_id}", response_model=List[Any])
def get_module_responses(
    deliberation_id: UUID,
    module_id: str,
    db: Session = Depends(get_db),
    include_flagged: bool = Query(False, description="Include flagged responses")
):
    """Get all responses for a specific module in a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    if deliberation.status != DeliberationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    return response_crud.get_module_responses(
        db=db,
        deliberation_id=deliberation_id,
        module_id=module_id,
        include_flagged=include_flagged
    )

@router.get("/deliberation/{deliberation_id}/module/{module_id}/public", response_model=List[Any])
def get_public_module_responses(
    deliberation_id: UUID,
    module_id: str,
    db: Session = Depends(get_db),
    x_access_code: Optional[str] = Header(None, alias="X-Access-Code"),
    include_flagged: bool = Query(False, description="Include flagged responses")
):
    """Get all responses for a specific module in a deliberation (public endpoint)."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    # Validate access control for protected deliberations
    if deliberation.access_type == 'group_code':
        if not x_access_code:
            raise HTTPException(status_code=401, detail="Access code required for this deliberation")
        
        # Check if the provided access code is valid
        valid_codes = [group.get('code', '') for group in deliberation.access_groups if group.get('code')]
        if x_access_code not in valid_codes:
            raise HTTPException(status_code=403, detail="Invalid access code")
    
    elif deliberation.access_type == 'individual_participation_code':
        if not x_access_code:
            raise HTTPException(status_code=401, detail="Participation code required for this deliberation")
        
        # Check if the provided participation code is valid
        participant = participant_crud.get_participant_by_code(db, deliberation_id, x_access_code)
        if not participant or not participant.is_active:
            raise HTTPException(status_code=403, detail="Invalid participation code")
    
    return response_crud.get_module_responses(
        db=db,
        deliberation_id=deliberation_id,
        module_id=module_id,
        include_flagged=include_flagged
    )

@router.get("/deliberation/{deliberation_id}/export")
def export_responses(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export all responses for a deliberation as CSV."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Check if user is the creator of the deliberation
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to export responses")
    
    responses = response_crud.get_all_responses(db=db, deliberation_id=deliberation_id)
    
    # Create CSV content
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write headers
    writer.writerow([
        'ID', 'Session ID', 'Vote', 'Opinion Text', 'Created At',
        'Is Flagged', 'Flagged By', 'Flagged At', 'Flag Reason', 'Response Metadata'
    ])
    
    # Write data
    for response in responses:
        writer.writerow([
            response.id,
            response.session_id,
            response.vote,
            response.opinion_text or '',
            response.created_at.isoformat(),
            response.is_flagged,
            response.flagged_by,
            response.flagged_at.isoformat() if response.flagged_at else '',
            response.flag_reason or '',
            str(response.response_metadata)
        ])
    
    output.seek(0)
    
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=responses_{deliberation_id}.csv"}
    ) 