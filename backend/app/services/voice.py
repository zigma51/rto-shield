# OWNER: B
"""Gemini Live voice session setup and system instruction builder."""
from datetime import UTC, datetime, timedelta

from google import genai
from google.genai import types

from app.config import get_settings
from app.models import MerchantPolicy, Order, VoiceSessionRequest, VoiceSessionResponse, Workflow
from app.repo.base import Repo

TEST_CONFIG: dict[str, object] = {
    "responseModalities": ["AUDIO"],
    "systemInstruction": (
        "Aap ek friendly Hindi-speaking assistant hain. Chhote sentences mein Hinglish mein baat karein. "
        "Agar user time pooche to get_time tool call karein."
    ),
    "inputAudioTranscription": {},
    "outputAudioTranscription": {},
    "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}},
    "tools": [
        {
            "functionDeclarations": [
                {
                    "name": "get_time",
                    "description": "Returns the current time in India.",
                    "parameters": {"type": "OBJECT", "properties": {}},
                }
            ]
        }
    ],
}


def create_test_session() -> dict:
    """Mint a single-use ephemeral Live token for the Voice Lab page."""
    settings = get_settings()
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"api_version": "v1alpha"},
    )
    now = datetime.now(UTC)
    token = client.auth_tokens.create(
        config=types.CreateAuthTokenConfig(
            uses=1,
            expire_time=now + timedelta(minutes=30),
            new_session_expire_time=now + timedelta(minutes=2),
        )
    )
    return {
        "token": token.name,
        "model": settings.gemini_live_model,
        "config": TEST_CONFIG,
    }


def build_system_instruction(
    order: Order,
    policy: MerchantPolicy,
    workflow: Workflow,
    language: str,
) -> str:
    """Build the grounded system instruction for a Gemini Live voice session."""
    raise NotImplementedError("TODO(B2)")


def create_session(repo: Repo, req: VoiceSessionRequest) -> VoiceSessionResponse:
    """Create a voice interaction and mint a short-lived Gemini Live ephemeral token."""
    raise NotImplementedError("TODO(B2)")
