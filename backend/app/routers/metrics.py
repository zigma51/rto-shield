# OWNER: A
"""Dashboard overview and impact metrics endpoints."""
from fastapi import APIRouter

from app.models import MetricsOverview

router = APIRouter()


@router.get("/api/metrics/overview", response_model=MetricsOverview)
def metrics_overview() -> MetricsOverview:
    """Return live KPI counts across current orders."""
    # TODO(A4)
    return MetricsOverview()


@router.get("/api/metrics/impact")
def metrics_impact() -> dict:
    """Return simulated historical impact metrics."""
    # TODO(A4)
    return {"label": "placeholder", "items": []}
