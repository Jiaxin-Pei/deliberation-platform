from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel
from uuid import UUID

class AccessCodeBase(BaseModel):
    code: str
    deliberation_id: UUID
    label: Optional[str] = None
    is_used: bool = False
    
class AccessCodeCreate(AccessCodeBase):
    pass

class AccessCodeUpdate(BaseModel):
    is_used: Optional[bool] = None
    used_at: Optional[datetime] = None
    
class AccessCodeInDBBase(AccessCodeBase):
    id: int
    created_at: datetime
    updated_at: datetime
    used_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class AccessCode(AccessCodeInDBBase):
    pass

class AccessCodeInDB(AccessCodeInDBBase):
    pass

class AccessCodeValidation(BaseModel):
    code: str
    
class AccessCodeBatch(BaseModel):
    quantity: int
    prefix: Optional[str] = None
    length: Optional[int] = 6
    labels: Optional[List[str]] = None 