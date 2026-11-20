# OWNER: A
"""Typed agent tool execution endpoint."""
from collections.abc import Callable

from fastapi import APIRouter, HTTPException

from app.models import ToolCallRequest, ToolResult
from app.repo import get_repo
from app.tools import executor

router = APIRouter()


def _run_stub[T](fn: Callable[[], T]) -> T:
    """Execute a stubbed call and convert NotImplementedError to HTTP 501."""
    try:
        return fn()
    except NotImplementedError as exc:
        raise HTTPException(status_code=501, detail=str(exc)) from exc


@router.post("/api/tools/{tool_name}", response_model=ToolResult)
def call_tool(tool_name: str, req: ToolCallRequest) -> ToolResult:
    """Invoke a named backend tool through tools/executor.py."""
    repo = get_repo()
    return _run_stub(
        lambda: executor.execute(
            repo=repo,
            order_id=req.order_id,
            interaction_id=req.interaction_id,
            tool_name=tool_name,
            args=req.args,
            channel="VOICE",
        )
    )
