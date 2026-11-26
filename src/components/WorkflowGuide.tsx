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
              StoryKit সম্পূর্ণ silent থাকবে; শুধু background music, ambience ও scene অনুযায়ী SFX যোগ হবে।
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
          <li><strong className="text-neutral-200">স্থায়ী Channel Identity:</strong> একই মূল Character, Art Style, Animation Quality, Rendering ও Editing Identity রাখুন। শুধু ভিন্ন দেখানোর জন্য Character বা Art Style ঘোরাবেন না।</li>
          <li><strong className="text-neutral-200">প্রতিটি ভিডিওর নিজস্ব গল্প:</strong> আলাদা premise, central insight, conflict, character choice, consequence ও ending তৈরি করুন। একই template-এ শুধু topic বদলে ভিডিও প্রকাশ করবেন না।</li>
          <li><strong className="text-neutral-200">Creator Perspective ও Viewer Value:</strong> Gemini-র draft-এ নিজের বাস্তব পর্যবেক্ষণ/থিসিস যোগ করুন। নিজের অভিজ্ঞতা না থাকলে মিথ্যা anecdote নয়—নিজস্ব বিশ্লেষণ ও যাচাইযোগ্য তথ্য ব্যবহার করুন।</li>
          <li><strong className="text-neutral-200">Silent Cinematic Audio:</strong> কোনো AI Voice, narration, dialogue বা TTS নয়। শুধু background music, ambience এবং scene/clip অনুযায়ী SFX থাকবে।</li>
          <li><strong className="text-neutral-200">YouTube Kit Originality Audit:</strong> scene specificity, story arc, clip-action variety, editorial interpretation, viewer value, research notes, silent-audio fields, SFX mapping ও approved-film overlap পরীক্ষা করুন। এটি monetization guarantee নয়।</li>
          <li><strong className="text-neutral-200">Approved-film archive:</strong> শুধু নিজে review/approve করা বা প্রকাশিত JSON <span className="font-mono text-neutral-200">films/archive/</span>-এ রাখুন। Gemini draft নিজে archive করে না, যাতে অসম্পাদিত draft ভবিষ্যৎ similarity check নষ্ট না করে।</li>
          <li><strong className="text-neutral-200">Research & rights:</strong> factual claims-এর source খুলে যাচাই করুন এবং music/SFX/artwork-এর licence record রাখুন। AI disclosure ও advertiser-friendliness প্রকাশের আগে মানুষকে যাচাই করতে হবে।</li>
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
            <span className="font-mono text-neutral-200">visual_theme</span> বেছে silent visual draft JSON তৈরি করুন, তারপর Studio-র{' '}
            <strong>Code Export → Import JSON</strong>-এ নিয়ে Scene, Clip, Camera ও Sound Design এডিট করুন।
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
          <span>৭. Silent Cinematic Sound Design</span>
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          StoryKit-এ কোনো spoken dialogue, narration, voiceover বা TTS ব্যবহার হয় না। শুধু background music, non-verbal ambience এবং প্রতিটি Scene/Clip অনুযায়ী SFX ব্যবহার হবে। CI-তে speech-free Mixkit WAV fetch করার চেষ্টা হয়; local preview-তে recorded WAV রাখতে হলে <span className="font-mono text-neutral-200">public/audio/sfx/</span>-এ রাখুন এবং <span className="font-mono text-neutral-200">public/audio/sfx/library.json</span>-এ licence/source metadata-সহ sound ID যুক্ত করুন।
        </p>
      </div>


    </div>
  );
}

