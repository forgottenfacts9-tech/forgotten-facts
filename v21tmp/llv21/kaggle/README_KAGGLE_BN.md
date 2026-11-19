# Kaggle-এ চালানোর নোট

Kaggle Notebook-এ Internet ON, GPU ON করে project ZIP upload/extract করো। TripoSR-এর official dependency stack পুরোনো হতে পারে; তাই Python 3.10/3.11 environment সবচেয়ে নির্ভরযোগ্য। Kaggle-এর default Python সংস্করণে dependency conflict হলে এই pipeline ব্যর্থ হতে পারে।

প্রয়োজনীয় জিনিস:
- TripoSR repository ও checkpoint download করার Internet access
- `git`, `python`, `pip`
- Blender binary (`apt-get update && apt-get install -y blender` কাজ করলে ব্যবহার করা যায়; repository availability নিশ্চিত নয়)

Blender পাওয়া গেলে project root-এ:

```bash
python run_pipeline.py --image /kaggle/input/your-dataset/monster.png --bootstrap --blender blender --out /kaggle/working/output
```

শেষে `/kaggle/working/output` থেকে GLB, BLEND, MP4 ও JSON report download করো। যদি Blender package না পাওয়া যায় বা TripoSR dependency install ব্যর্থ হয়, PC/Linux workflow ব্যবহার করো। Kaggle-এ runtime/quota/Internet policy বদলাতে পারে।
