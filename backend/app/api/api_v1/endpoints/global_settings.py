from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, models, schemas
from app.api import deps

router = APIRouter()

@router.get("/", response_model=List[schemas.GlobalSettingPublic])
def read_settings(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Retrieve global settings.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    settings = crud.global_setting.get_settings(db, skip=skip, limit=limit)
    return settings

@router.post("/", response_model=schemas.GlobalSetting)
def create_setting(
    *,
    db: Session = Depends(deps.get_db),
    setting_in: schemas.GlobalSettingCreate,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Create new global setting.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Check if the setting with this key already exists
    existing_setting = crud.global_setting.get_setting_by_key(db, key=setting_in.key)
    if existing_setting:
        raise HTTPException(
            status_code=400,
            detail=f"Setting with key '{setting_in.key}' already exists"
        )
    
    setting = crud.global_setting.create_setting(
        db=db, setting=setting_in, created_by=current_user.id
    )
    return setting

@router.get("/{setting_id}", response_model=schemas.GlobalSetting)
def read_setting(
    *,
    db: Session = Depends(deps.get_db),
    setting_id: int,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Get global setting by ID.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    setting = crud.global_setting.get_setting(db, setting_id=setting_id)
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    return setting

@router.put("/{setting_id}", response_model=schemas.GlobalSetting)
def update_setting(
    *,
    db: Session = Depends(deps.get_db),
    setting_id: int,
    setting_in: schemas.GlobalSettingUpdate,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Update a global setting.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    setting = crud.global_setting.get_setting(db, setting_id=setting_id)
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    setting = crud.global_setting.update_setting(
        db=db, setting_id=setting_id, setting=setting_in
    )
    return setting

@router.delete("/{setting_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_setting(
    *,
    db: Session = Depends(deps.get_db),
    setting_id: int,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Delete a global setting.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    setting = crud.global_setting.get_setting(db, setting_id=setting_id)
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    crud.global_setting.delete_setting(db=db, setting_id=setting_id)

@router.get("/key/{key}", response_model=schemas.GlobalSetting)
def read_setting_by_key(
    *,
    db: Session = Depends(deps.get_db),
    key: str,
    current_user: models.User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Get global setting by key.
    Only administrators can access this endpoint.
    """
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    setting = crud.global_setting.get_setting_by_key(db, key=key)
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    return setting 