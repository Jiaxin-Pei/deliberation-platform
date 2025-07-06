from typing import Optional, List
from datetime import datetime
from enum import Enum
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, validator, model_validator

class ParticipantResponseStatus(str, Enum):
    PENDING = "PENDING"
    RESPONDED = "RESPONDED"
    DECLINED = "DECLINED"

class CodeGenerationPreference(BaseModel):
    """Configuration for participation code generation."""
    length: int = Field(default=6, ge=4, le=32, description="Length of the participation code")
    use_letters: bool = Field(default=True, description="Include letters in the code")
    use_numbers: bool = Field(default=True, description="Include numbers in the code")
    use_lowercase: bool = Field(default=False, description="Include lowercase letters")
    use_uppercase: bool = Field(default=True, description="Include uppercase letters")
    custom_chars: Optional[str] = Field(default=None, description="Custom character set to use")
    exclude_chars: Optional[str] = Field(default=None, description="Characters to exclude from generation")
    
    @validator('length')
    def validate_length(cls, v):
        if v < 4:
            raise ValueError('Code length must be at least 4 characters')
        if v > 32:
            raise ValueError('Code length cannot exceed 32 characters')
        return v
    
    @validator('custom_chars')
    def validate_custom_chars(cls, v):
        if v is not None and v != "" and len(v) < 2:
            raise ValueError('Custom character set must contain at least 2 characters')
        # Convert empty string to None for consistency
        if v == "":
            return None
        return v
    
    @model_validator(mode='after')
    def validate_character_availability(self):
        """Ensure that at least one character type is selected."""
        if not self.custom_chars and not self.use_letters and not self.use_numbers:
            raise ValueError('At least one character type must be selected or custom_chars must be provided')
        
        if self.use_letters:
            if not self.use_uppercase and not self.use_lowercase:
                raise ValueError('If letters are enabled, at least one case type must be selected')
        
        return self

class ParticipantBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    deliberation_id: UUID
    is_active: bool = True

class ParticipantCreate(ParticipantBase):
    """Schema for creating a single participant."""
    generate_code: bool = Field(default=True, description="Whether to generate a participation code")
    participation_code: Optional[str] = Field(default=None, description="Custom participation code")
    code_config: Optional[CodeGenerationPreference] = Field(default=None, description="Code generation preferences")
    
    @validator('participation_code')
    def validate_participation_code(cls, v):
        if v is not None and len(v.strip()) == 0:
            raise ValueError('Participation code cannot be empty')
        return v.strip() if v else None

class ParticipantBatchCreate(BaseModel):
    """Schema for creating multiple participants in batch."""
    deliberation_id: Optional[UUID] = None  # Set by API endpoint from URL path
    emails: List[EmailStr] = Field(..., min_items=1, max_items=1000, description="List of email addresses")
    generate_codes: bool = Field(default=True, description="Whether to generate participation codes")
    code_config: Optional[CodeGenerationPreference] = Field(default=None, description="Code generation preferences")
    full_names: Optional[List[str]] = Field(default=None, description="Optional list of full names (must match emails length)")
    
    @validator('emails')
    def validate_emails(cls, v):
        if len(v) != len(set(v)):
            raise ValueError('Duplicate email addresses are not allowed')
        return v
    
    @validator('full_names')
    def validate_full_names(cls, v, values):
        if v is not None and 'emails' in values:
            if len(v) != len(values['emails']):
                raise ValueError('Number of full names must match number of emails')
        return v

class ParticipantUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    participation_code: Optional[str] = None

class ParticipantBatchUpdate(BaseModel):
    """Schema for batch updating participants."""
    participant_ids: List[int] = Field(..., min_items=1, description="List of participant IDs to update")
    updates: ParticipantUpdate = Field(..., description="Updates to apply to all selected participants")

class ParticipantBatchDelete(BaseModel):
    """Schema for batch deleting participants."""
    participant_ids: List[int] = Field(..., min_items=1, description="List of participant IDs to delete")

class ParticipantCodeRegeneration(BaseModel):
    """Schema for regenerating participation codes."""
    participant_ids: List[int] = Field(..., min_items=1, description="List of participant IDs")
    code_config: Optional[CodeGenerationPreference] = Field(default=None, description="Code generation preferences")

class ParticipantSearchFilter(BaseModel):
    """Schema for filtering participants."""
    email: Optional[str] = Field(default=None, description="Search by email (partial match)")
    full_name: Optional[str] = Field(default=None, description="Search by full name (partial match)")
    has_responded: Optional[bool] = Field(default=None, description="Filter by response status")
    is_active: Optional[bool] = Field(default=None, description="Filter by active status")
    participation_code: Optional[str] = Field(default=None, description="Search by participation code")

class ParticipantInDBBase(ParticipantBase):
    id: int
    participation_code: Optional[str] = None
    has_responded: bool = False
    responded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class Participant(ParticipantInDBBase):
    pass

class ParticipantWithStats(Participant):
    """Participant with additional statistical information."""
    response_count: int = Field(default=0, description="Number of responses submitted")
    last_activity: Optional[datetime] = Field(default=None, description="Last activity timestamp")

class ParticipantBatchResult(BaseModel):
    """Result of batch operations."""
    success_count: int = Field(..., description="Number of successfully processed participants")
    failed_count: int = Field(..., description="Number of failed operations")
    created_participants: List[Participant] = Field(default_factory=list, description="Successfully created participants")
    updated_participants: List[Participant] = Field(default_factory=list, description="Successfully updated participants")
    errors: List[str] = Field(default_factory=list, description="List of error messages")

class ParticipantListResponse(BaseModel):
    """Response schema for participant listing with pagination."""
    participants: List[Participant]
    total: int
    page: int
    page_size: int
    has_next: bool
    has_previous: bool 