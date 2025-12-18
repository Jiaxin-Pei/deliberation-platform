from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Body, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from uuid import UUID
import httpx
import logging

from ...core.deps import get_db
from ...crud import deliberation as deliberation_crud

logger = logging.getLogger(__name__)

router = APIRouter()


class Message(BaseModel):
    role: str
    content: str


class ChatCompletionRequest(BaseModel):
    model: str
    messages: List[Message]
    temperature: float = 0.7
    deliberation_id: str
    module_id: str


class ChatCompletionResponse(BaseModel):
    role: str
    content: str


def _get_api_key_for_module(deliberation_config: dict, module_id: str) -> Optional[str]:
    """
    Retrieve the API key for a specific module from the deliberation configuration.
    Returns None if no API key is found.
    """
    if not deliberation_config:
        return None
    
    # Find the module in the config
    modules = deliberation_config.get('modules', [])
    target_module = None
    for module in modules:
        if module.get('id') == module_id:
            target_module = module
            break
    
    if not target_module:
        return None
    
    # Check for direct API key
    if target_module.get('apiKeyField'):
        return target_module['apiKeyField']
    
    # Check for global API key reference
    if target_module.get('useGlobalApiKey'):
        global_key_name = target_module['useGlobalApiKey']
        api_keys = deliberation_config.get('apiKeys', {})
        if global_key_name in api_keys:
            return api_keys[global_key_name]
    
    return None


@router.post("/chat/completions", response_model=ChatCompletionResponse)
async def create_chat_completion(
    request: ChatCompletionRequest = Body(...),
    db: Session = Depends(get_db)
) -> Any:
    """
    Secure proxy endpoint for OpenAI chat completions.
    Retrieves the API key from the deliberation configuration stored in the database.
    API keys are never sent from the frontend.
    """
    try:
        # Get the deliberation from the database
        deliberation_id = UUID(request.deliberation_id)
        deliberation = deliberation_crud.get_deliberation(db=db, deliberation_id=deliberation_id)
        
        if not deliberation:
            raise HTTPException(
                status_code=404,
                detail="Deliberation not found"
            )
        
        # Retrieve the API key from the deliberation config
        api_key = _get_api_key_for_module(deliberation.config, request.module_id)
        
        if not api_key:
            raise HTTPException(
                status_code=400,
                detail="No API key configured for this module"
            )
        
        # Make the OpenAI API call
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}"
                },
                json={
                    "model": request.model,
                    "messages": [msg.dict() for msg in request.messages],
                    "temperature": request.temperature
                },
                timeout=60.0
            )
            
            if not response.is_success:
                error_data = response.json() if response.text else {}
                error_message = error_data.get("error", {}).get("message", response.text or "Unknown error")
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"OpenAI API error: {error_message}"
                )
            
            data = response.json()
            
            if "choices" in data and len(data["choices"]) > 0:
                message = data["choices"][0]["message"]
                return ChatCompletionResponse(
                    role=message["role"],
                    content=message["content"]
                )
            else:
                raise HTTPException(
                    status_code=500,
                    detail="Invalid response from OpenAI API"
                )
                
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid deliberation ID format"
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Request to OpenAI API timed out"
        )
    except httpx.RequestError as e:
        logger.error(f"Error connecting to OpenAI API: {str(e)}")
        raise HTTPException(
            status_code=502,
            detail=f"Error connecting to OpenAI API: {str(e)}"
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in OpenAI proxy: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error: {str(e)}"
        )

