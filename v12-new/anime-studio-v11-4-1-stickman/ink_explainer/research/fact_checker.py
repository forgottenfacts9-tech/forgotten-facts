"""Rule-based gate: claims are not treated as verified without cited sources."""
def check_claims(claims: list[dict]) -> dict:
    missing = [i for i, c in enumerate(claims) if not c.get("sources")]
    weak = [i for i, c in enumerate(claims) if c.get("confidence") not in {"high", "medium", "low"}]
    return {"passed": not missing and not weak, "claims_total": len(claims), "missing_sources_indices": missing,
            "invalid_confidence_indices": weak, "note": "Human review is required; this gate checks citation metadata, not truth."}
