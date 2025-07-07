from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from uuid import UUID
import csv
import io
from ...core.deps import get_db, get_current_user
from ...crud import participant as participant_crud, deliberation as deliberation_crud
from ...schemas.participant import (
    Participant,
    ParticipantCreate,
    ParticipantUpdate,
    ParticipantBatchCreate,
    ParticipantBatchUpdate,
    ParticipantBatchDelete,
    ParticipantCodeRegeneration,
    ParticipantSearchFilter,
    ParticipantBatchResult,
    ParticipantListResponse,
    CodeGenerationPreference
)
from ...models.user import User

router = APIRouter()

@router.get("/deliberation/{deliberation_id}", response_model=ParticipantListResponse)
def list_participants(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    email: Optional[str] = Query(None, description="Search by email"),
    full_name: Optional[str] = Query(None, description="Search by full name"),
    has_responded: Optional[bool] = Query(None, description="Filter by response status"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    participation_code: Optional[str] = Query(None, description="Search by participation code")
):
    """List participants for a deliberation with filtering and pagination."""
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Create search filter
    search_filter = ParticipantSearchFilter(
        email=email,
        full_name=full_name,
        has_responded=has_responded,
        is_active=is_active,
        participation_code=participation_code
    )
    
    # Calculate pagination
    skip = (page - 1) * page_size
    
    # Get participants
    participants, total_count = participant_crud.get_participants(
        db=db,
        deliberation_id=deliberation_id,
        skip=skip,
        limit=page_size,
        search_filter=search_filter
    )
    
    # Calculate pagination info
    total_pages = (total_count + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return ParticipantListResponse(
        participants=participants,
        total=total_count,
        page=page,
        page_size=page_size,
        has_next=has_next,
        has_previous=has_previous
    )

@router.post("/deliberation/{deliberation_id}", response_model=Participant)
def create_participant(
    deliberation_id: UUID,
    participant: ParticipantCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new participant for a deliberation."""
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Check for existing participant with same email
    existing_participants, _ = participant_crud.get_participants(
        db=db,
        deliberation_id=deliberation_id,
        search_filter=ParticipantSearchFilter(email=participant.email)
    )
    if existing_participants:
        raise HTTPException(status_code=400, detail="Participant with this email already exists")
    
    return participant_crud.create_participant(
        db=db,
        participant=participant,
        deliberation_id=deliberation_id
    )

@router.post("/deliberation/{deliberation_id}/batch", response_model=ParticipantBatchResult)
def create_participants_batch(
    deliberation_id: UUID,
    batch_data: ParticipantBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create multiple participants in batch."""
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Set deliberation_id from URL path parameter
    batch_data.deliberation_id = deliberation_id
    
    # Validate that deliberation_id is set
    if not batch_data.deliberation_id:
        raise HTTPException(status_code=400, detail="Deliberation ID is required")
    
    return participant_crud.create_participants_batch(db=db, batch_data=batch_data)

@router.post("/deliberation/{deliberation_id}/batch/validate", response_model=ParticipantBatchResult)
def validate_participants_batch(
    deliberation_id: UUID,
    batch_data: ParticipantBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Validate participants for batch creation without actually creating them."""
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Set deliberation_id from URL path parameter
    batch_data.deliberation_id = deliberation_id
    
    # Validate that deliberation_id is set
    if not batch_data.deliberation_id:
        raise HTTPException(status_code=400, detail="Deliberation ID is required")
    
    return participant_crud.validate_participants_batch(db=db, batch_data=batch_data)

@router.get("/{participant_id}", response_model=Participant)
def get_participant(
    participant_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific participant by ID."""
    participant = participant_crud.get_participant(db=db, participant_id=participant_id)
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found")
    
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return participant

@router.put("/{participant_id}", response_model=Participant)
def update_participant(
    participant_id: int,
    participant_update: ParticipantUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a participant."""
    participant = participant_crud.get_participant(db=db, participant_id=participant_id)
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found")
    
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Check for email conflicts if email is being updated
    if participant_update.email and participant_update.email != participant.email:
        existing_participants, _ = participant_crud.get_participants(
            db=db,
            deliberation_id=participant.deliberation_id,
            search_filter=ParticipantSearchFilter(email=participant_update.email)
        )
        if existing_participants:
            raise HTTPException(status_code=400, detail="Another participant with this email already exists")
    
    updated_participant = participant_crud.update_participant(
        db=db,
        participant_id=participant_id,
        participant=participant_update
    )
    
    if not updated_participant:
        raise HTTPException(status_code=500, detail="Failed to update participant")
    
    return updated_participant

@router.put("/batch/update", response_model=ParticipantBatchResult)
def update_participants_batch(
    batch_data: ParticipantBatchUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update multiple participants in batch."""
    # Check permissions for all participants
    participants = []
    for participant_id in batch_data.participant_ids:
        participant = participant_crud.get_participant(db=db, participant_id=participant_id)
        if not participant:
            raise HTTPException(status_code=404, detail=f"Participant {participant_id} not found")
        
        deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
        if not deliberation or deliberation.creator_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not enough permissions")
        
        participants.append(participant)
    
    return participant_crud.update_participants_batch(db=db, batch_data=batch_data)

@router.delete("/{participant_id}")
def delete_participant(
    participant_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a participant."""
    participant = participant_crud.get_participant(db=db, participant_id=participant_id)
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found")
    
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if not deliberation or deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    success = participant_crud.delete_participant(db=db, participant_id=participant_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete participant")
    
    return {"message": "Participant deleted successfully"}

@router.delete("/batch/delete", response_model=ParticipantBatchResult)
def delete_participants_batch(
    batch_data: ParticipantBatchDelete,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete multiple participants in batch."""
    # Check permissions for all participants
    for participant_id in batch_data.participant_ids:
        participant = participant_crud.get_participant(db=db, participant_id=participant_id)
        if not participant:
            raise HTTPException(status_code=404, detail=f"Participant {participant_id} not found")
        
        deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
        if not deliberation or deliberation.creator_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return participant_crud.delete_participants_batch(db=db, batch_data=batch_data)

@router.put("/batch/regenerate-codes", response_model=ParticipantBatchResult)
def regenerate_participation_codes(
    regeneration_data: ParticipantCodeRegeneration,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Regenerate participation codes for multiple participants."""
    # Check permissions for all participants
    for participant_id in regeneration_data.participant_ids:
        participant = participant_crud.get_participant(db=db, participant_id=participant_id)
        if not participant:
            raise HTTPException(status_code=404, detail=f"Participant {participant_id} not found")
        
        deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
        if not deliberation or deliberation.creator_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return participant_crud.regenerate_participation_codes(db=db, regeneration_data=regeneration_data)

@router.get("/token/{token}", response_model=Participant)
def get_participant_by_token(
    token: str,
    db: Session = Depends(get_db)
):
    """Get a participant by their participation code."""
    participant = participant_crud.get_participant_by_token(db=db, token=token)
    if not participant:
        raise HTTPException(status_code=404, detail="Invalid or expired token")
    return participant

@router.put("/{participant_id}/respond", response_model=Participant)
def mark_participant_responded(
    participant_id: int,
    db: Session = Depends(get_db)
):
    """Mark a participant as having responded."""
    participant = participant_crud.get_participant(db=db, participant_id=participant_id)
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found")
    
    return participant_crud.mark_participant_responded(
        db=db,
        participant_id=participant_id
    )

@router.get("/deliberation/{deliberation_id}/stats")
def get_participant_stats(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get participant statistics for a deliberation."""
    # Check permissions
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return participant_crud.get_participant_stats(db=db, deliberation_id=deliberation_id)

@router.get("/deliberation/{deliberation_id}/export", response_class=StreamingResponse)
def export_participants_csv(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export all participants for a deliberation as CSV - requires admin/creator authentication."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Only allow access if user is creator
    if not (deliberation.creator_id == current_user.id):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Get all participants without pagination
    participants, _ = participant_crud.get_participants(
        db=db,
        deliberation_id=deliberation_id,
        skip=0,
        limit=10000  # Get all participants
    )
    
    # Create a CSV output buffer
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header row
    headers = [
        "ID", 
        "Email", 
        "Full Name", 
        "Participation Code", 
        "Active Status", 
        "Has Responded", 
        "Responded At", 
        "Created At", 
        "Updated At"
    ]
    writer.writerow(headers)
    
    # Write participant data
    for participant in participants:
        row = [
            participant.id,
            participant.email,
            participant.full_name or "",
            participant.participation_code or "",
            "Active" if participant.is_active else "Inactive",
            "Yes" if participant.has_responded else "No",
            participant.responded_at.isoformat() if participant.responded_at else "",
            participant.created_at.isoformat() if participant.created_at else "",
            participant.updated_at.isoformat() if participant.updated_at else ""
        ]
        writer.writerow(row)
    
    # Prepare the response
    output.seek(0)
    
    # Create a filename based on the deliberation title
    sanitized_title = ''.join(c if c.isalnum() or c in (' ', '_', '-') else '_' for c in deliberation.title)
    filename = f"{sanitized_title}_participants.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    ) 