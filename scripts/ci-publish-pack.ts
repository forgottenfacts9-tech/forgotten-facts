/**
 * ci-publish-pack.ts - one run, everything you need to upload:
 *   thumbnail-1/2/3.jpg (1280x720), title.txt, description.txt, hashtags.txt, tags.txt,
 *   publish-package.md (copy-paste ready) and publish-package.json.
 *
 * Text comes from the optional "publish" block of the film JSON. Whatever is missing is built
 * from the film itself (title, scene captions). No Gemini, no API key.
 *
 * "publish" block (all fields optional):
 *   {
 *     "title": "...",                      YouTube title, max 100 chars
 *     "description": "...",                paragraphs, hashtags are appended automatically
 *     "hashtags": ["motivation", ...],     with or without '#', max 15 used
 *     "tags": ["motivational story", ...], hidden YouTube tags, max 500 chars in total
 *     "thumbnailText": "LAST 100 TIMES\nRACE 101",   up to 3 lines, '\n' splits lines
 *     "thumbnailScenes": ["m01-hook", "m22-first"]    scene ids (or 1-based numbers) for the frames
 *   }
 *
 * Usage: tsx scripts/ci-publish-pack.ts --film out/film.json --video out/json-kit-video.mp4
 *          [--aspect 16:9|9:16] [--out out/publish]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const filmPath = arg('film', 'out/film.json');
const videoPath = arg('video', 'out/json-kit-video.mp4');
const outDir = arg('out', 'out/publish');

if (!fs.existsSync(filmPath)) { console.error(`Film JSON not found: ${filmPath}`); process.exit(1); }
if (!fs.existsSync(videoPath)) { console.error(`Video not found: ${videoPath}`); process.exit(1); }

const film: any = JSON.parse(fs.readFileSync(filmPath, 'utf8'));
const pub: any = film.publish && typeof film.publish === 'object' ? film.publish : {};
const scenes: any[] = Array.isArray(film.scenes) ? film.scenes : [];
const aspect = arg('aspect', film.aspectRatio || '16:9') === '9:16' ? '9:16' : '16:9';
fs.mkdirSync(outDir, { recursive: true });

// ------------------------------------------------------------------ helpers
const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
const captionOf = (s: any): string =>
  [s?.kit?.caption, s?.kit?.villain].map((x) => clean(String(x ?? '').replace(/\|/g, ' '))).filter(Boolean).join(' ');
const sentence = (s: string) => (/[.!?"”]$/.test(s) ? s : `${s}.`);
const cut = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');

const STOP = new Set(('the a an and or but of to in on at for with from by is was were be been it its he she they his her their him them you your i we our my me this that these those as so not no yes into out up down over than then there here when while after before again once ever never just only still even more most one two three first last day days year years new old very'.split(' ')));

// ------------------------------------------------------------------ title
const rawTitle = clean(pub.title || film.title || 'Untitled story');
const title = cut(rawTitle, 100);

// ------------------------------------------------------------------ description
const lines = scenes.map(captionOf).filter(Boolean);
const pick = (f: number) => lines[Math.min(lines.length - 1, Math.max(0, Math.round((lines.length - 1) * f)))] || '';
let description: string;
if (clean(pub.description)) {
  description = String(pub.description).replace(/\r/g, '').trim();
} else {
  const hook = sentence(pick(0));
  const teaser = [pick(0.3), pick(0.55), pick(0.8)].filter(Boolean).map(sentence).join(' ');
  const closer = sentence(pick(1));
  description = [hook, teaser, closer, 'If this story moved you, share it with someone who needs it today.'].filter(Boolean).join('\n\n');
}

// ------------------------------------------------------------------ video length
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', videoPath], { encoding: 'utf8' }));
const videoDur = Number(probe?.format?.duration) || 0;
if (videoDur < 1) { console.error('Could not read the video duration.'); process.exit(1); }

// ------------------------------------------------------------------ hashtags and tags
const DEFAULT_TAGS = ['motivation', 'motivationalstory', 'inspiration', 'mindset', 'nevergiveup', 'success'];
const wordsOf = (txt: string) => txt.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
const freq = new Map<string, number>();
for (const w of wordsOf(`${title} ${lines.join(' ')}`)) freq.set(w, (freq.get(w) || 0) + 1);
const keywords = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, 4);

const toHash = (h: string) => '#' + clean(h).replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '');
const rawHash: string[] = Array.isArray(pub.hashtags) && pub.hashtags.length ? pub.hashtags : [...DEFAULT_TAGS, ...keywords];
if (aspect === '9:16' && videoDur <= 180) rawHash.unshift('Shorts'); // vertical and up to 3 minutes can run as a Short
const hashtags = [...new Set(rawHash.map(toHash).filter((h) => h.length > 1))].slice(0, 15); // YouTube ignores all hashtags above 15

const rawTags: string[] = Array.isArray(pub.tags) && pub.tags.length
  ? pub.tags
  : [...DEFAULT_TAGS.map((t) => t.replace('motivationalstory', 'motivational story').replace('nevergiveup', 'never give up')), ...keywords, 'short film', 'animated story'];
const tags: string[] = [];
let tagChars = 0;
for (const t of rawTags.map(clean).filter(Boolean)) {
  if (tags.some((x) => x.toLowerCase() === t.toLowerCase())) continue;
  if (tagChars + t.length + 1 > 480) break; // YouTube limit: 500 characters in total
  tags.push(t);
  tagChars += t.length + 1;
}

const fullDescription = `${description}\n\n${hashtags.join(' ')}`.slice(0, 5000);

// ------------------------------------------------------------------ thumbnail text
function thumbLines(): string[] {
  const src = clean(pub.thumbnailText) ? String(pub.thumbnailText) : '';
  let ls = src ? src.split(/\\n|\n/).map(clean).filter(Boolean) : [];
  if (!ls.length) {
    const firstSentence = title.split(/[.!?|]/)[0].trim();
    const base = firstSentence.split(/\s+/).length >= 2 ? firstSentence : title;
    const words = base.toUpperCase().replace(/[^\p{L}\p{N}\s$%']/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 6);
    const per = Math.ceil(words.length / Math.min(3, Math.ceil(words.length / 2)));
    for (let i = 0; i < words.length; i += per) ls.push(words.slice(i, i + per).join(' '));
  }
  return ls.slice(0, 3).map((l) => l.toUpperCase());
}
const tLines = thumbLines();

// ------------------------------------------------------------------ thumbnails
const sceneDur = scenes.map((s) => Math.max(0.5, Number(s.durationSec) || 0.5));
const starts: number[] = [];
sceneDur.reduce((acc, d, i) => { starts[i] = acc; return acc + d; }, 0);
const totalScene = sceneDur.reduce((a, b) => a + b, 0) || 1;
const timeOfScene = (i: number) => Math.min(videoDur - 0.2, ((starts[i] + sceneDur[i] * 0.62) / totalScene) * videoDur);

function sceneIndex(ref: unknown): number {
  if (typeof ref === 'number') return Math.min(scenes.length - 1, Math.max(0, ref - 1));
  const i = scenes.findIndex((s) => s.id === ref);
  return i;
}
let picks: number[] = (Array.isArray(pub.thumbnailScenes) ? pub.thumbnailScenes : []).map(sceneIndex).filter((i: number) => i >= 0);
if (!picks.length && scenes.length) {
  const n = scenes.length;
  picks = [0, Math.round((n - 1) * 0.72), Math.round((n - 1) * 0.9)];
}
picks = [...new Set(picks)].slice(0, 3);

function findFont(): string {
  const cands = [] as string[];
  try { cands.push(execFileSync('fc-match', ['-f', '%{file}', 'DejaVu Sans:bold'], { encoding: 'utf8' })); } catch { /* no fontconfig */ }
  cands.push('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf');
  const f = cands.find((p) => p && fs.existsSync(p));
  if (!f) { console.error('No bold font found. Install one: sudo apt-get install -y fonts-dejavu-core'); process.exit(1); }
  return f;
}
const font = findFont();
const accent = /^#[0-9a-f]{6}$/i.test(String(film.accentColor)) ? String(film.accentColor) : '#ffd400';
const maxLen = Math.max(...tLines.map((l) => l.length), 1);
const fsByWidth = maxLen <= 11 ? 124 : maxLen <= 14 ? 104 : maxLen <= 18 ? 80 : 64;
// keep the text block short enough that the scene (character, set) stays visible above it
const fs_px = Math.min(fsByWidth, Math.floor(290 / (1.12 * tLines.length)));
const lineH = Math.round(fs_px * 1.12);
const blockH = lineH * tLines.length;
const baseY = Math.max(300, 720 - 40 - blockH);

