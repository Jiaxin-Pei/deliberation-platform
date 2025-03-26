from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from uuid import UUID
from ...core.deps import get_db, get_current_user, get_optional_user
from ...crud import deliberation as deliberation_crud
from ...schemas.deliberation import (
    Deliberation,
    DeliberationCreate,
    DeliberationUpdate,
    DeliberationStatus,
    DeliberationPublic
)
from ...models.user import User

router = APIRouter()

@router.get("/", response_model=List[Deliberation])
def list_deliberations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100)
):
    """List all deliberations for the current user."""
    return deliberation_crud.get_deliberations(
        db=db,
        creator_id=current_user.id,
        skip=skip,
        limit=limit
    )

@router.post("/", response_model=Deliberation)
def create_deliberation(
    deliberation: DeliberationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new deliberation."""
    return deliberation_crud.create_deliberation(
        db=db,
        deliberation=deliberation,
        creator_id=current_user.id
    )

@router.get("/{deliberation_id}", response_model=Deliberation)
def get_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific deliberation by ID."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return deliberation

@router.get("/{deliberation_id}/public", response_model=DeliberationPublic)
def get_public_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db)
):
    """Get a public deliberation by ID."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    return deliberation

@router.put("/{deliberation_id}", response_model=Deliberation)
def update_deliberation(
    deliberation_id: UUID,
    deliberation_update: DeliberationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return deliberation_crud.update_deliberation(
        db=db,
        deliberation_id=deliberation_id,
        deliberation=deliberation_update
    )

@router.delete("/{deliberation_id}")
def delete_deliberation(
    deliberation_id: UUID,
    force: bool = Query(False, description="Force deletion even if there are responses"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a deliberation.
    
    If the deliberation has responses, it will require confirmation by setting force=true.
    """
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
        
    result = deliberation_crud.delete_deliberation(db=db, deliberation_id=deliberation_id, force=force)
    
    if not result["success"]:
        if result.get("needs_confirmation"):
            # Return 409 Conflict with a message indicating confirmation is needed
            raise HTTPException(
                status_code=409, 
                detail={
                    "message": result["message"],
                    "needs_confirmation": True,
                    "force_param_required": True
                }
            )
        # Other error
        raise HTTPException(status_code=500, detail=result["message"])
        
    return {"message": result["message"]}

@router.post("/{deliberation_id}/launch", response_model=Deliberation)
def launch_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Launch a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.DRAFT:
        raise HTTPException(status_code=400, detail="Can only launch draft deliberations")
    return deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.ACTIVE
    )

@router.post("/{deliberation_id}/pause", response_model=Deliberation)
def pause_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Pause a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Can only pause active deliberations")
    return deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.PAUSED
    )

@router.post("/{deliberation_id}/resume", response_model=Deliberation)
def resume_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Resume a paused deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.PAUSED:
        raise HTTPException(status_code=400, detail="Can only resume paused deliberations")
    return deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.ACTIVE
    )

@router.post("/{deliberation_id}/complete", response_model=Deliberation)
def complete_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Complete a deliberation."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Can only complete active or paused deliberations")
    return deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.COMPLETED
    ) 