#!/usr/bin/env python3
"""Prompted 2D semantic part masks using Grounding DINO + Segment Anything.
Outputs per-part PNG masks and semantic_parts.json. This is an assistive single-view
segmentation stage; ambiguous/occluded parts must be reviewed by a human.
"""
import argparse, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
import torch
from transformers import AutoProcessor, AutoModelForZeroShotObjectDetection, SamProcessor, SamModel

PARTS = [
    "monster body", "monster head", "monster arm", "monster hand", "monster leg", "monster foot",
    "monster eye", "monster mouth", "monster tongue", "monster horn", "monster tail"
]

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--image',required=True); ap.add_argument('--out',default='output/semantic')
    ap.add_argument('--box-threshold',type=float,default=.22); ap.add_argument('--text-threshold',type=float,default=.18)
    ap.add_argument('--min-area',type=int,default=20); ap.add_argument('--device',default='auto')
    a=ap.parse_args(); src=Path(a.image); out=Path(a.out); out.mkdir(parents=True,exist_ok=True)
    image=Image.open(src).convert('RGB'); w,h=image.size
    device=('cuda' if torch.cuda.is_available() else 'cpu') if a.device=='auto' else a.device
    gd_name='IDEA-Research/grounding-dino-tiny'; sam_name='facebook/sam-vit-base'
    gd_proc=AutoProcessor.from_pretrained(gd_name); gd=AutoModelForZeroShotObjectDetection.from_pretrained(gd_name).to(device).eval()
    sam_proc=SamProcessor.from_pretrained(sam_name); sam=SamModel.from_pretrained(sam_name).to(device).eval()
    parts=[]; occupied=np.zeros((h,w),dtype=bool)
    for label in PARTS:
        inputs=gd_proc(images=image,text=label+'.',return_tensors='pt').to(device)
        with torch.inference_mode(): outputs=gd(**inputs)
        det=gd_proc.post_process_grounded_object_detection(outputs,inputs.input_ids,box_threshold=a.box_threshold,text_threshold=a.text_threshold,target_sizes=[(h,w)])[0]
        if len(det['boxes'])==0: continue
        # SAM accepts all detected boxes for this prompt.
        boxes=det['boxes'].detach().cpu().tolist()
        sin=sam_proc(images=image,input_boxes=[boxes],return_tensors='pt').to(device)
        with torch.inference_mode(): sout=sam(**sin)
        masks=sam_proc.post_process_masks(sout.pred_masks.cpu(),sin['original_sizes'].cpu(),sin['reshaped_input_sizes'].cpu())[0]
        scores=sout.iou_scores[0].detach().cpu().numpy()
        for j,mask in enumerate(masks):
            arr=mask[0].numpy() if mask.ndim==3 else mask.numpy()
            arr=arr>0
            if int(arr.sum())<a.min_area: continue
            # Preserve overlapping semantic masks; do not silently erase small parts.
            name=f'{label.replace(" ","_")}_{j+1:02d}'
            # Small morphological cleanup without changing topology aggressively.
            pil=Image.fromarray((arr*255).astype('uint8')).filter(ImageFilter.MedianFilter(3))
            arr=np.asarray(pil)>127
            path=out/(name+'.png'); Image.fromarray((arr*255).astype('uint8')).save(path)
            parts.append({'name':name,'label':label,'mask':path.name,'score':float(scores[j]) if j<len(scores) else None,'area':int(arr.sum()),'bbox_xyxy':[int(x) for x in boxes[j]]})
    report={'source_image':str(src.resolve()),'image_size':[w,h],'model_detection':'Grounding DINO tiny','mask_model':'SAM ViT base','device':device,'parts':parts,
            'warnings':['Single-view masks cannot reveal hidden/back-side anatomy.','Small, stylized, fused, or occluded parts may be missed or mislabeled.','Review masks before using them for production rigging.']}
    (out/'semantic_parts.json').write_text(json.dumps(report,indent=2))
    print(json.dumps({'parts_found':len(parts),'report':str(out/'semantic_parts.json'),'masks':str(out)},indent=2))
if __name__=='__main__': main()
