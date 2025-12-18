from fastapi import APIRouter
from .endpoints import deliberation, participant, response, auth, openai

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(deliberation.router, prefix="/deliberations", tags=["deliberations"])
api_router.include_router(participant.router, prefix="/participants", tags=["participants"])
api_router.include_router(response.router, prefix="/responses", tags=["responses"])
api_router.include_router(openai.router, prefix="/openai", tags=["openai"]) 