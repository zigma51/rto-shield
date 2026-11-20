# OWNER: B
"""Address parsing and completeness analysis endpoint."""
from collections.abc import Callable

from fastapi import APIRouter, HTTPException

from app.models import Address, AddressAnalyzeRequest
from app.services import address

router = APIRouter()


def _run_stub[T](fn: Callable[[], T]) -> T:
    """Execute a stubbed call and convert NotImplementedError to HTTP 501."""
    try:
        return fn()
    except NotImplementedError as exc:
        raise HTTPException(status_code=501, detail=str(exc)) from exc


@router.post("/api/address/analyze", response_model=Address)
def analyze_address(req: AddressAnalyzeRequest) -> Address:
    """Parse and score an Indian delivery address."""
    return _run_stub(lambda: address.analyze(req.raw, req.city, req.pincode))
