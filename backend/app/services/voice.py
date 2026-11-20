# OWNER: B
"""Gemini Live voice session setup and system instruction builder."""
from app.models import MerchantPolicy, Order, VoiceSessionRequest, VoiceSessionResponse, Workflow
from app.repo.base import Repo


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
