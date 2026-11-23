import { Terminal, Film, Sparkles, Volume2 } from 'lucide-react';

export function WorkflowGuide() {
  return (
    <div className="max-w-[980px] mx-auto w-full space-y-8 pb-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">
          কোডিং দিয়ে Day One Films স্টাইল ভিডিও বানানোর গাইড
        </h1>
        <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
          এই স্টুডিওতে আপনি সরাসরি ব্রাউজারেই কোডের মাধ্যমে অ্যানিমেশন বানাতে ও{' '}
          <span className="text-neutral-200 font-mono">.webm</span> ভিডিও হিসেবে এক্সপোর্ট করতে
          পারবেন। আর যদি নিজের কম্পিউটারে 4K 60fps MP4 রেন্ডার করতে চান, তবে Remotion ব্যবহার
          করতে পারেন।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
          <div className="flex items-center gap-2.5 text-white font-display font-semibold">
            <Sparkles className="w-4 h-4 text-[#F97316]" />
            <span>১. ব্রাউজার থেকেই সরাসরি ভিডিও তৈরি (সবচেয়ে দ্রুত)</span>
          </div>
          <ol className="space-y-2 text-sm text-neutral-400 list-decimal list-inside leading-relaxed">
            <li>
              <strong className="text-neutral-200">Generate with AI</strong> বাটনে ক্লিক করে যেকোনো
              টপিক (বাংলা বা ইংরেজি) দিন।
            </li>
            <li>
              ডান পাশের <strong className="text-neutral-200">Scene Inspector</strong> থেকে প্রতিটি
              সিনের ভিজ্যুয়াল, অ্যাকসেন্ট কালার, টাইমিং ও সাউন্ড ইফেক্ট কাস্টমাইজ করুন।
            </li>
            <li>
              চাইলে <strong className="text-neutral-200">Add Voiceover Audio</strong> দিয়ে আপনার
              রেকর্ড করা বা ElevenLabs ভয়েস যোগ করুন।
            </li>
            <li>
              উপরে ডানদিকের <strong className="text-neutral-200">Export Video</strong> বাটনে ক্লিক
              করুন—সরাসরি অডিওসহ ভিডিও ডাউনলোড হয়ে যাবে।
            </li>
          </ol>
        </div>

        <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
          <div className="flex items-center gap-2.5 text-white font-display font-semibold">
            <Volume2 className="w-4 h-4 text-[#F97316]" />
            <span>২. প্রফেশনাল অডিও ও সাউন্ড ডিজাইন টিপস</span>
          </div>
          <ul className="space-y-2 text-sm text-neutral-400 leading-relaxed">
            <li>
              <strong className="text-neutral-200">Frame Rate:</strong> ২৪fps বা ১২fps ব্যবহার
              করলে হাতে-আঁকা সিনেমাটিক ফিল আসে।
            </li>
            <li>
              <strong className="text-neutral-200">Sub-Bass Drone:</strong> গভীর ব্যাকগ্রাউন্ড
              ড্রোন সিনগুলোর মাঝে শূন্যতা পূরণ করে।
            </li>
            <li>
              <strong className="text-neutral-200">Transition SFX:</strong> হুকের শুরুতে{' '}
              <span className="font-mono text-neutral-200">boom</span>, মাঝের সিনে{' '}
              <span className="font-mono text-neutral-200">tick/whoosh</span>, আর শেষে{' '}
              <span className="font-mono text-neutral-200">chime</span> ব্যবহার করুন।
            </li>
          </ul>
        </div>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Sparkles className="w-4 h-4 text-[#F97316]" />
          <span>৩. টেমপ্লেট ও Mass-Produced Content ঝুঁকি এড়ানোর সেফটি চেকলিস্ট</span>
        </div>
        <ul className="space-y-2 text-sm text-neutral-400 leading-relaxed">
          <li>
            <strong className="text-neutral-200">একই ভিডিওতে ক্যারেক্টার, ছবি ও ভিজ্যুয়াল থিম রোটেশন:</strong>{' '}
            ডান পাশের <span className="text-neutral-200">Character, Photo &amp; Style Rotation</span> থেকে প্রতিটি সিনেই{' '}
            <span className="text-neutral-200">Anime Comic Hoodie (২৪টি পোজ), Ink Sketch, Trench Detective, Custom Photo</span> এবং{' '}
            <span className="text-neutral-200">Warm Paper / Blueprint / Vintage Sepia</span> থিম ঘুরিয়ে ব্যবহার করুন—যাতে ভিডিও কখনোই একই টেমপ্লেট মনে না হয়।
          </li>
          <li>
            <strong className="text-neutral-200">মাল্টি-ভয়েস ও নিজস্ব অভিজ্ঞতা (Personal Angle):</strong>{' '}
            সিন অনুযায়ী আলাদা AI Voice পারসোনা দিন অথবা <span className="text-neutral-200 font-medium">Record Own Voice</span> ব্যবহার করুন। স্ক্রিপ্ট জেনারেট করার সময় নিজের বাস্তব অভিজ্ঞতা দিলে ভিডিও কখনোই জেনেরিক AI কপি মনে হবে না।
          </li>
          <li>
            <strong className="text-neutral-200">YouTube Kit অডিট ও 8+ Min:</strong> এক্সপোর্টের আগে{' '}
            <span className="text-neutral-200 font-medium">YouTube Kit</span> খুলে Human Co-Authorship ও Anti-Template স্কোর যাচাই করুন।
          </li>
        </ul>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-4">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Terminal className="w-4 h-4 text-[#F97316]" />
          <span>৪. লোকাল পিসিতে Remotion দিয়ে 4K MP4 রেন্ডার করার কমান্ড</span>
        </div>
        <p className="text-sm text-neutral-400">
          <strong className="text-neutral-200">Code Export</strong> ট্যাব থেকে{' '}
          <span className="font-mono text-neutral-200">DayOneFilm.tsx</span> ফাইলটি ডাউনলোড করে
          নিচের কমান্ডগুলো চালান:
        </p>
        <pre className="p-4 rounded-lg bg-[#07080A] border border-neutral-800 font-mono text-xs text-neutral-200 overflow-x-auto leading-6">
{`# ১. নতুন Remotion প্রজেক্ট তৈরি করুন
npx create-video@latest dayone-film

# ২. ডাউনলোড করা DayOneFilm.tsx ফাইলটি src/ ফোল্ডারে রাখুন
# ৩. সরাসরি MP4 হিসেবে রেন্ডার করুন
npx remotion render src/index.ts DayOneFilm out/final-film.mp4`}
        </pre>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-2">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Film className="w-4 h-4 text-[#F97316]" />
          <span>৫. .webm থেকে .mp4 কনভার্ট (যদি প্রয়োজন হয়)</span>
        </div>
        <p className="text-sm text-neutral-400">
          ব্রাউজার থেকে এক্সপোর্ট করা <span className="font-mono text-neutral-200">.webm</span> ফাইল
          সরাসরি YouTube / CapCut-এ আপলোড করা যায়। আর এক কমান্ডে MP4 করতে চাইলে FFmpeg ব্যবহার করুন:
        </p>
        <pre className="p-3 rounded-lg bg-[#07080A] border border-neutral-800 font-mono text-xs text-neutral-200 overflow-x-auto">
{`ffmpeg -i exported-film.webm -c:v libx264 -crf 18 -c:a aac final.mp4`}
        </pre>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Terminal className="w-4 h-4 text-[#F97316]" />
          <span>৬. GitHub Workflow (Co-Authored Human-Review Pipeline)</span>
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          ব্লাইন্ড জিরো-এডিট অটোপাইলটের বদলে এখন GitHub Actions-এ ডিফল্টভাবে{' '}
          <span className="font-mono text-neutral-200">draft_json_for_human_review</span> মোড রয়েছে:
        </p>
        <ul className="space-y-2 text-sm text-neutral-400 leading-relaxed">
          <li>
            <strong className="text-neutral-200">১. ড্রাফট → স্টুডিও এডিট → রেন্ডার (সবচেয়ে নিরাপদ):</strong>{' '}
            <span className="font-mono text-neutral-200">.github/workflows/ai-autopilot-film.yml</span>{' '}
            থেকে <span className="font-mono text-neutral-200">personal_angle</span>,{' '}
            <span className="font-mono text-neutral-200">story_format</span>,{' '}
            <span className="font-mono text-neutral-200">visual_theme</span> ও{' '}
            <span className="font-mono text-neutral-200">voice_persona</span> বেছে ড্রাফট JSON তৈরি করুন, তারপর Studio-র{' '}
            <strong>Code Export → Import JSON</strong>-এ নিয়ে নিজের মতো এডিট ও ভয়েস যোগ করুন।
          </li>
          <li>
            <strong className="text-neutral-200">২. ফাইনাল 1080p/4K MP4 রেন্ডার:</strong>{' '}
            এডিট করা JSON <span className="font-mono text-neutral-200">films/*.json</span>-এ পুশ করলে{' '}
            <span className="font-mono text-neutral-200">.github/workflows/render-film.yml</span>{' '}
            অটোমেটিক MP4 তৈরি করে Artifact হিসেবে দেবে।
          </li>
        </ul>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Volume2 className="w-4 h-4 text-emerald-400" />
          <span>৭. F5-TTS দিয়ে নিজের ভয়েস ক্লোন করার গাইড</span>
        </div>
        <ol className="space-y-2 text-sm text-neutral-400 list-decimal list-inside leading-relaxed">
          <li>
            স্টুডিওর নিচের ট্রান্সপোর্ট বার থেকে{' '}
            <strong className="text-neutral-200">Clone Voice (F5-TTS)</strong> বাটনে ক্লিক করুন।
          </li>
          <li>
            ব্যাকগ্রাউন্ড মিউজিক ছাড়া পরিষ্কার ৫–১৫ সেকেন্ডের একটি{' '}
            <strong className="text-neutral-200">Reference Voice Sample</strong> রেকর্ড করুন বা আপলোড করুন, তারপর{' '}
            <strong className="text-neutral-200">Auto-Transcribe</strong> চাপুন।
          </li>
          <li>
            সবচেয়ে নির্ভরযোগ্য ও ফ্রি GPU-তে ক্লোন করতে নিচের <strong>৮ নং ধাপে</strong> দেখানো GitHub Workflow থেকে সরাসরি Kaggle Kernel রান করুন এবং পাওয়া <span className="font-mono text-neutral-200">cloned_voice_pack.json</span> ফাইলটি <strong className="text-neutral-200">Import Kaggle Pack (.json)</strong> দিয়ে লোড করুন।
          </li>
        </ol>
      </div>

      <div className="p-6 rounded-xl bg-[#0D0F13] border border-neutral-800/80 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span>৮. GitHub Workflow থেকেই Kaggle GPU Kernel ট্রিগার করার গাইড</span>
        </div>
        <ol className="space-y-2 text-sm text-neutral-400 list-decimal list-inside leading-relaxed">
          <li>
            Kaggle-এর <strong className="text-neutral-200">Settings → API → Create New Token</strong>{' '}
            থেকে পাওয়া <span className="font-mono text-neutral-200">kaggle.json</span>-এর ক্রেডেনশিয়াল আপনার GitHub Repo-এর{' '}
            <strong className="text-neutral-200">Settings → Secrets and variables → Actions</strong>-এ যোগ করুন:
            <span className="font-mono text-neutral-200"> KAGGLE_USERNAME</span> ও{' '}
            <span className="font-mono text-neutral-200">KAGGLE_KEY</span> (অথবা পুরো JSON{' '}
            <span className="font-mono text-neutral-200">KAGGLE_API_TOKEN</span> হিসেবে)।
          </li>
          <li>
            GitHub-এর <strong className="text-neutral-200">Actions</strong> ট্যাব থেকে{' '}
            <span className="font-mono text-neutral-200">DayOne Studio - Trigger Kaggle F5-TTS Kernel</span>{' '}
            সিলেক্ট করে <span className="font-mono text-neutral-200">film_file</span> ও আপনার ভয়েস ক্লিপ{' '}
            (<span className="font-mono text-neutral-200">reference_audio_url</span>, Kaggle Dataset অথবা রেপোর{' '}
            <span className="font-mono text-neutral-200">voice-samples/reference.wav</span>) দিয়ে রান করুন।
          </li>
          <li>
            Kaggle GPU-তে সব সিনের ভয়েস ক্লোন হয়ে অটোমেটিক GitHub Artifact হিসেবে{' '}
            <span className="font-mono text-neutral-200">cloned_voice_pack.json</span> ও প্রতিটি{' '}
            <span className="font-mono text-neutral-200">scene_XX.wav</span> ডাউনলোড হয়ে যাবে—যা Studio-র{' '}
            <strong className="text-neutral-200">Clone Voice (F5-TTS) → Import Kaggle Pack (.json)</strong> দিয়ে ১ ক্লিকেই লোড করতে পারবেন।
          </li>
        </ol>
      </div>
    </div>
  );
}

