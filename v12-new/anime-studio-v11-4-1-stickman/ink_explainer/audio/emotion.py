def annotate_narration(text: str, mood: str = "conversational") -> dict:
    return {"text": text, "delivery": mood, "pause_after_sentences": True, "emphasis_terms": [], "tts_adapter": "reuse_existing_stickman_tts_or_configure_provider"}
