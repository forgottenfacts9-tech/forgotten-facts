import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import type { AspectRatio, ExportResolution, FilmProject } from '../src/types/film.ts';
import { generateRemotionCode } from '../src/engine/codeGenerator.ts';
import { normalizeProject, printNormalize } from '../src/engine/kitNormalize.ts';

function getArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const hasFlag = (name: string): boolean => process.argv.includes(`--${name}`);

const filmArg = getArg('film', process.env.FILM_FILE || 'films/sample-film.json');
const resArg = getArg('resolution', process.env.RESOLUTION || '1080p');
const ratioArg = getArg('aspect', process.env.ASPECT_RATIO || 'project-default');
const outArg = getArg('out', process.env.OUT_FILE || 'out/dayone-film.mp4');
const prepareOnly = hasFlag('prepare-only');

const rootDir = process.cwd();
const filmPath = path.resolve(rootDir, filmArg);

if (!fs.existsSync(filmPath)) {
  console.error(`Film JSON not found: ${filmPath}`);
  process.exit(1);
}

const rawJson = fs.readFileSync(filmPath, 'utf8');
const project = JSON.parse(rawJson) as FilmProject;
const kitCheck = normalizeProject(project);
printNormalize(kitCheck, 'ci-render');
if (kitCheck.errors.length) process.exit(1);

if (ratioArg === '16:9' || ratioArg === '9:16') {
  project.aspectRatio = ratioArg as AspectRatio;
}

const resolution: ExportResolution = resArg === '4k' ? '4k' : '1080p';
const ciPublicAudio = path.resolve(rootDir, '.remotion-ci', 'public', 'audio', 'soundtrack.wav');
const hasSoundtrack = fs.existsSync(ciPublicAudio);
if (!hasSoundtrack) {
  console.warn('No soundtrack found (.remotion-ci/public/audio/soundtrack.wav): video will be silent.');
}
const remotionTsx = generateRemotionCode(project, resolution, {
  ci: true,
  audio: hasSoundtrack,
  audioFile: 'audio/soundtrack.wav',
});

const ciDir = path.resolve(rootDir, '.remotion-ci');
const ciSrcDir = path.join(ciDir, 'src');
const ciPublicDir = path.join(ciDir, 'public');
const outAbsPath = path.resolve(rootDir, outArg);

fs.mkdirSync(ciSrcDir, { recursive: true });
fs.mkdirSync(ciPublicDir, { recursive: true });
fs.mkdirSync(path.dirname(outAbsPath), { recursive: true });

// Copy public assets (if any) into Remotion's public/ folder
const rootPublicDir = path.resolve(rootDir, 'public');
if (fs.existsSync(rootPublicDir)) {
  fs.cpSync(rootPublicDir, ciPublicDir, { recursive: true });
}

// The scene visuals/animation come from the story kit; ship it next to the generated composition.
fs.copyFileSync(path.resolve(rootDir, 'src', 'engine', 'storyKit.ts'), path.join(ciSrcDir, 'storyKit.ts'));
fs.writeFileSync(path.join(ciSrcDir, 'DayOneFilm.tsx'), remotionTsx, 'utf8');
fs.writeFileSync(
  path.join(ciSrcDir, 'index.ts'),
  `import { registerRoot } from 'remotion';\nimport { RemotionRoot } from './DayOneFilm';\n\nregisterRoot(RemotionRoot);\n`,
  'utf8'
);

const remotionPkg = {
  name: 'dayone-remotion-ci',
  private: true,
  version: '1.0.0',
  scripts: {
    render: `remotion render src/index.ts DayOneFilm "${outAbsPath}"`,
  },
  dependencies: {
    '@remotion/cli': '^4.0.0',
    '@remotion/google-fonts': '^4.0.0',
    react: '^19.0.0',
    'react-dom': '^19.0.0',
    remotion: '^4.0.0',
  },
};

fs.writeFileSync(
  path.join(ciDir, 'package.json'),
  JSON.stringify(remotionPkg, null, 2),
  'utf8'
);

console.log(`Prepared Remotion project in .remotion-ci for "${project.title}" (${resolution}, ${project.aspectRatio})`);

if (!prepareOnly) {
  console.log('Installing Remotion dependencies in .remotion-ci...');
  execSync('npm install --no-audit --no-fund', { cwd: ciDir, stdio: 'inherit' });
  console.log(`Rendering MP4 to ${outAbsPath}...`);
  execSync(`npx remotion render src/index.ts DayOneFilm "${outAbsPath}"`, {
    cwd: ciDir,
    stdio: 'inherit',
  });
  console.log(`Render complete: ${outAbsPath}`);
}
