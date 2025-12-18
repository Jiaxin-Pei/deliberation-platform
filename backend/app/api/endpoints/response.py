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
import json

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

@router.get("/deliberation/{deliberation_id}/count")
def get_response_count(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    include_flagged: bool = Query(True, description="Include flagged responses")
):
    """Get the total count of responses for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    count = response_crud.get_response_count(
        db=db,
        deliberation_id=deliberation_id,
        include_flagged=include_flagged
    )
    
    return {"total_responses": count}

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
    
    # Allow multiple responses - each submission gets a new session ID
    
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

@router.get("/deliberation/{deliberation_id}/module/{module_id}/vote-statistics")
def get_comment_vote_statistics(
    deliberation_id: UUID,
    module_id: str,
    db: Session = Depends(get_db),
    x_access_code: Optional[str] = Header(None, alias="X-Access-Code"),
    include_flagged: bool = Query(False, description="Include flagged responses")
):
    """Get vote statistics for a comment voting module (public endpoint)."""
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
    
    return response_crud.calculate_comment_vote_statistics(
        db=db,
        deliberation_id=deliberation_id,
        comment_voting_module_id=module_id,
        include_flagged=include_flagged
    )

@router.get("/deliberation/{deliberation_id}/export")
def export_responses(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export all responses for a deliberation as CSV with expanded columns and metadata."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Check if user is the creator of the deliberation
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to export responses")
    
    responses = response_crud.get_all_responses(db=db, deliberation_id=deliberation_id)
    
    # Get all modules from the deliberation config
    modules = deliberation.config.get('modules', []) if deliberation.config else []
    
    # Filter out plaintext modules (they don't have responses)
    response_modules = [m for m in modules if m.get('type') != 'plaintext']
    
    # Sort modules by page and order
    response_modules.sort(key=lambda m: (m.get('pageIndex', 0), modules.index(m)))
    
    # Create CSV content
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Build header row with expanded columns
    headers = [
        'ID', 'Session ID', 'Vote', 'Opinion Text', 'Submitted At',
        'Is Flagged', 'Flagged By', 'Flagged At', 'Flag Reason',
        'Access Type', 'Group/Participant Name', 'Participation Code', 'Access Granted At',
        'Participation URL', 'Page Visit Timestamps', 'Module Status'
    ]
    
    # Helper function to generate display names for modules, including descriptions when titles are duplicated
    def get_module_display_name(modules, current_module):
        module_title = current_module.get('title', current_module.get('question', f"Module {current_module.get('id', '')}"))
        
        # Find modules with the same title (excluding plaintext modules)
        modules_with_same_title = [
            m for m in modules 
            if m.get('title') == module_title and m.get('type') != 'plaintext'
        ]
        
        # If there are multiple modules with the same title, include description
        if len(modules_with_same_title) > 1 and current_module.get('description'):
            return f"{module_title}: {current_module.get('description')}"
        
        return module_title

    # Add individual module columns
    for module in response_modules:
        module_display_name = get_module_display_name(modules, module)
        headers.append(f"{module_display_name} ({module.get('type', 'unknown')})")
        
        # Add message timestamps column for AI chatbot modules
        if module.get('type') == 'ai_chatbot':
            headers.append(f"{module_display_name} - Message Timestamps")
    
    # Add full response metadata at the end
    headers.append('Full Response Metadata (JSON)')
    
    writer.writerow(headers)
    
    # Write data rows
    for response in responses:
        metadata = response.response_metadata or {}
        access_control = metadata.get('_access_control', {})
        
        # Build basic row data
        row = [
            response.id,
            response.session_id,
            response.vote,
            response.opinion_text or '',
            response.created_at.isoformat(),
            response.is_flagged,
            response.flagged_by,
            response.flagged_at.isoformat() if response.flagged_at else '',
            response.flag_reason or '',
            
            # Access control columns
            access_control.get('type', 'unknown'),
            access_control.get('group_name', access_control.get('participant_name', '')),
            access_control.get('participation_code', ''),
            access_control.get('access_granted_at', ''),
            
            # Participation URL
            metadata.get('_participation_url', ''),
            
            # Page visit timestamps
            _format_page_visits(metadata.get('_page_visits', {})),
            
            # Module status
            _format_module_status(metadata.get('_module_status', {}))
        ]
        
        # Add module response columns
        for module in response_modules:
            module_id = module.get('id', '')
            module_type = module.get('type', 'unknown')
            module_response = metadata.get(module_id)
            
            # Format module response based on type
            formatted_response = _format_module_response(module_response, module_type)
            row.append(formatted_response)
            
            # Add message timestamps for AI chatbot modules
            if module.get('type') == 'ai_chatbot':
                message_timestamps = _format_ai_chatbot_timestamps(module_response)
                row.append(message_timestamps)
        
        # Add full metadata as JSON
        row.append(json.dumps(metadata))
        
        writer.writerow(row)
    
    output.seek(0)
    
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=responses_{deliberation_id}.csv"}
    )


def _format_page_visits(page_visits: dict) -> str:
    """Format page visit timestamps for CSV export."""
    if not page_visits:
        return ''
    
    formatted_visits = []
    for page_index, timestamp in sorted(page_visits.items(), key=lambda x: int(x[0])):
        try:
            # Parse ISO timestamp and format as readable time
            dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            formatted_time = dt.strftime('%H:%M:%S')
            formatted_visits.append(f"Page {int(page_index) + 1}: {formatted_time}")
        except (ValueError, AttributeError):
            formatted_visits.append(f"Page {int(page_index) + 1}: {timestamp}")
    
    return '; '.join(formatted_visits)


def _format_module_response(response_data: any, module_type: str) -> str:
    """Format module response for CSV export based on module type."""
    if response_data is None:
        return ''
    
    try:
        if module_type == 'text':
            if isinstance(response_data, dict):
                return str(response_data.get('value', response_data.get('text', '')))
            return str(response_data)
        
        elif module_type == 'likert':
            if isinstance(response_data, dict):
                return str(response_data.get('value', response_data.get('rating', '')))
            return str(response_data)
        
        elif module_type == 'select':
            if isinstance(response_data, dict):
                return str(response_data.get('value', response_data.get('selected', '')))
            return str(response_data)
        
        elif module_type == 'vote':
            if isinstance(response_data, dict):
                vote = response_data.get('vote', response_data.get('value', ''))
                comment = response_data.get('comment', '')
                if comment:
                    return f"Vote: {vote} | Comment: {comment}"
                return f"Vote: {vote}"
            return str(response_data)
        
        elif module_type == 'ai_chatbot':
            if isinstance(response_data, dict):
                messages = response_data.get('messages', [])
                if messages:
                    # Return messages as JSON string
                    return json.dumps(messages)
                return response_data.get('summary', 'No messages')
            return str(response_data)
        
        elif module_type == 'comment_voting':
            if isinstance(response_data, dict):
                # Comment voting data is stored as a dict with comment IDs as keys
                # Filter out metadata keys (starting with '_')
                votes = {k: v for k, v in response_data.items() if not k.startswith('_')}
                if votes:
                    # Return votes as JSON string
                    return json.dumps(votes)
                return json.dumps({})  # Empty object for no votes
            return str(response_data)
        
        elif module_type == 'distribution':
            if isinstance(response_data, dict):
                return str(response_data.get('value', response_data.get('distribution', '')))
            return str(response_data)
        
        elif module_type == 'face_of_crowd':
            if isinstance(response_data, dict):
                return str(response_data.get('value', response_data.get('selection', '')))
            return str(response_data)
        
        else:
            # For any other type, convert to JSON if it's a dict/object, otherwise string
            if isinstance(response_data, dict):
                return json.dumps(response_data)
            return str(response_data)
    
    except Exception as e:
        # If there's any error in formatting, return the raw data as JSON if possible, otherwise string
        try:
            if isinstance(response_data, dict):
                return json.dumps(response_data)
            return str(response_data)
        except:
            return str(response_data)


def _format_ai_chatbot_timestamps(response_data: any) -> str:
    """Format AI chatbot message timestamps for CSV export."""
    if not isinstance(response_data, dict):
        return ''
    
    messages = response_data.get('messages', [])
    if not messages:
        return ''
    
    formatted_timestamps = []
    for msg in messages:
        role = msg.get('role', 'unknown')
        timestamp = msg.get('timestamp', '')
        if timestamp:
            try:
                # Parse ISO timestamp and format as readable time
                dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
                formatted_time = dt.strftime('%Y-%m-%d %H:%M:%S')
                icon = '👤' if role == 'user' else '🤖'
                formatted_timestamps.append(f"{icon} {formatted_time}")
            except (ValueError, AttributeError):
                icon = '👤' if role == 'user' else '🤖'
                formatted_timestamps.append(f"{icon} {timestamp}")
    
    return '; '.join(formatted_timestamps)


def _format_module_status(module_status: dict) -> str:
    """Format module status information for CSV display."""
    if not module_status:
        return "No status data"
    
    status_summary = []
    
    for module_id, status in module_status.items():
        if isinstance(status, dict):
            module_title = status.get('title', status.get('id', 'Unknown'))
            
            if not status.get('isVisible', True):
                status_summary.append(f"{module_title}: Hidden")
            elif status.get('isDisabled', False):
                status_summary.append(f"{module_title}: Disabled")
            else:
                status_summary.append(f"{module_title}: Visible")
    
    return "; ".join(status_summary) if status_summary else "All modules visible"

@router.delete("/{response_id}")
def delete_response(
    response_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a single response (admin only)."""
    response = response_crud.get_response(db=db, response_id=response_id)
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")
    
    # Check if user is the creator of the deliberation
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete responses")
    
    success = response_crud.delete_response(db=db, response_id=response_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete response")
    
    return {"message": "Response deleted successfully"}

@router.post("/batch/delete")
def delete_responses_batch(
    response_ids: List[int],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete multiple responses at once (admin only)."""
    if not response_ids:
        raise HTTPException(status_code=400, detail="No response IDs provided")
    
    # Verify all responses exist and belong to deliberations owned by the user
    deleted_count = 0
    errors = []
    
    for response_id in response_ids:
        try:
            response = response_crud.get_response(db=db, response_id=response_id)
            if not response:
                errors.append(f"Response {response_id} not found")
                continue
            
            # Check if user is the creator of the deliberation
            deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=response.deliberation_id)
            if not deliberation or deliberation.creator_id != current_user.id:
                errors.append(f"Not authorized to delete response {response_id}")
                continue
            
            success = response_crud.delete_response(db=db, response_id=response_id)
            if success:
                deleted_count += 1
            else:
                errors.append(f"Failed to delete response {response_id}")
        except Exception as e:
            errors.append(f"Error deleting response {response_id}: {str(e)}")
    
    return {
        "message": f"Deleted {deleted_count} response(s)",
        "deleted_count": deleted_count,
        "errors": errors if errors else None
    } 