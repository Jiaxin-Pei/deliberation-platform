from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
import secrets
from datetime import datetime
from ..models.participant import Participant
from ..schemas.participant import ParticipantCreate, ParticipantUpdate

def get_participant(db: Session, participant_id: int) -> Optional[Participant]:
    return db.query(Participant).filter(Participant.id == participant_id).first()

def get_participant_by_token(db: Session, token: str) -> Optional[Participant]:
    return db.query(Participant).filter(Participant.participation_code == token).first()

def get_participants(
    db: Session,
    deliberation_id: int,
    skip: int = 0,
    limit: int = 100
) -> List[Participant]:
    return db.query(Participant)\
        .filter(Participant.deliberation_id == deliberation_id)\
        .order_by(desc(Participant.created_at))\
        .offset(skip)\
        .limit(limit)\
        .all()

def create_participant(
    db: Session,
    participant: ParticipantCreate
) -> Participant:
    # Generate a unique participation code
    token = secrets.token_urlsafe(32)
    while get_participant_by_token(db, token):
        token = secrets.token_urlsafe(32)
    
    db_participant = Participant(
        **participant.model_dump(),
        participation_code=token
    )
    db.add(db_participant)
    db.commit()
    db.refresh(db_participant)
    return db_participant

def update_participant(
    db: Session,
    participant_id: int,
    participant: ParticipantUpdate
) -> Optional[Participant]:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return None
    
    update_data = participant.model_dump(exclude_unset=True)
    if update_data.get('has_responded'):
        update_data['responded_at'] = datetime.utcnow()
    
    for field, value in update_data.items():
        setattr(db_participant, field, value)
    
    db.commit()
    db.refresh(db_participant)
    return db_participant

def delete_participant(db: Session, participant_id: int) -> bool:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return False
    
    db.delete(db_participant)
    db.commit()
    return True

def mark_participant_responded(
    db: Session,
    participant_id: int
) -> Optional[Participant]:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return None
    
    db_participant.has_responded = True
    db_participant.responded_at = datetime.utcnow()
    db.commit()
    db.refresh(db_participant)
    return db_participant 