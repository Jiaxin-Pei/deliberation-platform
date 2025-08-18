from typing import Optional, Dict, Any
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field

class ResponseBase(BaseModel):
    deliberation_id: UUID
    session_id: str
    vote: str
    opinion_text: Optional[str] = None
    response_metadata: Dict[str, Any] = Field(
        default_factory=dict,
        description="""
        Contains module responses and tracking data:
        - {module_id}: Module response values
        - _page_visits: Dict[int, str] - Page visit timestamps (page_index -> ISO timestamp)
        - _participation_url: str - Full URL where participant accessed the deliberation
        - AI chatbot messages include timestamp field for each message
        """
    )

class ResponseCreate(ResponseBase):
    pass

class ResponseUpdate(BaseModel):
    vote: Optional[str] = None
    opinion_text: Optional[str] = None
    response_metadata: Optional[Dict[str, Any]] = None

class ResponseInDBBase(ResponseBase):
    id: int
    created_at: datetime
    updated_at: datetime
    is_flagged: bool = False
    flagged_by: Optional[int] = None
    flagged_at: Optional[datetime] = None
    flag_reason: Optional[str] = None

    class Config:
        from_attributes = True

class Response(ResponseInDBBase):
    pass

class ResponseInDB(ResponseInDBBase):
    pass

# Schema for flagging operations
class ResponseFlagCreate(BaseModel):
    reason: Optional[str] = None

class ResponseFlagUpdate(BaseModel):
    is_flagged: bool
    reason: Optional[str] = None 