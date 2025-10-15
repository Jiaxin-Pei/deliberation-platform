from typing import Optional, List, Dict, Any, Union, Literal
from datetime import datetime
from enum import Enum
from uuid import UUID
from pydantic import BaseModel, Field, model_validator, root_validator

class DeliberationStatus(str, Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"

class AccessType(str, Enum):
    PUBLIC = "public"
    GROUP_CODE = "group_code"
    INDIVIDUAL_PARTICIPATION_CODE = "individual_participation_code"

class ModuleType(str, Enum):
    TEXT = "text"
    LIKERT = "likert"
    SELECT = "select"
    DISTRIBUTION = "distribution"
    PLAINTEXT = "plaintext"
    AI_CHATBOT = "ai_chatbot"
    FACE_OF_CROWD = "face_of_crowd"
    COMMENT_VOTING = "comment_voting"

class ActionConditionType(str, Enum):
    RANDOM_SEED = "random_seed"
    MODULE_STATE = "module_state"
    ALWAYS = "always"
    NEVER = "never"

class ActionType(str, Enum):
    HIDDEN = "hidden"
    DISABLED = "disabled"
    DISPLAY = "display"

class BaseActionCondition(BaseModel):
    id: str
    type: ActionConditionType
    action: ActionType
    elseAction: Optional[ActionType] = None  # Optional else action when condition is false

class RandomSeedCondition(BaseActionCondition):
    type: Literal[ActionConditionType.RANDOM_SEED] = ActionConditionType.RANDOM_SEED
    probability: float  # 0-1, probability of condition being true



class ModuleStateCondition(BaseActionCondition):
    type: Literal[ActionConditionType.MODULE_STATE] = ActionConditionType.MODULE_STATE
    targetModuleId: str
    expectedState: Literal["displayed", "hidden", "disabled", "completed", "has_value"]

class AlwaysCondition(BaseActionCondition):
    type: Literal[ActionConditionType.ALWAYS] = ActionConditionType.ALWAYS

class NeverCondition(BaseActionCondition):
    type: Literal[ActionConditionType.NEVER] = ActionConditionType.NEVER

# Union type for all action conditions
ActionCondition = Union[RandomSeedCondition, ModuleStateCondition, AlwaysCondition, NeverCondition]

class ModuleBase(BaseModel):
    id: str
    type: ModuleType
    title: str
    description: Optional[str] = None
    required: bool = False
    pageIndex: int = 0
    actionConditions: Optional[List[ActionCondition]] = None

class TextModule(ModuleBase):
    type: Literal[ModuleType.TEXT] = ModuleType.TEXT
    minLength: Optional[int] = None
    maxLength: Optional[int] = None
    placeholder: Optional[str] = None
    banCopyPaste: Optional[bool] = None

class LikertModule(ModuleBase):
    type: Literal[ModuleType.LIKERT] = ModuleType.LIKERT
    minLabel: str
    maxLabel: str
    steps: int = 5

class SelectModule(ModuleBase):
    type: Literal[ModuleType.SELECT] = ModuleType.SELECT
    options: List[str]
    multiple: bool = False
    maxSelections: Optional[int] = None
    randomizeOptions: Optional[bool] = False

class DistributionModule(ModuleBase):
    type: Literal[ModuleType.DISTRIBUTION] = ModuleType.DISTRIBUTION
    sourceLikertModule: Optional[str] = None
    showDistributionPlot: Optional[bool] = None
    initialDistribution: Optional[Dict[str, int]] = None
    chartType: Optional[str] = "bar"
    showLegend: Optional[bool] = True
    responseThreshold: Optional[int] = 5
    fallbackBehavior: Optional[str] = "hide"
    sourceSelectModule: Optional[str] = None  # For future extensibility to support select modules

class PlainTextModule(ModuleBase):
    type: Literal[ModuleType.PLAINTEXT] = ModuleType.PLAINTEXT
    content: str

class AIChatbotModule(ModuleBase):
    type: Literal[ModuleType.AI_CHATBOT] = ModuleType.AI_CHATBOT
    systemPrompt: str
    maxRounds: int = 5
    minRounds: Optional[int] = 0
    modelType: str = "gpt-3.5-turbo"
    apiKeyField: Optional[str] = None
    useGlobalApiKey: Optional[str] = None  # Key name of global API key to use

class FaceOfCrowdModule(ModuleBase):
    type: Literal[ModuleType.FACE_OF_CROWD] = ModuleType.FACE_OF_CROWD
    sourceLikertModule: str
    showLegend: Optional[bool] = None
    chartType: Optional[str] = None
    responseThreshold: Optional[int] = 5
    fallbackBehavior: Optional[str] = "hide"

class SeedComment(BaseModel):
    id: str
    text: str
    userId: str
    createdAt: str
    likertValue: Optional[int] = None
    metadata: Optional[Dict[str, Any]] = None

class CommentVotingModule(ModuleBase):
    type: Literal[ModuleType.COMMENT_VOTING] = ModuleType.COMMENT_VOTING
    sourceTextModule: str  # ID of the text module containing comments to vote on
    sourceLikertModule: Optional[str] = None  # Optional likert module for sorting by opinion
    sortOrder: Optional[str] = "random"  # "time", "opinion", or "random"
    minCommentsToVote: Optional[int] = 3  # Minimum number of comments a user needs to vote on
    approveLabel: Optional[str] = "Approve"  # Label for approve votes
    disapproveLabel: Optional[str] = "Disapprove"  # Label for disapprove votes
    passLabel: Optional[str] = "Pass"  # Label for pass votes
    commentsPerPage: Optional[int] = 5  # Number of comments to show per page
    seedComments: Optional[List[SeedComment]] = None  # Predefined comments for voting
    displayVoteStats: List[str] = Field(default_factory=list)  # Which vote statistics to display: ["approve", "disapprove", "pass", "approval_rate", "score", "total"]

Module = Union[
    TextModule, 
    LikertModule, 
    SelectModule, 
    DistributionModule, 
    PlainTextModule,
    AIChatbotModule,
    FaceOfCrowdModule,
    CommentVotingModule
]

class DeliberationConfig(BaseModel):
    modules: List[Dict[str, Any]] = Field(default_factory=list)
    pages: List[Dict[str, Any]] = Field(default_factory=list)
    totalPages: int = 1
    showReview: Optional[bool] = Field(default=True, description="Whether to show the review page before submission")
    landingPage: Optional[Dict[str, Any]] = Field(default_factory=lambda: {
        "title": "Welcome to the Deliberation",
        "content": "Thank you for participating in this deliberation. Please read the following information carefully before proceeding.",
        "enabled": True,
        "buttonText": "",
        "buttonUrl": "",
        "buttonEnabled": False
    })
    finishingPage: Optional[Dict[str, Any]] = Field(default_factory=lambda: {
        "title": "Thank You for Your Participation",
        "content": "Your responses have been recorded successfully. Thank you for taking part in this deliberation.",
        "enabled": True,
        "buttonText": "",
        "buttonUrl": "",
        "buttonEnabled": False
    })
    accessControl: Optional[Dict[str, Any]] = Field(default_factory=lambda: {
        "type": "public",
        "groups": []
    })
    apiKeys: Optional[Dict[str, str]] = Field(default_factory=dict, description="API keys for AI modules with name as key and key as value")
    space: Optional[Dict[str, Any]] = Field(default_factory=lambda: {
        "enabled": False,
        "title": "Deliberation Space",
        "description": "Live status and insights from the deliberation",
        "modules": [],
        "accessControl": {
            "type": "public",
            "groups": []
        }
    }, description="Space configuration for live deliberation status display")
    
    @model_validator(mode='after')
    def validate_and_convert_modules(self):
        # Convert module dictionaries to proper module objects
        processed_modules = []
        module_ids = []
        
        for module_data in self.modules:
            # Skip if not a dictionary or missing type
            if not isinstance(module_data, dict) or 'type' not in module_data:
                processed_modules.append(module_data)
                continue
                
            # Check for duplicate module IDs
            module_id = module_data.get('id')
            if module_id:
                if module_id in module_ids:
                    raise ValueError(f"Duplicate module ID found: '{module_id}'. Each module must have a unique ID.")
                module_ids.append(module_id)
                
            module_type = module_data.get('type')
            # Convert enum to string if needed
            if isinstance(module_type, ModuleType):
                module_type = module_type.value
            
            # Ensure all non-relevant fields are removed before validation
            if module_type == ModuleType.TEXT:
                # Remove fields from other module types
                keys_to_keep = set(TextModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.LIKERT:
                # Remove fields from other module types
                keys_to_keep = set(LikertModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.SELECT:
                # Remove fields from other module types
                keys_to_keep = set(SelectModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.DISTRIBUTION:
                # Remove fields from other module types
                keys_to_keep = set(DistributionModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.PLAINTEXT:
                # Remove fields from other module types
                keys_to_keep = set(PlainTextModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.AI_CHATBOT:
                # Remove fields from other module types
                keys_to_keep = set(AIChatbotModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.FACE_OF_CROWD:
                # Remove fields from other module types
                keys_to_keep = set(FaceOfCrowdModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            elif module_type == ModuleType.COMMENT_VOTING:
                # Remove fields from other module types
                keys_to_keep = set(CommentVotingModule.model_fields.keys())
                filtered_data = {k: v for k, v in module_data.items() if k in keys_to_keep}
                processed_modules.append(filtered_data)
                
            else:
                # Unknown module type, keep as is
                processed_modules.append(module_data)
        
        self.modules = processed_modules
        return self

class DeliberationBase(BaseModel):
    title: str
    description: str
    config: DeliberationConfig = Field(default_factory=DeliberationConfig)

class DeliberationCreate(DeliberationBase):
    modules: Optional[List[Union[Module, Dict[str, Any]]]] = None
    totalPages: Optional[int] = None

    def model_dump(self):
        data = super().model_dump()
        if self.modules is not None and self.totalPages is not None:
            # Convert modules to dictionaries to ensure they're JSON serializable
            serialized_modules = []
            for module in self.modules:
                try:
                    # Convert each module to dict if it's a Pydantic model
                    if hasattr(module, "model_dump"):
                        serialized_modules.append(module.model_dump())
                    else:
                        # If it's already a dict, use it as is but ensure type is a string
                        module_dict = dict(module)
                        # Convert type to enum if it's a string
                        if isinstance(module_dict.get("type"), str):
                            try:
                                # Ensure case-insensitive matching for type
                                type_value = module_dict["type"].lower()
                                if type_value in [t.value for t in ModuleType]:
                                    module_dict["type"] = ModuleType(type_value)
                            except ValueError:
                                # If the type string is not a valid enum value, keep it as is
                                pass
                        serialized_modules.append(module_dict)
                except Exception as e:
                    # Log the error and continue with the next module
                    print(f"Error serializing module: {e}")
                    continue
            
            # Preserve existing config data and add/update modules and totalPages
            existing_config = data.get("config", {})
            existing_config["modules"] = serialized_modules
            existing_config["totalPages"] = self.totalPages
            data["config"] = existing_config
            # Remove the extra fields that were just for convenience
            data.pop("modules", None)
            data.pop("totalPages", None)
        return data

class DeliberationUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    config: Optional[DeliberationConfig] = None
    status: Optional[DeliberationStatus] = None
    access_type: Optional[str] = None
    access_groups: Optional[List[Dict[str, Any]]] = None

class DeliberationInDBBase(DeliberationBase):
    id: UUID
    creator_id: int
    created_at: datetime
    updated_at: datetime
    status: DeliberationStatus = DeliberationStatus.DRAFT
    participant_count: int = 0
    response_count: int = 0
    access_type: str = 'public'
    access_groups: List[Dict[str, Any]] = Field(default_factory=list)

    class Config:
        from_attributes = True

    @model_validator(mode='after')
    def sync_access_control(self):
        # Sync access control between config.accessControl and separate columns
        # This ensures frontend compatibility while using separate columns in the database
        
        # If we have separate access control columns, update the config
        if hasattr(self, 'access_type') and hasattr(self, 'access_groups'):
            if not self.config.accessControl:
                self.config.accessControl = {}
            
            self.config.accessControl['type'] = self.access_type
            self.config.accessControl['groups'] = self.access_groups
        
        # If we have config.accessControl but no separate columns, sync the other way
        elif self.config.accessControl:
            access_control = self.config.accessControl
            if 'type' in access_control:
                self.access_type = access_control['type']
            if 'groups' in access_control:
                self.access_groups = access_control['groups']
        
        return self

class Deliberation(DeliberationInDBBase):
    pass

class DeliberationInDB(DeliberationInDBBase):
    pass

# Public schema for non-authenticated users
class DeliberationPublic(BaseModel):
    id: UUID
    title: str
    description: str
    config: DeliberationConfig
    status: DeliberationStatus

    class Config:
        from_attributes = True 