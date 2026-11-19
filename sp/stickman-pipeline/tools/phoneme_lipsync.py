#!/usr/bin/env python3
"""Align Hindi grapheme/CTC units to the final scene audio, then map them to visemes.

CTC forced alignment uses the scene transcript as a constraint. It aligns model
emission frames to the actual synthesized audio; it is much better timed than
splitting each TTS word evenly, but the result is still an estimated viseme track,
not a phonetic articulatory ground truth.
"""
import json
import os
import re
import subprocess
import unicodedata
from pathlib import Path

MODEL_DEFAULT = 'Harveenchadha/vakyansh-wav2vec2-hindi-him-4200'
SAMPLE_RATE = 16_000

# Broad visible-mouth groups for the current stylized SVG puppet. These are
# viseme groups, not one unique mouth shape per Hindi phoneme.
OPEN_HI = set('\u0905\u0906\u090b\u0943\u093e\u0943')
WIDE_HI = set('\u0907\u0908\u090f\u0910\u093f\u0940\u0947\u0948')
ROUND_HI = set('\u0909\u090a\u0913\u0914\u0941\u0942\u094b\u094c')
CLOSED_HI = set('\u092a\u092c\u092d\u092e')
TEETH_HI = set('\u092b\u0935')
TONGUE_HI = set('\u091f\u0920\u0921\u0922\u0924\u0925\u0926\u0927\u0928\u0932\u0930\u0936\u0937\u0938')


