# OWNER: A
"""Import-only smoke test for FirestoreRepo (requires no GCP credentials)."""


def test_firestore_repo_import() -> None:
    """FirestoreRepo module imports cleanly without connecting to GCP."""
    from app.repo.firestore_repo import FirestoreRepo

    assert FirestoreRepo is not None
