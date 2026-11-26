import { useCallback, useEffect, useRef, useState } from 'react';
import { FILM_PRESETS } from './data/presets';
import type { AspectRatio, CinemaFps, FilmProject, FilmScene } from './types/film';
import { KIT_FRAME_READY_EVENT, getSceneAtTime, getTotalDuration, renderFilmFrame } from './engine/canvasRenderer';
import { KIT_POSES, KIT_SETS } from './engine/storyKit';
import { CinemaAudioEngine } from './engine/audioEngine';
import { selectSceneSfx } from './engine/sfxSelector';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { CanvasStage } from './components/CanvasStage';
import { SceneInspector } from './components/SceneInspector';
import { CodeWorkbench } from './components/CodeWorkbench';
import { TemplatesView } from './components/TemplatesView';
import { WorkflowGuide } from './components/WorkflowGuide';
import { AiDirectorModal } from './components/AiDirectorModal';
import { YouTubeKitModal } from './components/YouTubeKitModal';

export default function App() {
  const [project, setProject] = useState<FilmProject>(() => structuredClone(FILM_PRESETS[0]));
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [humanEditCount, setHumanEditCount] = useState(0);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isYouTubeKitOpen, setIsYouTubeKitOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<CinemaAudioEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const lastSceneIdxRef = useRef<number>(-1);

  if (!audioRef.current) {
    audioRef.current = new CinemaAudioEngine();
  }

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Draw frame whenever project or currentTime changes while paused
  useEffect(() => {
    currentTimeRef.current = currentTime;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFilmFrame(ctx, project, currentTime);
  }, [project, currentTime, activeTab]);

  // A kit frame finished decoding: repaint the current time so paused previews never stay blank
  useEffect(() => {
    const repaint = () => {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderFilmFrame(ctx, project, currentTimeRef.current);
    };
    window.addEventListener(KIT_FRAME_READY_EVENT, repaint);
    return () => window.removeEventListener(KIT_FRAME_READY_EVENT, repaint);
  }, [project]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || isExporting) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const total = getTotalDuration(project);
    lastFrameTsRef.current = performance.now();

    const step = (now: number) => {
      const dt = (now - lastFrameTsRef.current) / 1000;
      lastFrameTsRef.current = now;

      let nextTime = currentTimeRef.current + dt;
      if (nextTime >= total) {
        nextTime = 0;
        lastSceneIdxRef.current = -1;
        audioRef.current?.startPlayback(project.droneEnabled, 0, project.musicMood);
      }

      const { index, clipIndex, scene } = getSceneAtTime(project, nextTime);
      const shotToken = index * 10000 + clipIndex;
      if (shotToken !== lastSceneIdxRef.current) {
        lastSceneIdxRef.current = shotToken;
        setSelectedSceneIndex(index);
        if (scene.audioEvents?.length) scene.audioEvents.forEach((event) => void audioRef.current?.triggerLibrarySfx(event.soundId, event));
        else { const selectedSfx = selectSceneSfx(scene); if (selectedSfx) void audioRef.current?.triggerLibrarySfx(selectedSfx.id); else audioRef.current?.triggerSfx(scene.sfxCue); }
      }

      currentTimeRef.current = nextTime;
      setCurrentTime(nextTime);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderFilmFrame(ctx, project, nextTime);
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, isExporting, project]);

  // Cleanup background music and SFX engine on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.stopPlayback();
    };
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isExporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      audioRef.current?.stopPlayback();
    } else {
      lastSceneIdxRef.current = -1;
      audioRef.current?.startPlayback(
        project.droneEnabled,
        currentTimeRef.current,
        project.musicMood
      );
      setIsPlaying(true);
    }
  }, [isPlaying, isExporting, project.droneEnabled, project.musicMood]);

  const handleRestart = useCallback(() => {
    currentTimeRef.current = 0;
    lastSceneIdxRef.current = -1;
    setCurrentTime(0);
    setSelectedSceneIndex(0);
    if (isPlaying) {
      audioRef.current?.startPlayback(project.droneEnabled, 0, project.musicMood);
    }
  }, [isPlaying, project.droneEnabled, project.musicMood]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      currentTimeRef.current = timeSec;
      setCurrentTime(timeSec);
      const { index, clipIndex } = getSceneAtTime(project, timeSec);
      lastSceneIdxRef.current = index * 10000 + clipIndex;
      setSelectedSceneIndex(index);
      if (isPlaying) {
        audioRef.current?.startPlayback(project.droneEnabled, timeSec, project.musicMood);
      }
    },
    [project, isPlaying]
  );

  const handleSelectScene = useCallback(
    (index: number) => {
      setSelectedSceneIndex(index);
      let startSec = 0;
      for (let i = 0; i < index && i < project.scenes.length; i++) {
        startSec += project.scenes[i].durationSec;
      }
      currentTimeRef.current = startSec + 0.05;
      lastSceneIdxRef.current = index * 10000;
      setCurrentTime(startSec + 0.05);
      if (isPlaying) {
        audioRef.current?.startPlayback(project.droneEnabled, startSec, project.musicMood);
      }
    },
    [project, isPlaying]
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleUpdateProject = useCallback((patch: Partial<FilmProject>) => {
    setHumanEditCount((c) => c + 1);
    setProject((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateScene = useCallback((index: number, patch: Partial<FilmScene>) => {
    setHumanEditCount((c) => c + 1);
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, idx) => (idx === index ? { ...s, ...patch } : s)),
    }));
  }, []);

  const handleAddScene = useCallback(() => {
    setHumanEditCount((c) => c + 1);
    setProject((prev) => {
      const last = prev.scenes[prev.scenes.length - 1];
      const layouts = [
        'rule_of_thirds_left',
        'cinematic_closeup',
        'rule_of_thirds_right',
        'wide_establishing',
        'center_stage',
      ] as const;
      const transitions = [
        'cross_dissolve',
        'dip_black',
        'hard_cut',
        'light_flash',
      ] as const;
      const idx = prev.scenes.length;
      const nextLayout =
        layouts.find((l) => l !== (last?.layout || 'center_stage')) || layouts[idx % layouts.length];
      const nextSet = KIT_SETS[(KIT_SETS.indexOf(last?.kit?.set as never) + 1 + idx) % KIT_SETS.length];
      const nextPose = KIT_POSES[(KIT_POSES.indexOf(last?.kit?.pose as never) + 3) % KIT_POSES.length];
      const newScene: FilmScene = {
        id: `scene-${Date.now()}`,
        kit: { set: nextSet, pose: nextPose, face: 'calm', fx: ['vignette'], character: last?.kit?.character },
        layout: nextLayout,
        transition: transitions[idx % transitions.length],
        headline: 'Every quiet rep compounds in the dark.',
        highlightWord: 'compounds',
        subtext: 'Keep showing up on Day One.',
        durationSec: last?.durationSec === 6 ? 7 : 6,
        sfxCue: 'whoosh',
        cameraZoom: last?.cameraZoom === 'in' ? 'out' : 'in',
      };
      const nextScenes = [...prev.scenes, newScene];
      setSelectedSceneIndex(nextScenes.length - 1);
      return { ...prev, scenes: nextScenes };
    });
  }, []);

  const handleDeleteScene = useCallback((index: number) => {
    setHumanEditCount((c) => c + 1);
    setProject((prev) => {
      if (prev.scenes.length <= 1) return prev;
      const nextScenes = prev.scenes.filter((_, idx) => idx !== index);
      setSelectedSceneIndex((curr) => Math.min(curr, nextScenes.length - 1));
      return { ...prev, scenes: nextScenes };
    });
  }, []);

  const handleMoveScene = useCallback((index: number, direction: -1 | 1) => {
    setHumanEditCount((c) => c + 1);
    setProject((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.scenes.length) return prev;
      const next = [...prev.scenes];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      setSelectedSceneIndex(target);
      return { ...prev, scenes: next };
    });
  }, []);

  const handleExportVideo = useCallback(async () => {
    if (isExporting) return;

    if (activeTab !== 'studio') {
      setActiveTab('studio');
      await new Promise((r) => setTimeout(r, 120));
    }

    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio) {
      showNotice('Canvas stage is not ready. Switch to Studio tab first.');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      showNotice('Video export requires a modern Chromium/Firefox browser.');
      return;
    }

    setIsPlaying(false);
    audio.stopPlayback();
    setIsExporting(true);
    setExportProgress(0);

    const videoStream = canvas.captureStream(30);
    const audioStream = audio.getExportAudioStream();
    const combinedTracks = [
      ...videoStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : []),
    ];
    const combinedStream = new MediaStream(combinedTracks);

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const total = getTotalDuration(project);
    const ctx = canvas.getContext('2d');

    recorder.onstop = () => {
      audio.stopPlayback();
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      a.download = `${safeName || 'dayone-film'}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
      setExportProgress(0);
      showNotice('Exported WebM video with synthesized audio.');
    };

    recorder.start(250);
    audio.startPlayback(project.droneEnabled, 0, project.musicMood);

    const startWall = performance.now();
    let lastScene = -1;

    const exportTick = (now: number) => {
      const elapsed = (now - startWall) / 1000;
      if (elapsed >= total) {
        if (ctx) renderFilmFrame(ctx, project, total);
        setCurrentTime(0);
        setExportProgress(1);
        recorder.stop();
        return;
      }

      const { index, clipIndex, scene } = getSceneAtTime(project, elapsed);
      const shotToken = index * 10000 + clipIndex;
      if (shotToken !== lastScene) {
        lastScene = shotToken;
        if (scene.audioEvents?.length) scene.audioEvents.forEach((event) => void audio.triggerLibrarySfx(event.soundId, event));
        else { const selectedSfx = selectSceneSfx(scene); if (selectedSfx) void audio.triggerLibrarySfx(selectedSfx.id); else audio.triggerSfx(scene.sfxCue); }
      }

      if (ctx) {
        renderFilmFrame(ctx, project, elapsed);
      }
      setCurrentTime(elapsed);
      setExportProgress(elapsed / total);
      requestAnimationFrame(exportTick);
    };

    requestAnimationFrame(exportTick);
  }, [activeTab, isExporting, project, showNotice]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0B0D] text-[#E8EAED]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportVideo={handleExportVideo}
        isExporting={isExporting}
        exportProgress={exportProgress}
      />

      {/* Mobile Tab Bar */}
      <div className="flex md:hidden items-center gap-1 px-4 py-2 border-b border-neutral-800/80 bg-[#0D0F13] overflow-x-auto">
        {(
          [
            { id: 'studio', label: 'Studio' },
            { id: 'code', label: 'Code Export' },
            { id: 'templates', label: 'Templates' },
            { id: 'workflow', label: 'Workflow' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeTab === t.id ? 'bg-neutral-800 text-white' : 'text-neutral-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-[#171B22] border border-neutral-700 rounded-lg shadow-xl"
        >
          {notice}
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6">
        {activeTab === 'studio' && (
          <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row items-stretch gap-5">
            <CanvasStage
              canvasRef={canvasRef}
              project={project}
              selectedSceneIndex={selectedSceneIndex}
              currentTime={currentTime}
              isPlaying={isPlaying}
              isMuted={isMuted}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
              onSeek={handleSeek}
              onSelectScene={handleSelectScene}
              onToggleMute={handleToggleMute}
              onChangeAspectRatio={(ratio: AspectRatio) => handleUpdateProject({ aspectRatio: ratio })}
              onChangeFps={(fps: CinemaFps) => handleUpdateProject({ fps })}
              onOpenAiDirector={() => setIsAiModalOpen(true)}
              onOpenYouTubeKit={() => setIsYouTubeKitOpen(true)}
            />
            <SceneInspector
              project={project}
              selectedSceneIndex={selectedSceneIndex}
              onSelectScene={handleSelectScene}
              onUpdateProject={handleUpdateProject}
              onUpdateScene={handleUpdateScene}
              onAddScene={handleAddScene}
              onDeleteScene={handleDeleteScene}
              onMoveScene={handleMoveScene}
            />
          </div>
        )}

        {activeTab === 'code' && (
          <CodeWorkbench
            project={project}
            onApplyProjectJson={(updated) => {
              setProject(updated);
              setCurrentTime(0);
              setSelectedSceneIndex(0);
              showNotice('Applied scene JSON to Studio.');
            }}
            onSwitchToStudio={() => setActiveTab('studio')}
          />
        )}

        {activeTab === 'templates' && (
          <TemplatesView
            activeProjectId={project.id}
            onSelectPreset={(preset) => {
              setIsPlaying(false);
              audioRef.current?.stopPlayback();
              setProject(preset);
              setHumanEditCount(0);
              setCurrentTime(0);
              setSelectedSceneIndex(0);
              setActiveTab('studio');
              showNotice(`Loaded "${preset.title}"`);
            }}
          />
        )}

        {activeTab === 'workflow' && <WorkflowGuide />}
      </main>

      <AiDirectorModal
        isOpen={isAiModalOpen}
        defaultAspectRatio={project.aspectRatio}
        onClose={() => setIsAiModalOpen(false)}
        onGenerated={(generated) => {
          setIsPlaying(false);
          audioRef.current?.stopPlayback();
          setProject(generated);
          setHumanEditCount(generated.personalAngle?.trim() ? 1 : 0);
          setCurrentTime(0);
          setSelectedSceneIndex(0);
          setActiveTab('studio');
          showNotice(`Generated "${generated.title}"`);
        }}
      />

      <YouTubeKitModal
        isOpen={isYouTubeKitOpen}
        project={project}
        selectedSceneIndex={selectedSceneIndex}
        humanEditCount={humanEditCount}
        onClose={() => setIsYouTubeKitOpen(false)}
      />

    </div>
  );
}