const made: string[] = [];
picks.forEach((sceneIdx, n) => {
  const frame = path.join(outDir, `.frame-${n + 1}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', timeOfScene(sceneIdx).toFixed(2), '-i', videoPath, '-frames:v', '1', frame]);

  const textFiles = tLines.map((l, i) => {
    const p = path.join(outDir, `.tx-${n + 1}-${i}.txt`);
    fs.writeFileSync(p, l, 'utf8');
    return p;
  });

  const base = aspect === '9:16'
    ? '[0:v]split[a][b];[a]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,boxblur=24:3[bg];[b]scale=-2:720[fg];[bg][fg]overlay=(W-w)/2:0[base]'
    : '[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720[base]';
  const shade = `[base]drawbox=x=0:y=${baseY - 40}:w=iw:h=ih-${baseY - 40}:color=black@0.62:t=fill[sh]`;
  const draws = tLines.map((_, i) => {
    const col = i === tLines.length - 1 ? accent : 'white';
    const inL = i === 0 ? 'sh' : `t${i - 1}`;
    return `[${inL}]drawtext=fontfile=${font}:textfile=${textFiles[i]}:fontsize=${fs_px}:fontcolor=${col}:borderw=9:bordercolor=black:x=(w-text_w)/2:y=${baseY + i * lineH}[t${i}]`;
  });
  const graph = [base, shade, ...draws].join(';');
  const out = path.join(outDir, `thumbnail-${n + 1}.jpg`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', frame, '-filter_complex', graph, '-map', `[t${tLines.length - 1}]`, '-frames:v', '1', '-q:v', '2', out]);
  made.push(out);
  fs.rmSync(frame, { force: true });
  textFiles.forEach((f) => fs.rmSync(f, { force: true }));
});

// ------------------------------------------------------------------ write text files
const w = (name: string, body: string) => fs.writeFileSync(path.join(outDir, name), body + '\n', 'utf8');
w('title.txt', title);
w('description.txt', fullDescription);
w('hashtags.txt', hashtags.join(' '));
w('tags.txt', tags.join(', '));

const mm = Math.floor(videoDur / 60), ss = Math.round(videoDur % 60);
const md = [
  `# Publish package - ${film.id || 'film'}`,
  '',
  `Video length ${mm}:${String(ss).padStart(2, '0')} | ${aspect} | thumbnails: ${made.map((m) => path.basename(m)).join(', ') || 'none'}`,
  '',
  '## Title',
  title,
  '',
  '## Description (copy all)',
  '```',
  fullDescription,
  '```',
  '',
  '## Hashtags',
  hashtags.join(' '),
  '',
  '## Tags (YouTube Studio > More options > Tags)',
  tags.join(', '),
  '',
  `## Thumbnail text`,
  tLines.join(' / '),
  '',
  `Limits checked: title ${title.length}/100, description ${fullDescription.length}/5000, hashtags ${hashtags.length}/15, tags ${tagChars}/500.`,
].join('\n');
w('publish-package.md', md);
fs.writeFileSync(path.join(outDir, 'publish-package.json'), JSON.stringify({
  title, description: fullDescription, hashtags, tags, thumbnailText: tLines,
  thumbnails: made.map((m) => path.basename(m)), aspect, durationSec: Math.round(videoDur),
}, null, 2), 'utf8');

console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n\n');
