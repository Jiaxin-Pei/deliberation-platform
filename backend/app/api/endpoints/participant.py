from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from uuid import UUID
from ...core.deps import get_db, get_current_user
from ...crud import participant as participant_crud, deliberation as deliberation_crud
from ...schemas.participant import (
    Participant,
    ParticipantCreate,
    ParticipantUpdate,
    ParticipantResponseStatus
)
from ...models.user import User

router = APIRouter()

@router.get("/deliberation/{deliberation_id}", response_model=List[Participant])
def list_participants(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100)
):
    """List all participants for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return participant_crud.get_participants(
        db=db,
        deliberation_id=deliberation_id,
        skip=skip,
        limit=limit
    )

@router.post("/deliberation/{deliberation_id}", response_model=Participant)
def create_participant(
    deliberation_id: UUID,
    participant: ParticipantCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new participant for a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return participant_crud.create_participant(
        db=db,
        participant=participant,
        deliberation_id=deliberation_id
    )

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
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if deliberation.creator_id != current_user.id:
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
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return participant_crud.update_participant(
        db=db,
        participant_id=participant_id,
        participant=participant_update
    )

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
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=participant.deliberation_id)
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    success = participant_crud.delete_participant(db=db, participant_id=participant_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete participant")
    return {"message": "Participant deleted successfully"}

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