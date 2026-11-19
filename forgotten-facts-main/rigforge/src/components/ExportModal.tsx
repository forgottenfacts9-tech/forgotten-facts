import React, { useState } from 'react';
import { Download, Film, FileJson, Grid, Image, X } from 'lucide-react';
import { solveFK } from '../rig/kinematics';
import { evaluateAnimationClip } from '../rig/presets';
import {
  AnimationClip,
  BoneDef,
  CharacterAssets,
  LayerId,
  LayerMesh,
  PoseState,
} from '../rig/types';
import { RigWebGLRenderer } from '../rig/webglRenderer';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  assets: CharacterAssets | null;
  meshes: Record<LayerId, LayerMesh> | null;
  bones: BoneDef[];
  pose: PoseState;
  clip: AnimationClip;
  onImportJson: (data: { bones?: BoneDef[]; clip?: AnimationClip; pose?: PoseState }) => void;
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  assets,
  meshes,
  bones,
  pose,
  clip,
  onImportJson,
}) => {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const renderPoseToCanvas = (
    targetPose: PoseState,
    w: number,
    h: number
  ): HTMLCanvasElement | null => {
    if (!assets || !meshes) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const renderer = new RigWebGLRenderer(canvas);
    renderer.uploadAssets(assets);
    renderer.uploadMeshes(meshes);
    const scale = Math.min(w / assets.width, h / assets.height);
    const worldBones = solveFK(bones, targetPose);
    renderer.clear(w, h);
    renderer.renderPass(
      meshes,
      worldBones,
      targetPose.layerZ,
      w,
      h,
      (w - assets.width * scale) * 0.5,
      (h - assets.height * scale) * 0.5,
      scale,
      [1, 1, 1],
      1,
      targetPose,
      assets.variant
    );
    renderer.dispose();
    return canvas;
  };

  const handleExportPosePNG = () => {
    if (!assets) return;
    const out = renderPoseToCanvas(pose, assets.width, assets.height);
    if (!out) return;
    const url = out.toDataURL('image/png');
    triggerDownload(url, 'rigforge-pose.png');
    setStatus('Exported transparent PNG pose.');
  };

  const handleExportSpriteSheet = () => {
    if (!assets || !meshes) return;
    setBusy(true);
    setStatus('Rendering sprite sheet…');

    setTimeout(() => {
      const frameCount = 12;
      const cellW = 512;
      const cellH = 768;
      const cols = 6;
      const rows = Math.ceil(frameCount / cols);

      const sheet = document.createElement('canvas');
      sheet.width = cols * cellW;
      sheet.height = rows * cellH;
      const ctx = sheet.getContext('2d')!;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = cellW;
      tempCanvas.height = cellH;
      const renderer = new RigWebGLRenderer(tempCanvas);
      renderer.uploadAssets(assets);
      renderer.uploadMeshes(meshes);
      const scale = Math.min(cellW / assets.width, cellH / assets.height);

      for (let i = 0; i < frameCount; i++) {
        const frame = (i / frameCount) * clip.totalFrames;
        const p = evaluateAnimationClip(clip, frame, bones);
        const worldBones = solveFK(bones, p);
        renderer.clear(cellW, cellH);
        renderer.renderPass(
          meshes,
          worldBones,
          p.layerZ,
          cellW,
          cellH,
          (cellW - assets.width * scale) * 0.5,
          (cellH - assets.height * scale) * 0.5,
          scale,
          [1, 1, 1],
          1,
          p,
          assets.variant
        );
        const c = i % cols;
        const r = Math.floor(i / cols);
        ctx.drawImage(tempCanvas, c * cellW, r * cellH);
      }

      renderer.dispose();
      const url = sheet.toDataURL('image/png');
      triggerDownload(url, `rigforge-${clip.id}-spritesheet.png`);
      setBusy(false);
      setStatus(`Exported ${frameCount}-frame sprite sheet (${sheet.width}×${sheet.height}).`);
    }, 30);
  };

  const handleExportWebM = async () => {
    if (!assets || !meshes) return;
    if (typeof MediaRecorder === 'undefined') {
      setStatus('WebM recording is not supported in this browser.');
      return;
    }

    setBusy(true);
    setStatus('Recording WebM animation loop…');

    const w = 720;
    const h = 1080;
    const recordCanvas = document.createElement('canvas');
    recordCanvas.width = w;
    recordCanvas.height = h;
    const ctx = recordCanvas.getContext('2d')!;

    const glCanvas = document.createElement('canvas');
    glCanvas.width = w;
    glCanvas.height = h;
    const renderer = new RigWebGLRenderer(glCanvas);
    renderer.uploadAssets(assets);
    renderer.uploadMeshes(meshes);
    const scale = Math.min(w / assets.width, h / assets.height) * 0.92;

    const stream = recordCanvas.captureStream(clip.fps);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      renderer.dispose();
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `rigforge-${clip.id}.webm`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setBusy(false);
      setStatus('Exported WebM video.');
    };

    recorder.start();
    const durationMs = (clip.totalFrames / clip.fps) * 1000;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const frame = progress * clip.totalFrames;
      const p = evaluateAnimationClip(clip, frame, bones);
      const worldBones = solveFK(bones, p);

      renderer.clear(w, h);
      renderer.renderPass(
        meshes,
        worldBones,
        p.layerZ,
        w,
        h,
        (w - assets.width * scale) * 0.5,
        (h - assets.height * scale) * 0.5,
        scale,
        [1, 1, 1],
        1,
        p,
        assets.variant
      );

      ctx.fillStyle = '#262B36';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(glCanvas, 0, 0);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => recorder.stop(), 80);
      }
    };

    requestAnimationFrame(step);
  };

  const handleExportJSON = () => {
    const payload = JSON.stringify({ bones, pose, clip }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `rigforge-${clip.id}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    setStatus('Exported skeleton & keyframe JSON.');
  };

  const handleImportJSON = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportJson(parsed);
        setStatus('Loaded rig & animation JSON.');
      } catch {
        setStatus('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export Rig & Animation"
    >
      <div className="w-full max-w-md bg-[#161A24] border border-[#293042] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232836] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            Export Rig & Animation
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportPosePNG}
            className="w-full flex items-center justify-between px-4 py-3 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <Image className="w-4 h-4 text-blue-400" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Transparent Pose PNG
                </div>
                <div className="text-[11px] text-slate-400">
                  Full-resolution RGBA render of current pose
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleExportSpriteSheet}
            className="w-full flex items-center justify-between px-4 py-3 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <Grid className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Sprite Sheet PNG (12 Frames)
                </div>
                <div className="text-[11px] text-slate-400">
                  6×2 transparent grid ready for 2D game engines
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleExportWebM}
            className="w-full flex items-center justify-between px-4 py-3 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <Film className="w-4 h-4 text-amber-400" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Animation Video (.webm)
                </div>
                <div className="text-[11px] text-slate-400">
                  Smooth {clip.fps} fps loop of "{clip.name}"
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400" />
          </button>

          <div className="pt-2 border-t border-[#232836] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportJSON}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#12151D] hover:bg-[#1B202C] border border-[#293042] rounded-lg text-xs font-medium text-slate-200 transition-colors"
            >
              <FileJson className="w-3.5 h-3.5 text-slate-400" />
              <span>Save Rig JSON</span>
            </button>

            <label className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#12151D] hover:bg-[#1B202C] border border-[#293042] rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer">
              <FileJson className="w-3.5 h-3.5 text-slate-400" />
              <span>Load Rig JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportJSON(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {status && (
            <p className="text-xs text-blue-300 pt-1 text-center">{status}</p>
          )}
        </div>
      </div>
    </div>
  );
};
