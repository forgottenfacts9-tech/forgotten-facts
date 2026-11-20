"""Kaggle GPU asset generation for the RigForge Studio script format."""
import json, os, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
def main(script_path):
    data=json.loads(Path(script_path).read_text(encoding="utf-8"))
    out=ROOT/"output"/Path(script_path).stem
    (out/"bg").mkdir(parents=True,exist_ok=True); (out/"voice").mkdir(parents=True,exist_ok=True); (out/"sfx").mkdir(parents=True,exist_ok=True)
    scenes=data["scenes"]; out_cfg=data.get("output",{})
    aspect=out_cfg.get("aspect")
    if not aspect:
        aspect="9:16" if int(out_cfg.get("height",720)) > int(out_cfg.get("width",1280)) else "16:9"
    w,h=(768,1344) if aspect in ("9:16","vertical","shorts","reels") else (1344,768)
    try:
        import torch
        from diffusers import StableDiffusionXLPipeline
        pipe=StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0",torch_dtype=torch.float16,variant="fp16",use_safetensors=True).to("cuda")
        pipe.set_progress_bar_config(disable=True)
        for i,sc in enumerate(scenes):
            target=out/"bg"/f"scene_{i:02d}.png"
            if target.exists() and target.stat().st_size: continue
            prompt=sc.get("bg_prompt") or sc.get("bg") or sc.get("background") or f"Cinematic illustrated environment for {sc.get('title','documentary scene')}"
            prompt += ", detailed cinematic 2D illustration background, environmental storytelling, no people, no characters, no text, 16:9 composition"
            image=pipe(prompt=prompt,negative_prompt="person, human, character, face, text, watermark, blurry, low quality",width=w,height=h,num_inference_steps=28,guidance_scale=6.5).images[0]
            image.save(target); print("Background:",target,flush=True)
        del pipe; torch.cuda.empty_cache()
    except Exception as e:
        print("Background generation warning:",repr(e),flush=True)
    try:
        from gtts import gTTS
        for i,sc in enumerate(scenes):
            text=sc.get("voice") or sc.get("narration") or ""
            target=out/"voice"/f"scene_{i:02d}.mp3"
            supplied=sc.get("voiceFile")
            if supplied:
                src=Path(supplied)
                src=src if src.is_absolute() else ROOT/src
                if src.exists() and not target.exists():
                    import shutil
                    shutil.copy2(src,target)
            if text and not target.exists():
                gTTS(text=text,lang=sc.get("lang",data.get("lang","en")),slow=False).save(str(target))
                print("Voice:",target,flush=True)
    except Exception as e:
        raise RuntimeError("Voice generation failed: "+repr(e))
    # Small procedural SFX library; scene can set sfx to whoosh/impact/step/click.
    try:
        import numpy as np
        from scipy.io import wavfile
        rate=22050
        for i,sc in enumerate(scenes):
            kind=sc.get("sfx")
            if not kind: continue
            supplied=sc.get("sfxFile")
            if supplied:
                src=Path(supplied)
                src=src if src.is_absolute() else ROOT/src
                if src.exists():
                    print("Using bundled SFX:",src,flush=True)
                    continue
            target=out/"sfx"/f"scene_{i:02d}.wav"
            target.parent.mkdir(parents=True,exist_ok=True)
            if target.exists(): continue
            dur={"whoosh":0.75,"impact":0.55,"step":0.28,"click":0.12}.get(kind,0.5)
            n=int(rate*dur); t=np.arange(n)/rate
            rng=np.random.default_rng(100+i)
            noise=rng.normal(0,1,n)
            if kind=="whoosh":
                env=np.sin(np.pi*np.clip(t/dur,0,1))**2
                wave=noise*env*0.42
            elif kind=="impact":
                env=np.exp(-t*9)
                wave=(0.65*np.sin(2*np.pi*(85-45*t)*t)+0.35*noise)*env
            elif kind=="step":
                wave=(0.7*np.sin(2*np.pi*75*t)+0.3*noise)*np.exp(-t*18)
            else:
                wave=np.sin(2*np.pi*1100*t)*np.exp(-t*35)
            peak=max(1e-6,float(np.max(np.abs(wave))))
            wavfile.write(str(target),rate,(wave/peak*0.65*32767).astype(np.int16))
            sc["sfxFile"]=str(target.relative_to(ROOT))
            sc.setdefault("sfxAt",0.15)
            print("SFX:",target,flush=True)
        # Save generated SFX paths into the source script for the renderer.
        Path(script_path).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    except Exception as e:
        print("SFX generation warning:",repr(e),flush=True)
    print("Asset stage complete",flush=True)
if __name__=="__main__":
    if len(sys.argv)!=2: sys.exit("Usage: python gen_assets.py queue/script.json")
    main(sys.argv[1])
