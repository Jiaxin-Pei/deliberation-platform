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
        - _session_id: str - Participant session identifier
        - _module_status: Dict[str, Any] - Complete module status information including:
          - id, type, title, pageIndex: Basic module info
          - isVisible, isDisabled, hasValue, isCompleted: Module state flags
          - conditions: Array of condition evaluation results with applied actions
        - _random_condition_results: Dict[str, bool] - Cached random condition results
        - _randomized_module_orders: Dict[int, List[str]] - Randomized module orders per page
        - _access_control: Dict[str, Any] - Access control information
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