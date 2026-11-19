"""Pure helpers for keeping explainer captions readable and music beds continuous."""


def group_subtitle_words(words, max_words=6, max_chars=42, max_duration=3.2, max_gap=0.38):
    """Group absolute word-boundary events into short, phrase-level subtitle cues.

    Each input item requires ``scene``, ``start``, ``end`` and ``text``. Word-level
    timing remains available separately for lip-sync; this function only creates
    readable burned-in caption phrases.
    """
    cues = []
    current = []

    def flush():
        if not current:
            return
        cues.append({
            "scene": current[0]["scene"],
            "start": current[0]["start"],
            "end": current[-1]["end"],
            "text": " ".join(item["text"].strip() for item in current if item["text"].strip()),
        })
        current.clear()

    sentence_end = (".", "?", "!", "।", "॥", ";", ":")
    for word in words:
        text = str(word.get("text", "")).strip()
        if not text:
            continue
        start = float(word.get("start", 0.0))
        end = max(start + 0.06, float(word.get("end", start + 0.12)))
        item = {"scene": word.get("scene"), "start": start, "end": end, "text": text}
        if current:
            joined = " ".join(x["text"] for x in current) + " " + text
            span = end - current[0]["start"]
            gap = start - current[-1]["end"]
            boundary = (
                item["scene"] != current[0]["scene"]
                or gap > max_gap
                or len(current) >= max_words
                or len(joined) > max_chars
                or span > max_duration
                or current[-1]["text"].endswith(sentence_end)
            )
            if boundary:
                flush()
        current.append(item)
    flush()
    return cues


def coalesce_adjacent_music(events, tolerance=0.05):
    """Merge adjacent cues using the same music file and gain into one bed.

    Events are ``(path, start, duration, volume)`` tuples. Gaps, track changes,
    or gain changes remain separate so fades at genuine transitions are preserved.
    """
    merged = []
    for path, start, duration, volume in events:
        start, duration, volume = float(start), float(duration), float(volume)
        if duration <= 0:
            continue
        if merged:
            prev_path, prev_start, prev_duration, prev_volume = merged[-1]
            prev_end = prev_start + prev_duration
            if path == prev_path and abs(volume - prev_volume) < 1e-6 and abs(start - prev_end) <= tolerance:
                merged[-1] = (prev_path, prev_start, start + duration - prev_start, prev_volume)
                continue
        merged.append((path, start, duration, volume))
    return merged
