# OWNER: B
"""Indian delivery address parsing and completeness intelligence."""
from app.models import Address


def analyze(raw: str, city: str | None, pincode: str | None) -> Address:
    """Parse a raw address string into structured fields and completeness score."""
    raise NotImplementedError("TODO(B3)")


def recompute(address: Address) -> Address:
    """Recompute missing fields, issues, and completeness score for an Address."""
    raise NotImplementedError("TODO(B3)")
