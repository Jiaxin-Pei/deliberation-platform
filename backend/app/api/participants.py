from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
import uuid

from app.core.database import get_db
from app.models.deliberation import Deliberation, DeliberationStatus
from app.models.response import Response
from app.schemas.response import ResponseCreate, Response as ResponseSchema

router = APIRouter()

def get_session_id(x_session_id: str = Header(None)) -> str:
    if not x_session_id:
        return str(uuid.uuid4())
    return x_session_id

@router.get("/deliberation/{deliberation_id}", response_model=DeliberationSchema)
def get_deliberation(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    session_id: str = Depends(get_session_id),
) -> Any:
    """
    Get deliberation details for participants.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    return deliberation

@router.post("/deliberation/{deliberation_id}/respond", response_model=ResponseSchema)
def submit_response(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    response_in: ResponseCreate,
    session_id: str = Depends(get_session_id),
) -> Any:
    """
    Submit a response to a deliberation.
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.status != DeliberationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    # Check if user has already responded
    existing_response = db.query(Response).filter(
        Response.deliberation_id == deliberation_id,
        Response.session_id == session_id
    ).first()
    if existing_response:
        raise HTTPException(status_code=400, detail="You have already submitted a response")
    
    response = Response(
        **response_in.model_dump(),
        deliberation_id=deliberation_id,
        session_id=session_id
    )
    db.add(response)
    db.commit()
    db.refresh(response)
    return response

@router.get("/deliberation/{deliberation_id}/responses", response_model=List[ResponseSchema])
def get_responses(
    *,
    db: Session = Depends(get_db),
    deliberation_id: int,
    current_user: User = Depends(auth.get_current_active_user),
) -> Any:
    """
    Get all responses for a deliberation (admin only).
    """
    deliberation = db.query(Deliberation).filter(Deliberation.id == deliberation_id).first()
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    responses = db.query(Response).filter(Response.deliberation_id == deliberation_id).all()
    return responses 