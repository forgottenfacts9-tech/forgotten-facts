# V11 Character Animation Upgrade (বাংলা)

## কী যোগ হয়েছে
- `tools/generate_ai_motion.py`: Kaggle CUDA-তে reference-guided SDXL keyframe এবং Stable Video Diffusion XT image-to-video shot generation.
- IP-Adapter reference image conditioning; `--reference` হিসেবে **একটি চরিত্রের আলাদা crop** দিতে হবে, সম্পূর্ণ contact sheet নয়।
- SVD XT একটি keyframe থেকে ছোট motion shot তৈরি করে; এটি full-body rig-এর বিকল্প নয় এবং পরিচয়/অঙ্গপ্রত্যঙ্গের drift হতে পারে।
- `config/characters/layered-character-template.json`: আলাদা transparent body-part assets-এর জন্য production rig manifest.

## চালানো (Kaggle GPU)

```bash
pip install -U diffusers transformers accelerate safetensors pillow imageio[ffmpeg]
python tools/generate_ai_motion.py \
  --reference assets/characters/ancient_human_reference.png \
  --prompt "ancient human walking slowly beside a prehistoric cave, full body, side view" \
  --out output/ai_motion --frames 25 --fps 7
```

প্রথমবার SDXL, IP-Adapter এবং SVD XT weights ডাউনলোড হবে; Kaggle Internet access চালু থাকতে হবে। Model license/usage terms দেখে নিন। VRAM কম হলে OOM হতে পারে; তখন ছোট batch/কম frame ব্যবহার বা অন্য GPU দরকার।

## Character Sheet থেকে সত্যিকারের full-body rig করার আবশ্যক ইনপুট
বর্তমান sheet একটি flattened image/contact sheet। সেখান থেকে নির্ভুলভাবে elbow/knee/individual fingers rig করা যায় না। প্রতিটি চরিত্রের জন্য একই canvas-এ aligned transparent PNG layer দরকার: head, torso, pelvis, upper/lower arms, hands, fingers, thighs, shins, feet, eyes, brows, mouth shapes, hair/clothes front/back. এগুলো প্রস্তুত হলে manifest-এর `layer_files` পূরণ করে skeletal rig bind করতে হবে। Template ইচ্ছাকৃতভাবে blank; অনুপস্থিত artwork layer স্বয়ংক্রিয়ভাবে তৈরি হয়েছে বলে দাবি করে না।

## যাচাই
- `python -m py_compile tools/generate_ai_motion.py`
- AI generation test করতে Kaggle GPU, internet, model download এবং একটি character crop আবশ্যক। এই repository build-এ GPU inference চালানো হয়নি।
