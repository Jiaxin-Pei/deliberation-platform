from typing import Optional
from datetime import datetime
from enum import Enum
from uuid import UUID
from pydantic import BaseModel, EmailStr

class ParticipantResponseStatus(str, Enum):
    PENDING = "PENDING"
    RESPONDED = "RESPONDED"
    DECLINED = "DECLINED"

class ParticipantBase(BaseModel):
    email: EmailStr
    full_name: str
    deliberation_id: UUID
    response_status: ParticipantResponseStatus = ParticipantResponseStatus.PENDING
    is_active: bool = True

class ParticipantCreate(ParticipantBase):
    pass

class ParticipantUpdate(BaseModel):
    response_status: Optional[ParticipantResponseStatus] = None
    is_active: Optional[bool] = None

class ParticipantInDBBase(ParticipantBase):
    id: int
    participation_code: str
    response_timestamp: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class Participant(ParticipantInDBBase):
    pass

class ParticipantInDB(ParticipantInDBBase):
    pass 