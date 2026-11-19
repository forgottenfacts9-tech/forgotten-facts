def generate_title_ideas(topic: str) -> list[str]:
    t = topic.strip().rstrip("?.!")
    return [f"What Really Happened When {t}?", f"How Did Humans Deal With {t}?", f"The Surprising Truth About {t}", f"What Most People Get Wrong About {t}"]
