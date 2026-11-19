#!/usr/bin/env python3
"""Create timed viseme cues from Edge-TTS word boundaries.

Works for English (Latin letters) and Hindi (Devanagari). espeak-ng IPA is optional;
ESPEAK_VOICE selects its language (default 'hi' for this Hindi build).
Timing inside each word is estimated, not exact."""
import json, os, shutil, subprocess

src = 'work/word_boundaries.json'
out = 'work/phoneme_visemes.json'
if not os.path.isfile(src):
    raise SystemExit('Missing work/word_boundaries.json; run audio synthesis first.')

ESPEAK_VOICE = os.getenv('ESPEAK_VOICE', 'hi')
words = json.load(open(src, encoding='utf-8'))
ipa_tool = shutil.which('espeak-ng')
mode = f'espeak-ng-ipa-estimated-within-word(voice={ESPEAK_VOICE})' if ipa_tool else 'heuristic-fallback'

DEVA_START, DEVA_END = '\u0900', '\u097F'
OPEN_HI = set('\u0905\u0906\u093E\u090B\u0943')            # अ आ ा ऋ ृ
WIDE_HI = set('\u0907\u0908\u093F\u0940\u090F\u0910\u0947\u0948')  # इ ई ि ी ए ऐ े ै
ROUND_HI = set('\u0909\u090A\u0941\u0942\u0913\u0914\u094B\u094C')  # उ ऊ ु ू ओ औ ो ौ
CLOSED_HI = set('\u092A\u092C\u092D\u092E')                # प ब भ म
TEETH_HI = set('\u092B\u0935')                             # फ व

def viseme(ch):
    c = ch.lower()
    if c in 'bmp': return 'closed'
    if c in 'fv': return 'teeth'
    if c in 'ouw': return 'round'
    if c in 'iy': return 'wide'
    if c in 'ae': return 'open'
    if c in 'tdnl': return 'tongue'
    if ch in OPEN_HI: return 'open'
    if ch in WIDE_HI: return 'wide'
    if ch in ROUND_HI: return 'round'
    if ch in CLOSED_HI: return 'closed'
    if ch in TEETH_HI: return 'teeth'
    if DEVA_START <= ch <= DEVA_END and ch.isalpha(): return 'tongue'  # other consonants
    return 'neutral'

def units(text):
    """Letters and Devanagari signs (matras, halant, anusvara); danda marks excluded."""
    return [c for c in text if c.isalpha() or (DEVA_START <= c <= DEVA_END and c not in '\u0964\u0965')]

cues = []
for w in words:
    txt = str(w.get('text', ''))
    start = float(w.get('offset', 0))
    dur = max(.07, float(w.get('duration', .12)))
    chars = []
    if ipa_tool and txt:
        try:
            ipa = subprocess.check_output([ipa_tool, '-q', '-v', ESPEAK_VOICE, '--ipa=3', txt],
                                          text=True, stderr=subprocess.DEVNULL).strip()
            chars = [c for c in ipa if c.isalpha()]
        except Exception:
            chars = []
    if not chars:
        chars = units(txt)
    if not chars:
        chars = ['ə']
    step = dur / len(chars)
    seq = [{'at': round(start + i * step, 4), 'dur': round(step, 4), 'shape': viseme(ch)} for i, ch in enumerate(chars)]
    cues.append({'scene': w.get('scene'), 'text': txt, 'offset': start, 'duration': dur, 'visemes': seq})

json.dump({'method': mode,
           'accuracy_note': 'Estimated intra-word viseme timing. Edge TTS supplies word boundaries, not exact phoneme timestamps; inspect sync before publishing.',
           'words': cues}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(f'Viseme cues: {len(cues)} words; method={mode}; output={out}')
