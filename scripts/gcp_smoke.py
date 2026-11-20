#!/usr/bin/env python3
# OWNER: A
"""Smoke test for Firestore, BigQuery, and Gemini API connectivity."""

from __future__ import annotations

from datetime import datetime, timezone
import os
import sys

from google import genai
from google.cloud import bigquery, firestore


def check_firestore(project: str) -> bool:
    """Write, read, and delete a smoke document in Firestore."""
    try:
        db = firestore.Client(project=project)
        doc_ref = db.collection("_smoke").document("ping")
        doc_ref.set({"ts": datetime.now(timezone.utc).isoformat()})
        snap = doc_ref.get()
        if not snap.exists:
            raise RuntimeError("Smoke document not found after write")
        doc_ref.delete()
        print("firestore OK")
        return True
    except Exception as exc:
        print(f"firestore FAILED: {type(exc).__name__}: {exc}")
        return False


def check_bigquery(project: str, region: str, dataset: str) -> bool:
    """Run a test query and list tables in the target BigQuery dataset."""
    try:
        client = bigquery.Client(project=project, location=region)
        rows = list(client.query("SELECT 1 AS ok", location=region).result())
        if not rows or rows[0].ok != 1:
            raise RuntimeError("Unexpected SELECT 1 result")
        list(client.list_tables(f"{project}.{dataset}"))
        print("bigquery OK")
        return True
    except Exception as exc:
        print(f"bigquery FAILED: {type(exc).__name__}: {exc}")
        return False


def check_gemini() -> None:
    """Call Gemini generate_content if GEMINI_API_KEY is configured."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("gemini SKIPPED (no key)")
        return

    model = os.environ.get("GEMINI_TEXT_MODEL") or "gemini-3.8-flash"
    try:
        client = genai.Client(api_key=api_key)
        client.models.generate_content(
            model=model,
            contents="Reply with the single word OK",
        )
        print("gemini OK")
    except Exception as exc:
        print(f"gemini FAILED: {type(exc).__name__}")


def main() -> int:
    """Run GCP smoke checks and exit non-zero if Firestore or BigQuery fails."""
    project = os.environ.get("GCP_PROJECT", "").strip()
    if not project:
        print("ERROR: GCP_PROJECT environment variable is required", file=sys.stderr)
        return 1

    region = os.environ.get("REGION") or "asia-south1"
    dataset = os.environ.get("BQ_DATASET") or "rto_shield"

    fs_ok = check_firestore(project)
    bq_ok = check_bigquery(project, region, dataset)
    check_gemini()
    return 0 if (fs_ok and bq_ok) else 1


if __name__ == "__main__":
    raise SystemExit(main())
