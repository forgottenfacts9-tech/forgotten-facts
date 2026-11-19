#!/usr/bin/env python3
"""Offline check of every profile: script validates and the estimated runtime
lands inside the profile's window. Exit 1 on any failure. No network needed."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, profiles
from generate_story import validate

WPS = profiles.WORDS_PER_SECOND
bad = 0
for name, prof in sorted(profiles.all_profiles().items()):
    with open(prof['script'], encoding='utf-8') as f: doc = validate(json.load(f))
    est = 0.0; words = 0
    for s in doc['scenes']:
        w = len(s.get('narration', '').split()); words += w
        est += max(float(s.get('duration', 0) or 0), sum(float(b.get('dur', 0)) for b in s['beats']), w / WPS, 2.0)
    ok = prof['min_seconds'] <= est <= prof['max_seconds'] and len(doc['scenes']) >= prof['min_scenes'] and words >= prof['min_words']
    bad += not ok
    print(f"{'OK  ' if ok else 'FAIL'} {name:6} {prof['script']:20} scenes={len(doc['scenes']):3} words={words:5} est={est:6.1f}s target={prof['min_seconds']}-{prof['max_seconds']}s")
sys.exit(1 if bad else 0)
