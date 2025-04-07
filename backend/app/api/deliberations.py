from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core import auth
from app.core.database import get_db
from app.models.user import User
from app.models.deliberation import Deliberation, DeliberationStatus
from app.schemas.deliberation import (
    DeliberationCreate,
    DeliberationUpdate,
    Deliberation as DeliberationSchema,
    DeliberationResponse
)

router = APIRouter()

@router.get("/", response_model=List[DeliberationSchema])
def read_deliberations(
    db: Session = Depends(get_db),
    current_user: User = Depends(auth.get_current_active_user),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    """
    Retrieve deliberations.
    """
    deliberations = db.query(Deliberation).offset(skip).limit(limit).all()
    return deliberations

@router.post("/", response_model=DeliberationSchema)
def create_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_in: DeliberationCreate,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Create new deliberation.
    """
    deliberation = Deliberation(
        **deliberation_in.model_dump(),
        created_by=current_user.id
    )
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation

@router.get("/{deliberation_id}", response_model=DeliberationSchema)
def read_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Get deliberation by ID.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    return deliberation

@router.put("/{deliberation_id}", response_model=DeliberationSchema)
def update_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    deliberation_in: DeliberationUpdate,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Update deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    for field, value in deliberation_in.model_dump(exclude_unset=True).items():
        setattr(deliberation, field, value)
    
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation

@router.post("/{deliberation_id}/launch", response_model=DeliberationSchema)
def launch_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Launch a deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.DRAFT:
        raise HTTPException(status_code=400, detail="Can only launch draft deliberations")
    
    deliberation.status = DeliberationStatus.ACTIVE
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation

@router.post("/{deliberation_id}/pause", response_model=DeliberationSchema)
def pause_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Pause a deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Can only pause active deliberations")
    
    deliberation.status = DeliberationStatus.PAUSED
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation

@router.post("/{deliberation_id}/resume", response_model=DeliberationSchema)
def resume_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Resume a paused deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.PAUSED:
        raise HTTPException(status_code=400, detail="Can only resume paused deliberations")
    
    deliberation.status = DeliberationStatus.ACTIVE
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation

@router.post("/{deliberation_id}/complete", response_model=DeliberationSchema)
def complete_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Complete a deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Can only complete active or paused deliberations")
    
    deliberation.status = DeliberationStatus.COMPLETED
    db.add(deliberation)
    db.commit()
    db.refresh(deliberation)
    return deliberation 