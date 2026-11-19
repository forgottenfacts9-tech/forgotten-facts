"""Research brief template. Add verified sources before factual script approval."""
from datetime import datetime, timezone

def make_research_brief(topic: str) -> dict:
    if not topic.strip():
        raise ValueError("topic cannot be empty")
    return {"topic": topic.strip(), "created_at": datetime.now(timezone.utc).isoformat(),
            "research_questions": [f"What is currently known about {topic.strip()}?", "Which claims are strongly evidenced?", "What remains uncertain or debated?"],
            "claims": [], "sources": [], "status": "needs_research"}
