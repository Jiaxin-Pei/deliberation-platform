from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from uuid import UUID
import yaml
import io
import json
from datetime import datetime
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
    # print(f"[DEBUG] Fetching deliberations for user ID: {current_user.id}, skip: {skip}, limit: {limit}")
    deliberations = deliberation_crud.get_deliberations(
        db=db,
        creator_id=current_user.id,
        skip=skip,
        limit=limit
    )
    # print(f"[DEBUG] Found {len(deliberations)} deliberations for user {current_user.id}")
    return deliberations

@router.post("/", response_model=Deliberation)
def create_deliberation(
    deliberation: DeliberationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new deliberation."""
    # print(f"[DEBUG] Creating new deliberation for user {current_user.id}")
    # print(f"[DEBUG] Deliberation title: {deliberation.title}")
    # print(f"[DEBUG] Deliberation config: {deliberation.config}")
    result = deliberation_crud.create_deliberation(
        db=db,
        deliberation=deliberation,
        creator_id=current_user.id
    )
    # print(f"[DEBUG] Created deliberation with ID: {result.id}")
    return result

@router.get("/{deliberation_id}", response_model=Deliberation)
def get_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific deliberation by ID."""
    # print(f"[DEBUG] Fetching deliberation with ID: {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Debug the modules in detail
    if deliberation.config and 'modules' in deliberation.config:
        # print(f"[DEBUG] Found {len(deliberation.config['modules'])} modules in deliberation {deliberation_id}")
        
        # Process modules to ensure correct fields for each type
        processed_modules = []
        for i, module in enumerate(deliberation.config['modules']):
            # print(f"[DEBUG] Module #{i+1} - Type: {module.get('type')}, ID: {module.get('id')}")
            # print(f"[DEBUG] Module #{i+1} - Full Config: {module}")
            
            module_type = module.get('type')
            # Ensure we have a string type
            if hasattr(module_type, 'value'):
                module_type = module_type.value
            
            # Remove fields that shouldn't be in this module type
            if module_type == 'likert':
                # For likert modules, ensure we have steps, minLabel, maxLabel
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'steps': module.get('steps', 5),
                    'minLabel': module.get('minLabel', ''),
                    'maxLabel': module.get('maxLabel', ''),
                    'actionConditions': module.get('actionConditions')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                if filtered_module.get('actionConditions'):
                    print(f"[DEBUG] Preserved actionConditions for {module_type} module {filtered_module.get('id')}: {len(filtered_module.get('actionConditions', []))} conditions")
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed likert module: {filtered_module}")
            
            elif module_type == 'select':
                # For select modules, ensure we have options, multiple, randomizeOptions
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'options': module.get('options', []),
                    'multiple': module.get('multiple', False),
                    'maxSelections': module.get('maxSelections'),
                    'randomizeOptions': module.get('randomizeOptions', False),
                    'actionConditions': module.get('actionConditions')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed select module: {filtered_module}")
            
            elif module_type == 'text':
                # For text modules, ensure we have minLength, maxLength, placeholder, banCopyPaste
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'minLength': module.get('minLength'),
                    'maxLength': module.get('maxLength'),
                    'placeholder': module.get('placeholder'),
                    'banCopyPaste': module.get('banCopyPaste'),
                    'actionConditions': module.get('actionConditions')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                if filtered_module.get('actionConditions'):
                    print(f"[DEBUG] Preserved actionConditions for {module_type} module {filtered_module.get('id')}: {len(filtered_module.get('actionConditions', []))} conditions")
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed text module: {filtered_module}")
            
            elif module_type == 'comment_voting':
                # For comment voting modules, ensure we preserve all specific fields including seedComments
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'sourceTextModule': module.get('sourceTextModule', ''),
                    'sourceLikertModule': module.get('sourceLikertModule'),
                    'sortOrder': module.get('sortOrder', 'time'),
                    'minCommentsToVote': module.get('minCommentsToVote', 3),
                    'approveLabel': module.get('approveLabel', 'Approve'),
                    'disapproveLabel': module.get('disapproveLabel', 'Disapprove'),
                    'passLabel': module.get('passLabel', 'Pass'),
                    'commentsPerPage': module.get('commentsPerPage', 5),
                    'seedComments': module.get('seedComments', []),
                    'displayVoteStats': module.get('displayVoteStats', []),
                    'actionConditions': module.get('actionConditions')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed comment_voting module: {filtered_module}")
            
            elif module_type == 'plaintext':
                # For plaintext modules
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'content': module.get('content', ''),
                    'variant': module.get('variant'),
                    'actionConditions': module.get('actionConditions')
                }
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
            
            elif module_type == 'distribution':
                # For distribution modules
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'sourceLikertModule': module.get('sourceLikertModule'),
                    'showDistributionPlot': module.get('showDistributionPlot'),
                    'initialDistribution': module.get('initialDistribution'),
                    'chartType': module.get('chartType', 'bar'),
                    'showLegend': module.get('showLegend', True),
                    'responseThreshold': module.get('responseThreshold', 5),
                    'fallbackBehavior': module.get('fallbackBehavior', 'hide'),
                    'sourceSelectModule': module.get('sourceSelectModule'),
                    'actionConditions': module.get('actionConditions')
                }
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
            
            elif module_type == 'ai_chatbot':
                # For AI chatbot modules
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'systemPrompt': module.get('systemPrompt', 'You are a helpful assistant.'),
                    'maxRounds': module.get('maxRounds', 5),
                    'minRounds': module.get('minRounds', 0),
                    'modelType': module.get('modelType', 'gpt-3.5-turbo'),
                    'apiKeyField': module.get('apiKeyField'),
                    'useGlobalApiKey': module.get('useGlobalApiKey'),
                    'actionConditions': module.get('actionConditions')
                }
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
            
            elif module_type == 'face_of_crowd':
                # For face of crowd modules
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'sourceLikertModule': module.get('sourceLikertModule', ''),
                    'showLegend': module.get('showLegend'),
                    'chartType': module.get('chartType'),
                    'responseThreshold': module.get('responseThreshold', 5),
                    'fallbackBehavior': module.get('fallbackBehavior', 'hide'),
                    'actionConditions': module.get('actionConditions')
                }
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
            
            else:
                # For any other module types, keep as is but ensure actionConditions is preserved
                module_copy = dict(module)
                processed_modules.append(module_copy)
        
        # Update deliberation config with processed modules
        deliberation.config['modules'] = processed_modules
        # print(f"[DEBUG] Updated deliberation modules after processing: {len(processed_modules)}")
    
    # Debug the response that will be sent to the frontend
    from ...schemas.deliberation import Deliberation as DeliberationSchema
    response_model = DeliberationSchema.model_validate(deliberation)
    # print(f"[DEBUG] Response model after validation: {response_model.model_dump()}")
    
    # Check for specific module fields in the response model
    if hasattr(response_model, 'config') and response_model.config and 'modules' in response_model.config:
        # print(f"[DEBUG] Response contains {len(response_model.config['modules'])} modules")
        for i, module in enumerate(response_model.config['modules']):
            if module.get('type') == 'likert':
                # print(f"[DEBUG] Response Likert module #{i+1} fields: {module}")
                pass
            elif module.get('type') == 'select':
                # print(f"[DEBUG] Response Select module #{i+1} fields: {module}")
                pass
    
    # print(f"[DEBUG] Successfully retrieved deliberation {deliberation_id} with title: {deliberation.title}")
    # print(deliberation)
    return deliberation

