from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from sqlalchemy.orm import Session
from uuid import UUID
from datetime import datetime
from fastapi.responses import StreamingResponse
from ...core.deps import get_db, get_current_user, get_session_id
from ...crud import response as response_crud, deliberation as deliberation_crud, participant as participant_crud
from ...schemas.response import Response, ResponseCreate, ResponseUpdate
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
    limit: int = Query(100, ge=1, le=100)
):
    """List all responses for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    return response_crud.get_responses(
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
        
        # Check if the provided participation code exists in the participants table
        from ...crud.participant import get_participant_by_code
        participant = get_participant_by_code(db, deliberation_id, x_access_code)
        if not participant:
            raise HTTPException(status_code=403, detail="Invalid participation code")
        
        if not participant.is_active:
            raise HTTPException(status_code=403, detail="Participation code is not active")
        
        if participant.has_responded:
            raise HTTPException(
                status_code=403, 
                detail="You have already completed this deliberation and cannot submit another response."
            )
    
    # Check if session has already responded
    existing_response = response_crud.get_response_by_session(
        db=db,
        deliberation_id=deliberation_id,
        session_id=session_id
    )
    if existing_response:
        raise HTTPException(status_code=400, detail="You have already submitted a response")
    
    # Add access control information to response metadata
    response_metadata = response.metadata if hasattr(response, "metadata") else response.response_metadata
    if not response_metadata:
        response_metadata = {}
    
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

@router.get("/{response_id}", response_model=Response)
def get_response(
    response_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific response by ID."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return response

@router.put("/{response_id}", response_model=Response)
def update_response(
    response_id: int,
    response_update: ResponseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a response."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return response_crud.update_response(
        db=db,
        response_id=response_id,
        response=response_update
    )

@router.delete("/{response_id}")
def delete_response(
    response_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a response."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    success = response_crud.delete_response(db=db, response_id=response_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete response")
    return {"message": "Response deleted successfully"}

@router.get("/deliberation/{deliberation_id}/stats", response_model=Dict[str, Any])
def get_response_stats(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get statistics for a deliberation's responses."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Only allow stats access if user is creator or deliberation allows visualization
    if not (deliberation.creator_id == current_user.id if current_user else False) and not deliberation.allow_visualization:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return response_crud.get_response_stats(
        db=db,
        deliberation_id=deliberation_id
    )

@router.get("/deliberation/{deliberation_id}/module/{module_id}", response_model=List[Any])
def get_module_responses(
    deliberation_id: UUID,
    module_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get all responses for a specific module in a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Allow access if user is creator or deliberation allows visualization
    if not (deliberation.creator_id == current_user.id if current_user else False) and not deliberation.allow_visualization:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Get the module data
    return response_crud.get_module_responses(
        db=db,
        deliberation_id=deliberation_id,
        module_id=module_id
    )

@router.get("/deliberation/{deliberation_id}/module/{module_id}/public", response_model=List[Any])
def get_public_module_responses(
    deliberation_id: UUID,
    module_id: str,
    db: Session = Depends(get_db),
    x_access_code: Optional[str] = Header(None, alias="X-Access-Code")
):
    """Get all responses for a specific module in a deliberation (public access) with access control validation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Only allow access if the deliberation is active or paused
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    # Validate access control for group code deliberations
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
        
        # Check if the provided participation code exists in the participants table
        from ...crud.participant import get_participant_by_code
        participant = get_participant_by_code(db, deliberation_id, x_access_code)
        if not participant:
            raise HTTPException(status_code=403, detail="Invalid participation code")
        
        if not participant.is_active:
            raise HTTPException(status_code=403, detail="Participation code is not active")
    
    # Get the module data
    return response_crud.get_module_responses(
        db=db,
        deliberation_id=deliberation_id,
        module_id=module_id
    )

@router.get("/deliberation/{deliberation_id}/export", response_class=StreamingResponse)
def export_responses_csv(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export all responses for a deliberation as CSV - requires admin/creator authentication."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Only allow access if user is creator
    if not (deliberation.creator_id == current_user.id):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Get all responses without pagination
    responses = response_crud.get_all_responses(db=db, deliberation_id=deliberation_id)
    
    # Create a CSV output buffer
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Get module configuration to determine column headers
    modules = []
    if deliberation.config and "modules" in deliberation.config:
        modules = [
            module for module in deliberation.config["modules"] 
            if module.get("type") != "plaintext"  # Exclude modules that don't collect data
        ]
        
        # Sort modules by page and position
        modules.sort(key=lambda m: (m.get("pageIndex", 0), m.get("id", "")))
    
    # Write header row
    headers = ["Response ID", "Session ID", "Submission Date", "Page Visit Timestamps", 
               "Access Type", "Group Name", "Group ID", "Participation Code", "Access Granted At"]
    for module in modules:
        module_title = module.get("title") or module.get("id", "Unnamed Module")
        headers.append(module_title)
        
        # Add timestamp column for AI chatbot modules
        if module.get("type") == "ai_chatbot":
            headers.append(f"{module_title} - Message Timestamps")
    
    writer.writerow(headers)
    
    # Write data rows
    for response in responses:
        row = [
            response.id,
            response.session_id,
            response.created_at.isoformat()
        ]
        
        # Add page visit timestamps
        page_visits = response.response_metadata.get("_page_visits", {}) if response.response_metadata else {}
        if page_visits:
            try:
                import json
                page_visits_str = json.dumps(page_visits)
            except:
                page_visits_str = str(page_visits)
        else:
            page_visits_str = ""
        row.append(page_visits_str)
        
        # Add access control information
        access_control = response.response_metadata.get("_access_control", {}) if response.response_metadata else {}
        row.append(access_control.get("type", ""))
        row.append(access_control.get("group_name", ""))
        row.append(access_control.get("group_id", ""))
        row.append(access_control.get("participation_code", ""))
        row.append(access_control.get("access_granted_at", ""))
        
        # Add module data
        for module in modules:
            module_id = module.get("id", "")
            value = response.response_metadata.get(module_id, "") if response.response_metadata else ""
            
            # Handle complex values (convert to string representation)
            if isinstance(value, dict) or isinstance(value, list):
                try:
                    import json
                    value = json.dumps(value)
                except:
                    value = str(value)
            
            row.append(value)
            
            # Add message timestamps for AI chatbot modules
            if module.get("type") == "ai_chatbot":
                timestamps_str = ""
                if isinstance(response.response_metadata.get(module_id), dict):
                    messages = response.response_metadata[module_id].get("messages", [])
                    if isinstance(messages, list):
                        timestamps = []
                        for msg in messages:
                            if isinstance(msg, dict) and "timestamp" in msg and "role" in msg:
                                role_emoji = "👤" if msg["role"] == "user" else "🤖" if msg["role"] == "assistant" else "⚙️"
                                timestamps.append(f"{role_emoji} {msg['timestamp']}")
                        timestamps_str = "; ".join(timestamps)
                row.append(timestamps_str)
        
        writer.writerow(row)
    
    # Prepare the response
    output.seek(0)
    
    # Create a filename based on the deliberation title
    sanitized_title = ''.join(c if c.isalnum() else '_' for c in deliberation.title)
    filename = f"{sanitized_title}_responses.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    ) 