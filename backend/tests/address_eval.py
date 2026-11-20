# OWNER: B
"""Evaluation harness for Indian delivery address extraction and completeness scoring."""
import argparse
import json
import sys
import unicodedata
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings  # noqa: E402
from app.services import address  # noqa: E402

EVAL_PATH = Path(__file__).resolve().parent / "address_eval.json"
RESULTS_PATH = Path(__file__).resolve().parent / "address_eval_results.json"
TEXT_FIELDS = ("flat_house", "building", "landmark", "city", "pincode")
ALL_FIELDS = (*TEXT_FIELDS, "missing_fields")


def _norm_text(value: str | None, is_city: bool = False) -> str:
    """Lowercase and strip Unicode punctuation while preserving non-ASCII scripts."""
    if not value:
        return ""
    text = address.normalize_city(value) if is_city else value.strip().lower()
    no_punct = "".join(" " if unicodedata.category(ch).startswith("P") else ch for ch in text)
    return " ".join(no_punct.split())


def _field_matches(field: str, actual: object, expected: object) -> bool:
    """Compare a single evaluated field using spec rules."""
    if field == "missing_fields":
        actual_set = set(actual or []) if isinstance(actual, list) else set()
        expected_set = set(expected or []) if isinstance(expected, list) else set()
        return actual_set == expected_set

    norm_actual = _norm_text(actual if isinstance(actual, str) else None, is_city=(field == "city"))
    norm_expected = _norm_text(expected if isinstance(expected, str) else None, is_city=(field == "city"))
    if not norm_actual and not norm_expected:
        return True
    if not norm_actual or not norm_expected:
        return False
    return (norm_actual in norm_expected) or (norm_expected in norm_actual)


def run_eval(fallback_only: bool = False) -> dict:
    """Run address extraction across the 15-case eval set and write results JSON."""
    cases = json.loads(EVAL_PATH.read_text(encoding="utf-8"))
    settings = get_settings()
    mode = "fallback" if (fallback_only or not settings.gemini_api_key) else "gemini"

    correct_counts = {field: 0 for field in ALL_FIELDS}
    failed_cases: list[dict] = []

    for idx, case in enumerate(cases, start=1):
        raw = case["raw"]
        expected = case["expected"]
        if fallback_only:
            result = address.apply_checks(address.regex_extract(raw, None, None))
        else:
            result = address.analyze(raw, None, None)

        mismatches: dict[str, dict[str, object]] = {}
        for field in ALL_FIELDS:
            actual_val = getattr(result, field)
            expected_val = expected[field]
            if _field_matches(field, actual_val, expected_val):
                correct_counts[field] += 1
            else:
                mismatches[field] = {"expected": expected_val, "actual": actual_val}

        if mismatches:
            failed_cases.append({"case": idx, "raw": raw, "mismatches": mismatches})

    total_cases = len(cases)
    per_field = {
        field: round(correct_counts[field] / total_cases, 4) if total_cases else 0.0
        for field in ALL_FIELDS
    }
    total_checks = total_cases * len(ALL_FIELDS)
    overall = round(sum(correct_counts.values()) / total_checks, 4) if total_checks else 0.0

    summary = {"mode": mode, "overall": overall, "per_field": per_field}
    RESULTS_PATH.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(f"Address eval mode={mode} cases={total_cases} overall={overall:.2%}")
    for field in ALL_FIELDS:
        print(f"  {field}: {correct_counts[field]}/{total_cases} ({per_field[field]:.2%})")
    if failed_cases:
        print(f"Failed cases ({len(failed_cases)}):")
        for item in failed_cases:
            print(f"  Case {item['case']}: {item['raw']}")
            for field, diff in item["mismatches"].items():
                print(f"    {field}: expected={diff['expected']!r} actual={diff['actual']!r}")
    return summary


def main() -> None:
    """CLI entry point for address extraction evaluation."""
    parser = argparse.ArgumentParser(description="Evaluate Indian address parsing accuracy.")
    parser.add_argument(
        "--fallback-only",
        action="store_true",
        help="Force deterministic regex fallback path instead of calling Gemini.",
    )
    args = parser.parse_args()
    run_eval(fallback_only=args.fallback_only)


if __name__ == "__main__":
    main()