@router.get("/{deliberation_id}/public", response_model=DeliberationPublic)
def get_public_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    x_access_code: Optional[str] = Header(None, alias="X-Access-Code")
):
    """Get a public deliberation by ID with conditional access control."""
    # print(f"[DEBUG] Fetching public deliberation with ID: {deliberation_id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Public deliberation {deliberation_id} not found")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        # print(f"[DEBUG] Public deliberation {deliberation_id} is not active (status: {deliberation.status})")
        raise HTTPException(status_code=400, detail="Deliberation is not active")
    
    # For group code deliberations, we need to conditionally filter content
    access_granted = True
    if deliberation.access_type == 'group_code':
        if not x_access_code:
            access_granted = False
        else:
            # Check if the provided access code is valid
            valid_codes = [group.get('code', '') for group in deliberation.access_groups if group.get('code')]
            if x_access_code not in valid_codes:
                access_granted = False
    
    elif deliberation.access_type == 'individual_participation_code':
        if not x_access_code:
            access_granted = False
        else:
            # Check if the provided participation code exists in the participants table
            from ...crud.participant import get_participant_by_code
            participant = get_participant_by_code(db, deliberation_id, x_access_code)
            if not participant or not participant.is_active:
                access_granted = False
            elif participant.has_responded:
                # Participant has already responded, deny access
                raise HTTPException(
                    status_code=403, 
                    detail="You have already completed this deliberation and cannot participate again."
                )
    
    # If access is not granted, filter out sensitive content but keep landing page info
    if not access_granted and deliberation.access_type in ['group_code', 'individual_participation_code']:
        # Create a copy of the deliberation with filtered config
        filtered_config = deliberation.config.copy() if hasattr(deliberation.config, 'copy') else dict(deliberation.config)
        
        # Remove access codes from the config before sending to frontend
        if 'accessControl' in filtered_config and filtered_config['accessControl']:
            # Keep the access control structure but remove the actual codes
            filtered_config['accessControl'] = {
                'type': filtered_config['accessControl'].get('type', 'public'),
                'groups': [
                    {
                        'id': group.get('id', ''),
                        'name': group.get('name', ''),
                        'code': ''  # Remove the actual code
                    } for group in filtered_config['accessControl'].get('groups', [])
                ]
            }
        
        # Remove module details, but keep basic structure for UI
        filtered_config['modules'] = []
        filtered_config['totalPages'] = 1
        
        # Create a filtered deliberation object
        filtered_deliberation = DeliberationPublic(
            id=deliberation.id,
            title=deliberation.title,
            description=deliberation.description,
            config=filtered_config,
            status=deliberation.status
        )
        
        return filtered_deliberation
    
    # For granted access, still remove access codes from the response
    if deliberation.access_type in ['group_code', 'individual_participation_code']:
        # Create a copy and remove codes
        safe_config = deliberation.config.copy() if hasattr(deliberation.config, 'copy') else dict(deliberation.config)
        if 'accessControl' in safe_config and safe_config['accessControl']:
            safe_config['accessControl'] = {
                'type': safe_config['accessControl'].get('type', 'public'),
                'groups': [
                    {
                        'id': group.get('id', ''),
                        'name': group.get('name', ''),
                        'code': ''  # Remove the actual code
                    } for group in safe_config['accessControl'].get('groups', [])
                ]
            }
        
        # Create a safe deliberation object
        safe_deliberation = DeliberationPublic(
            id=deliberation.id,
            title=deliberation.title,
            description=deliberation.description,
            config=safe_config,
            status=deliberation.status
        )
        
        return safe_deliberation
    
    # print(f"[DEBUG] Successfully retrieved public deliberation {deliberation_id}")
    return deliberation