def normalize_text(text):
    text = unicodedata.normalize('NFC', str(text or '')).lower()
    text = text.replace('\u0964', ' ').replace('\u0965', ' ')
    # Keep Devanagari combining marks, Latin words and whitespace; remove punctuation.
    text = re.sub(r"[^\u0900-\u097fA-Za-z0-9\s]", ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def viseme_for_token(token):
    token = str(token or '').replace('▁', '').replace('|', '').strip()
    if not token or token.startswith('<'):
        return 'neutral'
    lower = token.lower()
    # Vowel signs should dominate the consonant in an orthographic cluster.
    if any(c in ROUND_HI for c in token) or any(c in 'ou w' for c in lower):
        return 'round'
    if any(c in WIDE_HI for c in token) or any(c in 'iy' for c in lower):
        return 'wide'
    if any(c in OPEN_HI for c in token) or any(c in 'ae' for c in lower):
        return 'open'
    if any(c in CLOSED_HI for c in token) or any(c in 'bmp' for c in lower):
        return 'closed'
    if any(c in TEETH_HI for c in token) or any(c in 'fv' for c in lower):
        return 'teeth'
    if any(c in TONGUE_HI for c in token) or any(c in 'tdnl' for c in lower):
        return 'tongue'
    return 'open'


def ctc_viterbi(log_probs, target_ids, blank_id):
    """Return aligned token spans from [frames, vocab] log probabilities."""
    import numpy as np
    if not target_ids:
        return []
    frames, vocab_size = log_probs.shape
    if frames < len(target_ids):
        raise ValueError(f'Audio has {frames} CTC frames for {len(target_ids)} transcript tokens.')
    if any(t < 0 or t >= vocab_size or t == blank_id for t in target_ids):
        raise ValueError('Transcript contains a blank or out-of-vocabulary CTC token.')
    state_tokens = [blank_id]
    for token_id in target_ids:
        state_tokens.extend((int(token_id), blank_id))
    states = len(state_tokens)
    scores = np.full((frames, states), -np.inf, dtype=np.float32)
    back = np.zeros((frames, states), dtype=np.uint8)
    scores[0, 0] = log_probs[0, blank_id]
    scores[0, 1] = log_probs[0, state_tokens[1]]
    for t in range(1, frames):
        for s, token_id in enumerate(state_tokens):
            best = scores[t - 1, s]
            prev = s
            if s > 0 and scores[t - 1, s - 1] > best:
                best = scores[t - 1, s - 1]
                prev = s - 1
            if (s > 1 and s % 2 == 1 and state_tokens[s] != state_tokens[s - 2]
                    and scores[t - 1, s - 2] > best):
                best = scores[t - 1, s - 2]
                prev = s - 2
            scores[t, s] = best + log_probs[t, token_id]
            back[t, s] = prev
    end_state = states - 1
    if states > 1 and scores[-1, states - 2] > scores[-1, states - 1]:
        end_state = states - 2
    if not np.isfinite(scores[-1, end_state]):
        raise ValueError('No CTC path could align the supplied transcript.')
    path = np.empty(frames, dtype=np.int32)
    state = end_state
    path[-1] = state
    for t in range(frames - 1, 0, -1):
        state = int(back[t, state])
        path[t - 1] = state
    aligned = []
    for token_index, token_id in enumerate(target_ids):
        state_id = 2 * token_index + 1
        ids = np.flatnonzero(path == state_id)
        if ids.size == 0:
            raise ValueError(f'CTC path omitted transcript token {token_index}.')
        start, end = int(ids[0]), int(ids[-1] + 1)
        mean_logp = float(log_probs[ids, int(token_id)].mean())
        aligned.append({'token_index': token_index, 'token_id': int(token_id),
                        'start_frame': start, 'end_frame': end,
                        'confidence': float(np.exp(mean_logp))})
    return aligned


def _encode_words(text, tokenizer):
    """Create one CTC sequence while remembering which word each token belongs to."""
    normalized = normalize_text(text)
    words = normalized.split()
    unk = getattr(tokenizer, 'unk_token_id', None)
    blank = getattr(tokenizer, 'pad_token_id', None)
    delimiter = getattr(tokenizer, 'word_delimiter_token', None)
    delimiter_id = tokenizer.convert_tokens_to_ids(delimiter) if delimiter else None
    if delimiter_id == unk:
        delimiter_id = None
    target_ids, metadata = [], []
    for wi, word in enumerate(words):
        ids = tokenizer(word, add_special_tokens=False).input_ids
        ids = [int(i) for i in ids if i is not None and i != blank and i != unk]
        if not ids:
            continue
        if target_ids and delimiter_id is not None and delimiter_id != blank:
            target_ids.append(int(delimiter_id))
            metadata.append({'separator': True, 'word_index': None, 'token': delimiter})
        tokens = tokenizer.convert_ids_to_tokens(ids)
        for token_id, token in zip(ids, tokens):
            target_ids.append(token_id)
            metadata.append({'separator': False, 'word_index': wi,
                             'word': word, 'token': str(token)})
    return words, target_ids, metadata


def _decode_audio(path):
    import numpy as np
    result = subprocess.run(
        ['ffmpeg', '-v', 'error', '-nostdin', '-i', str(path), '-ac', '1',
         '-ar', str(SAMPLE_RATE), '-f', 'f32le', 'pipe:1'],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    audio = np.frombuffer(result.stdout, dtype='<f4').astype(np.float32, copy=False)
    if audio.size == 0:
        raise ValueError(f'FFmpeg decoded no audio from {path}.')
    return audio


def align_scene(audio_path, text, processor, model, device):
    import numpy as np
    import torch
    audio = _decode_audio(audio_path)
    words, target_ids, metadata = _encode_words(text, processor.tokenizer)
    if not target_ids:
        raise ValueError('Transcript has no supported Hindi/Latin character tokens.')
    inputs = processor(audio, sampling_rate=SAMPLE_RATE, return_tensors='pt')
    with torch.inference_mode():
        logits = model(inputs.input_values.to(device)).logits[0]
        log_probs = torch.log_softmax(logits.float(), dim=-1).cpu().numpy()
    blank = model.config.pad_token_id
    aligned = ctc_viterbi(log_probs, target_ids, blank)
    seconds_per_frame = len(audio) / SAMPLE_RATE / log_probs.shape[0]
    by_word = {}
    for segment in aligned:
        info = metadata[segment['token_index']]
        if info['separator']:
            continue
        wi = info['word_index']
        start = segment['start_frame'] * seconds_per_frame
        end = segment['end_frame'] * seconds_per_frame
        cue = {'at': max(0.0, start), 'dur': max(0.025, end - start),
               'shape': viseme_for_token(info['token']),
               'score': segment['confidence']}
        by_word.setdefault(wi, []).append(cue)
    output = []
    for wi, cues in sorted(by_word.items()):
        if not cues:
            continue
        start = min(c['at'] for c in cues)
        end = max(c['at'] + c['dur'] for c in cues)
        # Merge adjacent identical mouth shapes; retain genuine silent gaps.
        merged = []
        for cue in cues:
            if (merged and merged[-1]['shape'] == cue['shape']
                    and cue['at'] <= merged[-1]['at'] + merged[-1]['dur'] + 0.025):
                prev = merged[-1]
                prev['dur'] = max(prev['dur'], cue['at'] + cue['dur'] - prev['at'])
                prev['score'] = (prev['score'] + cue['score']) / 2
            else:
                merged.append(dict(cue))
        output.append({'text': words[wi], 'offset': round(start, 4),
                       'duration': round(end - start, 4),
                       'score': round(sum(c['score'] for c in cues) / len(cues), 4),
                       'visemes': [{'at': round(c['at'], 4), 'dur': round(c['dur'], 4),
                                    'shape': c['shape'], 'score': round(c['score'], 4)}
                                   for c in merged]})
    return output


def fallback_scene(scene_index, word_boundaries):
    """Use Edge word times with a grapheme-time approximation only if CTC fails."""
    cues = []
    for word in word_boundaries:
        if int(word.get('scene', -1)) != scene_index:
            continue
        text = unicodedata.normalize('NFC', str(word.get('text', '')))
        units = []
        for char in text:
            if unicodedata.category(char).startswith('M') and units:
                units[-1] += char
            elif char.isalpha() or '\u0900' <= char <= '\u097f':
                units.append(char)
        if not units:
            continue
        start = float(word.get('offset', 0))
        duration = max(0.07, float(word.get('duration', 0.12)))
        step = duration / len(units)
        visemes = [{'at': round(start + i * step, 4), 'dur': round(step, 4),
                    'shape': viseme_for_token(ch), 'score': 0.0}
                   for i, ch in enumerate(units)]
        cues.append({'text': text, 'offset': start, 'duration': duration,
                     'score': 0.0, 'visemes': visemes})
    return cues


def main():
    from profiles import script_file

    script_path = os.environ.get('SCRIPT_FILE') or script_file()
    script = json.loads(Path(script_path).read_text(encoding='utf-8'))
    scenes = script.get('scenes', [])
    boundary_path = Path('work/word_boundaries.json')
    boundaries = json.loads(boundary_path.read_text(encoding='utf-8')) if boundary_path.is_file() else []
    model_id = os.environ.get('LIPSYNC_MODEL', MODEL_DEFAULT)
    force_fallback = os.environ.get('LIPSYNC_MODE', 'ctc').lower() in {'fallback', 'word'}
    processor = model = None
    model_error = None
    device = 'cpu'
    if not force_fallback:
        try:
            import torch
            from transformers import AutoModelForCTC, AutoProcessor
            device = 'cuda' if torch.cuda.is_available() else 'cpu'
            print(f'Loading Hindi CTC aligner: {model_id} ({device})', flush=True)
            processor = AutoProcessor.from_pretrained(model_id)
            model = AutoModelForCTC.from_pretrained(model_id).to(device).eval()
        except Exception as exc:
            model_error = str(exc)
            processor = model = None
            if os.environ.get('LIPSYNC_STRICT', '0') == '1':
                raise RuntimeError(f'Could not load CTC aligner {model_id}: {exc}') from exc
            print(f'CTC model unavailable; using word-time fallback: {exc}', flush=True)

    words_out = []
    ctc_count = 0
    for i, scene in enumerate(scenes):
        text = (scene.get('narration') or '').strip()
        if not text:
            continue
        audio_path = Path(f'work/voice/scene_{i:03}.mp3')
        cues = []
        if processor is not None and model is not None and audio_path.is_file():
            try:
                cues = align_scene(audio_path, text, processor, model, device)
                for cue in cues:
                    cue['scene'] = i
                ctc_count += len(cues)
            except Exception as exc:
                if os.environ.get('LIPSYNC_STRICT', '0') == '1':
                    raise RuntimeError(f'CTC alignment failed for scene {i}: {exc}') from exc
                print(f'Scene {i}: CTC alignment failed; falling back to Edge word timing: {exc}')
        if not cues:
            cues = fallback_scene(i, boundaries)
            for cue in cues:
                cue['scene'] = i
        words_out.extend(cues)

    method = 'ctc-forced-grapheme-alignment' if ctc_count and ctc_count == len(words_out) else (
        'hybrid-ctc-and-word-time-fallback' if ctc_count else 'word-time-grapheme-fallback')
    payload = {
        'method': method,
        'model': model_id if ctc_count else None,
        'model_error': model_error,
        'accuracy_note': ('Hindi CTC frames are forced-aligned to the supplied transcript, then grouped into broad mouth visemes. '
                          'This is substantially better timed than equal per-word splitting, but CTC/grapheme timing is not a perfect phoneme ground truth; review low-confidence words.'),
        'words': words_out,
    }
    Path('work/phoneme_visemes.json').write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"Viseme cues: {len(words_out)} words; aligned={ctc_count}; method={method}; output=work/phoneme_visemes.json")


if __name__ == '__main__':
    main()
