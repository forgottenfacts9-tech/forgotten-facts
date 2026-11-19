"""Analyze one uploaded monster image and create an editable motion plan + Wan prompt.
Run on Kaggle GPU. Model weights download from Hugging Face on first run.
"""
from pathlib import Path
from PIL import Image
import argparse, json, re

MODEL_ID = "Qwen/Qwen2.5-VL-3B-Instruct"

INSTRUCTION = '''You are a character-animation planning assistant. Inspect this image and describe ONLY visible features.
Return valid JSON only with this schema:
{
 "character_summary": "short visual description",
 "visible_parts": ["..."],
 "safe_motion_candidates": [
  {"part":"visible part", "motion":"small plausible movement", "intensity":"subtle|medium"}
 ],
 "camera_motion": "one simple camera move",
 "environment_motion": "one subtle environmental motion",
 "identity_constraints": ["preserve ..."],
 "wan_prompt": "a concise image-to-video prompt in English"
}
Rules: never invent hidden limbs or parts; do not claim a still image proves a part is independently riggable. Preserve exact character count, silhouette, colors, markings, face, and visible appendages. Prefer subtle motions that reduce image distortion. If a part is ambiguous, say so. No copyrighted character references.'''

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--image', required=True)
    ap.add_argument('--out', default='/kaggle/working/motion_plan')
    args=ap.parse_args()
    image_path=Path(args.image)
    if not image_path.exists(): raise SystemExit(f'Image not found: {image_path}')
    try:
        import torch
        from transformers import Qwen2_5_VLForConditionalGeneration, AutoProcessor
        from qwen_vl_utils import process_vision_info
    except Exception as e:
        raise SystemExit('Install dependencies first: pip install -q -U transformers accelerate qwen-vl-utils\n'+str(e))
    processor=AutoProcessor.from_pretrained(MODEL_ID)
    model=Qwen2_5_VLForConditionalGeneration.from_pretrained(
        MODEL_ID, torch_dtype="auto", device_map="auto", attn_implementation="eager")
    messages=[{"role":"user","content":[{"type":"image","image":str(image_path)},
                 {"type":"text","text":INSTRUCTION}]}]
    prompt=processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    image_inputs, video_inputs=process_vision_info(messages)
    inputs=processor(text=[prompt], images=image_inputs, videos=video_inputs,
                     padding=True, return_tensors="pt").to(model.device)
    generated=model.generate(**inputs, max_new_tokens=700, do_sample=False)
    trimmed=[o[len(i):] for i,o in zip(inputs.input_ids,generated)]
    raw=processor.batch_decode(trimmed, skip_special_tokens=True)[0]
    match=re.search(r'\{.*\}',raw,re.S)
    if not match: raise SystemExit('Model did not return JSON. Raw response:\n'+raw)
    try: data=json.loads(match.group())
    except json.JSONDecodeError: raise SystemExit('Invalid JSON from model. Raw response:\n'+raw)
    out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    (out/'motion_plan.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
    wan=data.get('wan_prompt','')
    constraints=' Preserve the exact input character identity, silhouette, colors, face, and number of visible parts. Do not add, remove, merge, or duplicate limbs or eyes. Keep motion smooth and restrained.'
    (out/'wan_prompt.txt').write_text(wan+constraints+' Seamless short loop; stable camera unless specified.')
    print(json.dumps(data,ensure_ascii=False,indent=2))
    print(f"\nSaved: {out/'motion_plan.json'} and {out/'wan_prompt.txt'}")

if __name__=='__main__': main()
