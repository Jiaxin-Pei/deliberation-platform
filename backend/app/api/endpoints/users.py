from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from ...core.deps import get_db, get_current_user, get_current_active_superuser
from ...crud import user as user_crud
from ...schemas.user import User, GlobalSettings

router = APIRouter()

@router.get("/me/settings", response_model=Dict[str, Any])
def get_my_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Any:
    """
    Get current user's global settings.
    """
    return user_crud.get_global_settings(db, current_user)

@router.put("/me/settings", response_model=Dict[str, Any])
def update_my_settings(
    settings: GlobalSettings = Body(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Any:
    """
    Update current user's global settings.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Only administrators can update global settings")
    
    updated_user = user_crud.update_global_settings(db, current_user, settings.settings)
    return updated_user.global_settings

@router.get("/settings/api-keys", response_model=Dict[str, str])
def get_api_keys(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Any:
    """
    Get API keys that can be used in AI chatbot modules.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Only administrators can view API keys")
    
    settings = user_crud.get_global_settings(db, current_user)
    return settings.get("api_keys", {}) 