@router.put("/{deliberation_id}", response_model=Deliberation)
def update_deliberation(
    deliberation_id: UUID,
    deliberation_update: DeliberationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a deliberation."""
    # print(f"[DEBUG] Updating deliberation with ID: {deliberation_id} for user {current_user.id}")
    # print(f"[DEBUG] Update fields: {deliberation_update.model_dump(exclude_unset=True).keys()}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for update")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for update - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    result = deliberation_crud.update_deliberation(
        db=db,
        deliberation_id=deliberation_id,
        deliberation=deliberation_update
    )
    # print(f"[DEBUG] Successfully updated deliberation {deliberation_id}")
    return result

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
    # print(f"[DEBUG] Attempting to delete deliberation {deliberation_id} with force={force} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for deletion")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for deletion - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
        
    result = deliberation_crud.delete_deliberation(db=db, deliberation_id=deliberation_id, force=force)
    
    if not result["success"]:
        if result.get("needs_confirmation"):
            # Return 409 Conflict with a message indicating confirmation is needed
            # print(f"[DEBUG] Deletion needs confirmation for deliberation {deliberation_id} - has responses")
            raise HTTPException(
                status_code=409, 
                detail={
                    "message": result["message"],
                    "needs_confirmation": True,
                    "force_param_required": True,
                    "responses_count": result.get("response_count", 0)
                }
            )
        # Other error
        # print(f"[DEBUG] Error deleting deliberation {deliberation_id}: {result['message']}")
        raise HTTPException(status_code=500, detail=result["message"])
    
    # print(f"[DEBUG] Successfully deleted deliberation {deliberation_id}")    
    return {"message": result["message"]}

@router.post("/{deliberation_id}/launch", response_model=Deliberation)
def launch_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Launch a deliberation."""
    # print(f"[DEBUG] Launching deliberation {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for launch")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for launch - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.DRAFT:
        # print(f"[DEBUG] Cannot launch deliberation {deliberation_id} - not in draft status (current: {deliberation.status})")
        raise HTTPException(status_code=400, detail="Can only launch draft deliberations")
    result = deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.ACTIVE
    )
    # print(f"[DEBUG] Successfully launched deliberation {deliberation_id}")
    return result

