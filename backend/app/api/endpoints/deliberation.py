from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from sqlalchemy.orm import Session
from uuid import UUID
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
                    'maxLabel': module.get('maxLabel', '')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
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
                    'randomizeOptions': module.get('randomizeOptions', False)
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed select module: {filtered_module}")
            
            elif module_type == 'text':
                # For text modules, ensure we have minLength, maxLength, placeholder
                filtered_module = {
                    'id': module.get('id', ''),
                    'type': module_type,
                    'title': module.get('title', ''),
                    'description': module.get('description'),
                    'required': module.get('required', False),
                    'pageIndex': module.get('pageIndex', 0),
                    'minLength': module.get('minLength'),
                    'maxLength': module.get('maxLength'),
                    'placeholder': module.get('placeholder')
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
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
                    'seedComments': module.get('seedComments', [])
                }
                # Remove any None values
                filtered_module = {k: v for k, v in filtered_module.items() if v is not None}
                processed_modules.append(filtered_module)
                # print(f"[DEBUG] Processed comment_voting module: {filtered_module}")
            
            else:
                # For other module types, keep as is
                processed_modules.append(module)
        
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