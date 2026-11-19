"""Render profiles (short / long). Shared by every tool so script path and
duration limits live in exactly one place: config/profiles.json.

Selection order for the script file: SCRIPT_FILE env var, then the active
PROFILE's script, then scripts/short.json.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, 'config', 'profiles.json')
DEFAULT_SCRIPT = 'scripts/short.json'
WORDS_PER_SECOND = 2.05  # measured: 106 Hindi words -> 52.0 s of TTS (hi-IN-MadhurNeural, rate -8%)


def all_profiles():
    with open(CONFIG, encoding='utf-8') as f:
        return json.load(f)


def get(name):
    profiles = all_profiles()
    if name not in profiles:
        raise SystemExit(f'Unknown profile "{name}". Available: {", ".join(sorted(profiles))}')
    return profiles[name]


def active_name():
    return os.environ.get('PROFILE') or None


def active():
    name = active_name()
    return get(name) if name else None


def script_file():
    prof = active()
    return os.environ.get('SCRIPT_FILE') or (prof or {}).get('script') or DEFAULT_SCRIPT


def limits():
    """(min_seconds, max_seconds) of the active profile, or None."""
    prof = active()
    return (prof['min_seconds'], prof['max_seconds']) if prof else None