@router.post("/{deliberation_id}/pause", response_model=Deliberation)
def pause_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Pause a deliberation."""
    # print(f"[DEBUG] Pausing deliberation {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for pause")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for pause - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.ACTIVE:
        # print(f"[DEBUG] Cannot pause deliberation {deliberation_id} - not in active status (current: {deliberation.status})")
        raise HTTPException(status_code=400, detail="Can only pause active deliberations")
    result = deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.PAUSED
    )
    # print(f"[DEBUG] Successfully paused deliberation {deliberation_id}")
    return result

@router.post("/{deliberation_id}/resume", response_model=Deliberation)
def resume_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Resume a paused deliberation."""
    # print(f"[DEBUG] Resuming deliberation {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for resume")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for resume - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status != DeliberationStatus.PAUSED:
        # print(f"[DEBUG] Cannot resume deliberation {deliberation_id} - not in paused status (current: {deliberation.status})")
        raise HTTPException(status_code=400, detail="Can only resume paused deliberations")
    result = deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.ACTIVE
    )
    # print(f"[DEBUG] Successfully resumed deliberation {deliberation_id}")
    return result

@router.post("/{deliberation_id}/complete", response_model=Deliberation)
def complete_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Complete a deliberation."""
    # print(f"[DEBUG] Completing deliberation {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for completion")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for completion - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    if deliberation.status not in [DeliberationStatus.ACTIVE, DeliberationStatus.PAUSED]:
        # print(f"[DEBUG] Cannot complete deliberation {deliberation_id} - not in active or paused status (current: {deliberation.status})")
        raise HTTPException(status_code=400, detail="Can only complete active or paused deliberations")
    result = deliberation_crud.update_deliberation_status(
        db=db,
        deliberation_id=deliberation_id,
        status=DeliberationStatus.COMPLETED
    )
    # print(f"[DEBUG] Successfully completed deliberation {deliberation_id}")
    return result

@router.post("/{deliberation_id}/duplicate", response_model=Deliberation)
def duplicate_deliberation(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Duplicate a deliberation with all its settings."""
    # print(f"[DEBUG] Duplicating deliberation {deliberation_id} for user {current_user.id}")
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        # print(f"[DEBUG] Deliberation {deliberation_id} not found for duplication")
        raise HTTPException(status_code=404, detail="Deliberation not found")
    if deliberation.creator_id != current_user.id:
        # print(f"[DEBUG] Permission denied for duplication - user {current_user.id} is not the creator of deliberation {deliberation_id}")
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    try:
        result = deliberation_crud.duplicate_deliberation(
            db=db,
            deliberation_id=deliberation_id,
            creator_id=current_user.id
        )
        # print(f"[DEBUG] Successfully duplicated deliberation {deliberation_id} to {result.id}")
        return result
    except ValueError as e:
        # print(f"[DEBUG] Error duplicating deliberation {deliberation_id}: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        # print(f"[DEBUG] Unexpected error duplicating deliberation {deliberation_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to duplicate deliberation")

