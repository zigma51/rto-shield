# OWNER: A
"""Single typed action executor: Gemini proposes; typed tools, merchant policy and the audit trail decide."""
from app.models import Channel, ToolResult
from app.repo.base import Repo


def execute(
    repo: Repo,
    order_id: str,
    interaction_id: str | None,
    tool_name: str,
    args: dict,
    channel: Channel,
) -> ToolResult:
    """Validate merchant policy and execute a customer-facing tool action."""
    raise NotImplementedError("TODO(A3)")