@router.get("/{deliberation_id}/stats")
def get_deliberation_stats(
    deliberation_id: UUID,
    db: Session = Depends(get_db)
):
    """Get public statistics for a deliberation."""
    from ...crud.response import get_deliberation_stats
    
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    try:
        stats = get_deliberation_stats(db, deliberation_id)
        
        # Real response timeline data is now included in the stats
        return stats
        
    except Exception as e:
        print(f"[ERROR] Error getting deliberation stats: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/{deliberation_id}/export/yaml", response_class=StreamingResponse)
def export_deliberation_yaml(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export deliberation configuration as YAML file."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Check if user is the creator of the deliberation
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to export this deliberation")
    
    try:
        # Create export data structure with only importable fields
        # Convert enum values to strings to avoid Python-specific YAML tags
        status_str = str(deliberation.status) if deliberation.status else 'active'
        access_type_str = str(deliberation.access_type) if deliberation.access_type else 'public'
        
        export_data = {
            'deliberation': {
                'title': deliberation.title,
                'description': deliberation.description or '',
                'access_type': access_type_str,
                'access_groups': deliberation.access_groups or []
            },
            'config': deliberation.config or {},
            'export_metadata': {
                'exported_at': datetime.utcnow().isoformat(),
                'exported_by': current_user.email,
                'export_version': '1.0'
            }
        }
        
        # Ensure all values are serializable and language-agnostic
        def clean_data(obj):
            """Recursively clean data to ensure it's language-agnostic"""
            if isinstance(obj, dict):
                return {k: clean_data(v) for k, v in obj.items()}
            elif isinstance(obj, list):
                return [clean_data(item) for item in obj]
            elif hasattr(obj, '__dict__'):  # Custom objects
                return str(obj)
            elif obj is None:
                return None
            else:
                return obj
        
        cleaned_data = clean_data(export_data)
        
        # Convert to YAML with safe dumper to avoid Python-specific tags
        yaml_content = yaml.dump(
            cleaned_data, 
            default_flow_style=False, 
            allow_unicode=True, 
            sort_keys=False,
            Dumper=yaml.SafeDumper  # Use SafeDumper to avoid Python-specific tags
        )
        
        # Create filename
        safe_title = "".join(c for c in deliberation.title if c.isalnum() or c in (' ', '-', '_')).rstrip()
        safe_title = safe_title.replace(' ', '_')
        filename = f"{safe_title}_config.yaml"
        
        # Create streaming response
        return StreamingResponse(
            io.BytesIO(yaml_content.encode('utf-8')),
            media_type="application/x-yaml",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        print(f"[ERROR] Error exporting deliberation as YAML: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to export deliberation configuration")

@router.get("/{deliberation_id}/export/pdf", response_class=StreamingResponse)
def export_deliberation_pdf(
    deliberation_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Export deliberation as PDF with rendered previews for all pages."""
    deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
    if not deliberation:
        raise HTTPException(status_code=404, detail="Deliberation not found")
    
    # Check if user is the creator of the deliberation
    if deliberation.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to export this deliberation")
    
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import letter, A4
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import inch
        from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY
        
        # Create PDF buffer
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=72, leftMargin=72, 
                               topMargin=72, bottomMargin=18)
        
        # Get styles
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=24,
            spaceAfter=30,
            alignment=TA_CENTER,
            textColor=colors.HexColor('#1967d2')
        )
        
        heading_style = ParagraphStyle(
            'CustomHeading',
            parent=styles['Heading2'],
            fontSize=16,
            spaceAfter=12,
            spaceBefore=20,
            textColor=colors.HexColor('#333333')
        )
        
        subheading_style = ParagraphStyle(
            'CustomSubHeading',
            parent=styles['Heading3'],
            fontSize=14,
            spaceAfter=10,
            spaceBefore=15,
            textColor=colors.HexColor('#555555')
        )
        
        body_style = ParagraphStyle(
            'CustomBody',
            parent=styles['Normal'],
            fontSize=11,
            spaceAfter=8,
            alignment=TA_JUSTIFY,
            leftIndent=0,
            rightIndent=0
        )
        
        # Build PDF content
        story = []
        
        # Title page
        story.append(Paragraph(f"Deliberation Export: {deliberation.title}", title_style))
        story.append(Spacer(1, 20))
        
        # Metadata table
        metadata_data = [
            ['Property', 'Value'],
            ['Title', deliberation.title],
            ['Description', deliberation.description or 'No description'],
            ['Status', deliberation.status.upper()],
            ['Created', deliberation.created_at.strftime('%Y-%m-%d %H:%M:%S') if deliberation.created_at else 'Unknown'],
            ['Updated', deliberation.updated_at.strftime('%Y-%m-%d %H:%M:%S') if deliberation.updated_at else 'Unknown'],
            ['Access Type', deliberation.access_type or 'public'],
            ['Exported', datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')],
            ['Exported By', current_user.email]
        ]
        
        metadata_table = Table(metadata_data, colWidths=[2*inch, 4*inch])
        metadata_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1967d2')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8f9fa')])
        ]))
        
        story.append(metadata_table)
        story.append(PageBreak())
        
        # Configuration overview
        story.append(Paragraph("Configuration Overview", heading_style))
        
        config = deliberation.config or {}
        modules = config.get('modules', [])
        total_pages = config.get('totalPages', 1)
        
        story.append(Paragraph(f"Total Pages: {total_pages}", body_style))
        story.append(Paragraph(f"Total Modules: {len(modules)}", body_style))
        story.append(Spacer(1, 20))
        
        # Landing page
        landing_page = config.get('landingPage', {})
        if landing_page and landing_page.get('enabled', True):
            story.append(Paragraph("Landing Page", subheading_style))
            story.append(Paragraph(f"<b>Title:</b> {landing_page.get('title', 'Welcome to the Deliberation')}", body_style))
            story.append(Paragraph(f"<b>Content:</b> {landing_page.get('content', 'No content specified')}", body_style))
            if landing_page.get('buttonEnabled'):
                story.append(Paragraph(f"<b>Button:</b> {landing_page.get('buttonText', '')} → {landing_page.get('buttonUrl', '')}", body_style))
            story.append(Spacer(1, 15))
        
        # Group modules by page
        pages_modules = {}
        for module in modules:
            page_index = module.get('pageIndex', 0)
            if page_index not in pages_modules:
                pages_modules[page_index] = []
            pages_modules[page_index].append(module)
        
        # Render each page
        for page_num in sorted(pages_modules.keys()):
            story.append(Paragraph(f"Page {page_num + 1}", heading_style))
            
            page_modules = pages_modules[page_num]
            for i, module in enumerate(page_modules):
                story.append(Paragraph(f"Module {i + 1}: {module.get('title', 'Untitled Module')}", subheading_style))
                
                # Module details table
                module_data = [
                    ['Property', 'Value'],
                    ['ID', module.get('id', 'N/A')],
                    ['Type', module.get('type', 'unknown').upper()],
                    ['Title', module.get('title', 'Untitled')],
                    ['Description', module.get('description', 'No description') or 'No description'],
                    ['Required', 'Yes' if module.get('required', False) else 'No']
                ]
                
                # Add type-specific properties
                module_type = module.get('type', '')
                if module_type == 'text':
                    if module.get('minLength'):
                        module_data.append(['Min Length', str(module.get('minLength'))])
                    if module.get('maxLength'):
                        module_data.append(['Max Length', str(module.get('maxLength'))])
                    if module.get('placeholder'):
                        module_data.append(['Placeholder', module.get('placeholder')])
                    if module.get('banCopyPaste'):
                        module_data.append(['Copy/Paste Ban', 'Enabled' if module.get('banCopyPaste') else 'Disabled'])
                        
                elif module_type == 'likert':
                    module_data.extend([
                        ['Steps', str(module.get('steps', 5))],
                        ['Min Label', module.get('minLabel', 'N/A')],
                        ['Max Label', module.get('maxLabel', 'N/A')]
                    ])
                    
                elif module_type == 'select':
                    options = module.get('options', [])
                    module_data.extend([
                        ['Options', ', '.join(options) if options else 'No options'],
                        ['Multiple Selection', 'Yes' if module.get('multiple', False) else 'No']
                    ])
                    if module.get('maxSelections'):
                        module_data.append(['Max Selections', str(module.get('maxSelections'))])
                        
                elif module_type == 'plaintext':
                    content = module.get('content', 'No content')
                    # Truncate long content
                    if len(content) > 200:
                        content = content[:200] + '...'
                    module_data.append(['Content', content])
                    
                elif module_type == 'ai_chatbot':
                    module_data.extend([
                        ['Max Rounds', str(module.get('maxRounds', 5))],
                        ['Min Rounds', str(module.get('minRounds', 0))],
                        ['Model Type', module.get('modelType', 'gpt-3.5-turbo')]
                    ])
                    system_prompt = module.get('systemPrompt', 'No system prompt')
                    if len(system_prompt) > 200:
                        system_prompt = system_prompt[:200] + '...'
                    module_data.append(['System Prompt', system_prompt])
                
                module_table = Table(module_data, colWidths=[1.5*inch, 4.5*inch])
                module_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4285f4')),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 10),
                    ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.white),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black),
                    ('FONTSIZE', (0, 1), (-1, -1), 9),
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8f9fa')])
                ]))
                
                story.append(module_table)
                story.append(Spacer(1, 15))
            
            if page_num < max(pages_modules.keys()):
                story.append(PageBreak())
        
        # Finishing page
        finishing_page = config.get('finishingPage', {})
        if finishing_page and finishing_page.get('enabled', True):
            story.append(PageBreak())
            story.append(Paragraph("Finishing Page", heading_style))
            story.append(Paragraph(f"<b>Title:</b> {finishing_page.get('title', 'Thank You for Your Participation')}", body_style))
            story.append(Paragraph(f"<b>Content:</b> {finishing_page.get('content', 'Your responses have been recorded successfully.')}", body_style))
            if finishing_page.get('buttonEnabled'):
                story.append(Paragraph(f"<b>Button:</b> {finishing_page.get('buttonText', '')} → {finishing_page.get('buttonUrl', '')}", body_style))
        
        # Access Control
        if deliberation.access_groups:
            story.append(PageBreak())
            story.append(Paragraph("Access Control", heading_style))
            story.append(Paragraph(f"<b>Access Type:</b> {deliberation.access_type}", body_style))
            
            if deliberation.access_groups:
                story.append(Paragraph("<b>Access Groups:</b>", body_style))
                for group in deliberation.access_groups:
                    story.append(Paragraph(f"• {group.get('name', 'Unnamed Group')} (Code: {group.get('code', 'N/A')})", body_style))
        
        # Build PDF
        doc.build(story)
        
        # Create filename
        safe_title = "".join(c for c in deliberation.title if c.isalnum() or c in (' ', '-', '_')).rstrip()
        safe_title = safe_title.replace(' ', '_')
        filename = f"{safe_title}_preview.pdf"
        
        # Return PDF
        buffer.seek(0)
        return StreamingResponse(
            io.BytesIO(buffer.read()),
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        print(f"[ERROR] Error exporting deliberation as PDF: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to export deliberation as PDF") 