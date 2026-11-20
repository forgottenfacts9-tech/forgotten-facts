import React, { useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Download,
  Film,
  FileJson,
  FolderArchive,
  Grid,
  Image,
  Images,
  Layers,
  PackageCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ARTWORK_PART_ORDER, buildAll18ArtworkParts } from '../rig/artworkParts';
import { solveFK } from '../rig/kinematics';
import {
  buildMasterRigProjectData,
  buildViewRigProjectData,
  MasterRigProjectData,
  ViewRigProjectData,
} from '../rig/masterProject';
import { buildMeshWeightsExportData } from '../rig/meshExport';
import { evaluateAnimationClip } from '../rig/presets';
import { QCReport, runRigQualityControl } from '../rig/qualityControl';
import { buildCompleteRigPackage } from '../rig/rigPackageExporter';
import { AnimationScript, createDefaultAnimationScript } from '../rig/scriptController';
import {
  AnimationClip,
  BoneDef,
  CharacterAssets,
  CharacterVariant,
  LayerId,
  LayerMesh,
  PoseState,
} from '../rig/types';
import { RigWebGLRenderer } from '../rig/webglRenderer';

export interface ImportedRigPayload {
  variant?: CharacterVariant;
  bones?: BoneDef[];
  clip?: AnimationClip;
  pose?: PoseState;
  presets?: AnimationClip[];
}

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  variant: CharacterVariant;
  assets: CharacterAssets | null;
  meshes: Record<LayerId, LayerMesh> | null;
  bones: BoneDef[];
  blendRadius: number;
  pose: PoseState;
  clip: AnimationClip;
  presets: AnimationClip[];
  onImportJson: (data: ImportedRigPayload) => void;
}

function downloadBlobSafely(blob: Blob, filename: string) {
  if (!blob || blob.size <= 0) {
    throw new Error(`Export aborted: ${filename} generated 0 bytes.`);
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Keep URL alive long enough for large multi-MB ZIP/MP4/JSON downloads
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.size === 0) {
        reject(new Error('Canvas produced empty 0-byte PNG blob.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

function countCanvasOpaquePixels(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let count = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 8) count++;
  }
  return count;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  variant,
  assets,
  meshes,
  bones,
  blendRadius,
  pose,
  clip,
  presets,
  onImportJson,
}) => {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [qcReport, setQcReport] = useState<QCReport | null>(null);
  const [videoBgHex, setVideoBgHex] = useState<string>('#1E2430');

  if (!open) return null;

  const isViewSynced = assets !== null && meshes !== null && (variant === 'custom' || assets.variant === variant);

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

  const renderClipAllFramesRgba = (
    w: number,
    h: number
  ): { totalFrames: number; dataUrls: string[] } => {
    if (!assets || !meshes) {
      return { totalFrames: 0, dataUrls: [] };
    }
    const totalFrames = Math.max(2, Math.round(clip.totalFrames));
    const glCanvas = document.createElement('canvas');
    glCanvas.width = w;
    glCanvas.height = h;
    const renderer = new RigWebGLRenderer(glCanvas);
    renderer.uploadAssets(assets);
    renderer.uploadMeshes(meshes);
    const scale = Math.min(w / assets.width, h / assets.height) * 0.92;
    const dataUrls: string[] = [];

    for (let i = 0; i < totalFrames; i++) {
      const p = evaluateAnimationClip(clip, i, bones);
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
      dataUrls.push(glCanvas.toDataURL('image/png'));
    }

    renderer.dispose();
    return { totalFrames, dataUrls };
  };

  const handleExportPosePNG = async () => {
    if (!isViewSynced || !assets) return;
    setBusy(true);
    try {
      const out = renderPoseToCanvas(pose, assets.width, assets.height);
      if (!out) return;
      const blob = await canvasToPngBlob(out);
      downloadBlobSafely(blob, `rigforge-${variant}-pose.png`);
      setStatus(`Exported transparent PNG pose (${Math.round(blob.size / 1024)} KB).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Failed to export pose PNG.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportSpriteSheet = () => {
    if (!isViewSynced || !assets || !meshes) return;
    setBusy(true);
    setStatus('Rendering sprite sheet…');

    setTimeout(async () => {
      try {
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
        const blob = await canvasToPngBlob(sheet);
        downloadBlobSafely(blob, `rigforge-${variant}-${clip.id}-spritesheet.png`);
        setStatus(`Exported ${frameCount}-frame sprite sheet (${sheet.width}×${sheet.height}).`);
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'Failed to export sprite sheet.');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  // Full PNG Sequence Export: NO 24-frame limit, all frames transparent RGBA PNG bundled in 1 ZIP
  const handleExportFullPNGSequenceZip = () => {
    if (!isViewSynced || !assets || !meshes) return;
    setBusy(true);
    const totalFrames = Math.max(2, Math.round(clip.totalFrames));
    setStatus(`Rendering all ${totalFrames} transparent RGBA frames into ZIP…`);

    setTimeout(async () => {
      try {
        const w = 720;
        const h = 1080;
        const { dataUrls } = renderClipAllFramesRgba(w, h);
        const zip = new JSZip();

        for (let i = 0; i < dataUrls.length; i++) {
          const b64 = dataUrls[i].split(',')[1];
          const pad = String(i).padStart(5, '0');
          zip.file(`frame_${pad}.png`, b64, { base64: true });
        }

        const zipBlob = await zip.generateAsync({
          type: 'blob',
          compression: 'DEFLATE',
        });
        downloadBlobSafely(
          zipBlob,
          `rigforge-${variant}-${clip.id}-png-sequence.zip`
        );
        setStatus(
          `Exported ALL ${dataUrls.length} transparent RGBA PNG frames in ZIP (${(
            zipBlob.size /
            (1024 * 1024)
          ).toFixed(2)} MB).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'PNG sequence ZIP export failed.');
      } finally {
        setBusy(false);
      }
    }, 25);
  };

  // Real FFmpeg Video Export via Linux Express Backend (replaces browser MediaRecorder)
  const handleExportFfmpegVideo = (format: 'mp4' | 'webm_alpha' | 'webm_bg') => {
    if (!isViewSynced || !assets || !meshes) return;
    setBusy(true);
    const label =
      format === 'mp4'
        ? 'MP4 (With Background)'
        : format === 'webm_alpha'
        ? 'WebM (Transparent Alpha)'
        : 'WebM (With Background)';
    setStatus(`Rendering all ${Math.round(clip.totalFrames)} frames for FFmpeg ${label}…`);

    setTimeout(async () => {
      try {
        const w = 720;
        const h = 1080;
        const { totalFrames, dataUrls } = renderClipAllFramesRgba(w, h);

        setStatus(`Encoding ${totalFrames} frames via FFmpeg (${label})…`);
        const resp = await fetch('/api/export/ffmpeg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            frames: dataUrls,
            fps: clip.fps,
            width: w,
            height: h,
            format,
            backgroundColor: videoBgHex,
            filenameBase: `rigforge-${variant}-${clip.id}`,
          }),
        });

        if (!resp.ok) {
          const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error ?? `FFmpeg HTTP ${resp.status}`);
        }

        const blob = await resp.blob();
        const ext = format === 'mp4' ? 'mp4' : 'webm';
        const suffix = format === 'webm_alpha' ? '-transparent' : '';
        downloadBlobSafely(blob, `rigforge-${variant}-${clip.id}${suffix}.${ext}`);
        setStatus(
          `FFmpeg Export complete: ${label} (${totalFrames} frames, ${(
            blob.size / 1024
          ).toFixed(1)} KB).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'FFmpeg export failed.');
      } finally {
        setBusy(false);
      }
    }, 25);
  };

  const handleExportMasterProjectJSON = () => {
    setBusy(true);
    setStatus('Packaging Master Rig Project Data (4 views × 128 animations)…');
    setTimeout(() => {
      try {
        const masterData = buildMasterRigProjectData(
          variant,
          bones,
          pose,
          clip,
          presets
        );
        const payload = JSON.stringify(masterData, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        downloadBlobSafely(blob, 'rigforge-master-project.json');
        setStatus(
          `Exported Master Rig Project Data (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'Master JSON export failed.');
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const handleExportViewProjectJSON = () => {
    try {
      const w = assets?.width ?? 1024;
      const h = assets?.height ?? 1536;
      const viewData = buildViewRigProjectData(
        variant,
        w,
        h,
        bones,
        pose,
        clip,
        presets
      );
      const payload = JSON.stringify(viewData, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      downloadBlobSafely(blob, `rigforge-${variant}-project.json`);
      setStatus(
        `Exported ${viewData.label} Project Data (${presets.length} animations).`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'View project export failed.');
    }
  };

  const handleExportJSON = () => {
    try {
      const payload = JSON.stringify({ bones, pose, clip }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      downloadBlobSafely(blob, `rigforge-${clip.id}.json`);
      setStatus('Exported current pose & keyframe JSON.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'JSON export failed.');
    }
  };

  // Single validated ZIP for all 6 Deformation Layers (eliminates browser multi-download 0-byte drops!)
  const handleExportLayerTexturesZip = () => {
    if (!isViewSynced || !assets) return;
    setBusy(true);
    setStatus(`Validating & packing 6 deformation layers (${variant}) into ZIP…`);

    setTimeout(async () => {
      try {
        const layerIds: LayerId[] = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'];
        const zip = new JSZip();

        for (const id of layerIds) {
          const canvas = assets.layerCanvases[id];
          const opaque = countCanvasOpaquePixels(canvas);
          if (opaque < 300) {
            throw new Error(`Deformation layer "${id}.png" is empty (${opaque} opaque px).`);
          }
          const blob = await canvasToPngBlob(canvas);
          zip.file(`${id}.png`, blob);
        }

        const outZip = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
        downloadBlobSafely(outZip, `rigforge-${variant}-6-layers.zip`);
        setStatus(
          `Exported verified 6-Layer ZIP for ${variant} (${(outZip.size / 1024).toFixed(1)} KB).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : '6-Layer ZIP export failed.');
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const handleExportMeshWeights = () => {
    if (!isViewSynced || !assets || !meshes) return;
    try {
      const data = buildMeshWeightsExportData(
        variant,
        assets.width,
        assets.height,
        blendRadius,
        bones,
        meshes
      );
      const payload = JSON.stringify(data);
      const blob = new Blob([payload], { type: 'application/json' });
      downloadBlobSafely(blob, `rigforge-${variant}-mesh-weights.json`);
      setStatus(
        `Exported mesh-weights.json for ${variant} (${(blob.size / 1024).toFixed(1)} KB).`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Mesh JSON export failed.');
    }
  };

  // Single validated ZIP for all 18 PNG Artwork Parts (01_head.png .. 18_hair.png)
  const handleExport18ArtworkPartsZip = () => {
    if (!isViewSynced || !assets) return;
    setBusy(true);
    setStatus(`Generating & verifying 18 transparent PNG parts (${variant})…`);

    setTimeout(async () => {
      try {
        const parts = buildAll18ArtworkParts(assets, bones);
        if (parts.manifest.head.opaquePixels < 500) {
          throw new Error('01_head.png failed pixel check (empty head layer).');
        }
        const zip = new JSZip();
        for (let i = 0; i < ARTWORK_PART_ORDER.length; i++) {
          const partId = ARTWORK_PART_ORDER[i];
          const num = String(i + 1).padStart(2, '0');
          const blob = await canvasToPngBlob(parts.canvases[partId]);
          zip.file(`${num}_${partId}.png`, blob);
        }
        zip.file('parts-manifest.json', JSON.stringify(parts.manifest, null, 2));

        const outZip = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
        downloadBlobSafely(outZip, `rigforge-${variant}-18-parts.zip`);
        setStatus(
          `Exported verified 18-Part ZIP for ${variant} (${(outZip.size / 1024).toFixed(1)} KB).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : '18-Part ZIP export failed.');
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const handleRunQC = () => {
    if (!isViewSynced || !assets || !meshes) return;
    const report = runRigQualityControl(variant, assets, meshes, bones, presets);
    setQcReport(report);
    setStatus(
      `QC Complete (${variant}): ${report.passedCount}/${report.checks.length} checks passed.`
    );
  };

  const handleExportCompletePackage = () => {
    if (!isViewSynced || !assets || !meshes) return;
    setBusy(true);
    setStatus(`Building Complete 8-section Rig Package + QC (${variant})…`);
    setTimeout(() => {
      try {
        const parts = buildAll18ArtworkParts(assets, bones);
        const report = runRigQualityControl(variant, assets, meshes, bones, presets);
        setQcReport(report);
        const pkg = buildCompleteRigPackage(
          variant,
          assets,
          meshes,
          bones,
          blendRadius,
          presets,
          parts.manifest,
          report
        );
        const payload = JSON.stringify(pkg);
        const blob = new Blob([payload], { type: 'application/json' });
        downloadBlobSafely(blob, `rigforge-${variant}-complete-package.json`);
        setStatus(
          `Exported Complete Rig Package (${(blob.size / (1024 * 1024)).toFixed(2)} MB, ${
            report.passedCount
          }/${report.checks.length} QC passed).`
        );
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'Complete package export failed.');
      } finally {
        setBusy(false);
      }
    }, 25);
  };

  const handleExportVerifiedViewBundle = async () => {
    if (variant === 'custom') {
      handleExportCompletePackage();
      return;
    }
    setBusy(true);
    setStatus(`Fetching verified ${variant} complete bundle (18 parts + 6 layers + JSONs)…`);
    try {
      const resp = await fetch(`/api/export/bundle/${variant}`);
      if (!resp.ok) {
        const err = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? `HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      downloadBlobSafely(blob, `rigforge-${variant}-verified-bundle.zip`);
      setStatus(
        `Downloaded verified ${variant.toUpperCase()} bundle (${(
          blob.size /
          (1024 * 1024)
        ).toFixed(2)} MB).`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Bundle download failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDefaultScript = () => {
    try {
      const safeVar = variant === 'custom' ? 'apose' : variant;
      const script = createDefaultAnimationScript(safeVar);
      const blob = new Blob([JSON.stringify(script, null, 2)], {
        type: 'application/json',
      });
      downloadBlobSafely(blob, `script-${safeVar}.json`);
      setStatus(`Downloaded script-${safeVar}.json template.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Script export failed.');
    }
  };

  const handleRunHeadlessScript = async (
    scriptObj: Partial<AnimationScript>,
    deliver: 'mp4' | 'webm_alpha' | 'png_sequence'
  ) => {
    setBusy(true);
    setStatus(`Running Headless Renderer + FFmpeg on Linux server (${deliver})…`);
    try {
      const resp = await fetch('/api/export/script-render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: scriptObj, deliver }),
      });
      if (!resp.ok) {
        const err = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? `Server HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const v = scriptObj.character?.variant ?? 'apose';
      const ext =
        deliver === 'png_sequence'
          ? 'zip'
          : deliver === 'webm_alpha'
          ? 'webm'
          : 'mp4';
      downloadBlobSafely(blob, `rigforge-${v}-script-${deliver}.${ext}`);
      setStatus(
        `Headless script.json render complete (${(blob.size / 1024).toFixed(1)} KB).`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Headless script render failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportJSON = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as
          | MasterRigProjectData
          | ViewRigProjectData
          | AnimationScript
          | ImportedRigPayload;

        if (
          parsed &&
          typeof parsed === 'object' &&
          'format' in parsed &&
          parsed.format === 'rigforge-script'
        ) {
          void handleRunHeadlessScript(parsed as AnimationScript, 'mp4');
          return;
        }

        if (
          parsed &&
          typeof parsed === 'object' &&
          'format' in parsed &&
          parsed.format === 'rigforge-master-project'
        ) {
          const master = parsed as MasterRigProjectData;
          onImportJson({
            variant: master.currentSession?.variant ?? master.activeVariant,
            bones: master.currentSession?.bones,
            pose: master.currentSession?.pose,
            clip: master.currentSession?.activeClip,
            presets: master.currentSession?.presets,
          });
          setStatus('Loaded Master Rig Project Data.');
          return;
        }

        if (
          parsed &&
          typeof parsed === 'object' &&
          'format' in parsed &&
          parsed.format === 'rigforge-view-project'
        ) {
          const viewProj = parsed as ViewRigProjectData;
          onImportJson({
            variant: viewProj.variant,
            bones: viewProj.bones,
            pose: viewProj.pose,
            clip: viewProj.activeClip,
            presets: viewProj.animations,
          });
          setStatus(`Loaded ${viewProj.label} Project Data.`);
          return;
        }

        onImportJson(parsed as ImportedRigPayload);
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
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-[#161A24] border border-[#293042] rounded-xl">
        <div className="px-5 py-4 border-b border-[#232836] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Export Rig, Headless Render & FFmpeg Video
            </h2>
            <p className="text-[11px] text-slate-400">
              Active view: <span className="text-blue-300 font-medium uppercase">{variant}</span>
              {!isViewSynced ? ' (loading textures & mesh…)' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || !isViewSynced}
              onClick={handleExportPosePNG}
              className="flex items-center justify-between px-3 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <Image className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-100">Pose PNG</div>
                  <div className="text-[10px] text-slate-400">RGBA snapshot</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              disabled={busy || !isViewSynced}
              onClick={handleExportSpriteSheet}
              className="flex items-center justify-between px-3 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <Grid className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-100">Sprite Sheet</div>
                  <div className="text-[10px] text-slate-400">6×2 RGBA grid</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          </div>

          <button
            type="button"
            disabled={busy || !isViewSynced}
            onClick={handleExportFullPNGSequenceZip}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-sky-500/35 rounded-lg text-left transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <Images className="w-4 h-4 text-sky-400" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Full PNG Sequence ZIP ({Math.max(2, Math.round(clip.totalFrames))} Frames)
                </div>
                <div className="text-[11px] text-slate-400">
                  No 24-frame cap — exports every transparent RGBA frame in 1 ZIP
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-sky-300" />
          </button>

          <div className="pt-2 border-t border-[#232836] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                FFmpeg Video Export (Linux Server)
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span>BG</span>
                <input
                  type="color"
                  value={videoBgHex}
                  onChange={(e) => setVideoBgHex(e.target.value)}
                  className="w-5 h-5 rounded bg-transparent border border-[#333B4F] cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={() => handleExportFfmpegVideo('mp4')}
                className="flex flex-col items-start gap-0.5 px-3 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-amber-500/35 rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Film className="w-3.5 h-3.5 text-amber-400" />
                  <span>MP4 Video</span>
                </div>
                <span className="text-[10px] text-slate-400">H.264 + BG</span>
              </button>

              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={() => handleExportFfmpegVideo('webm_alpha')}
                className="flex flex-col items-start gap-0.5 px-3 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-cyan-500/35 rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Film className="w-3.5 h-3.5 text-cyan-400" />
                  <span>WebM Alpha</span>
                </div>
                <span className="text-[10px] text-slate-400">Transparent VP9</span>
              </button>

              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={() => handleExportFfmpegVideo('webm_bg')}
                className="flex flex-col items-start gap-0.5 px-3 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Film className="w-3.5 h-3.5 text-purple-400" />
                  <span>WebM + BG</span>
                </div>
                <span className="text-[10px] text-slate-400">VP9 yuv420p</span>
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#232836] space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Layer Textures, Mesh & Verified Rig Package
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={handleExportLayerTexturesZip}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-xs font-medium text-slate-100 transition-colors disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>6 Layers ZIP</span>
              </button>

              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={handleExport18ArtworkPartsZip}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-xs font-medium text-slate-100 transition-colors disabled:opacity-50"
              >
                <Images className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>18 Parts ZIP</span>
              </button>

              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={handleExportMeshWeights}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-xs font-medium text-slate-100 transition-colors disabled:opacity-50"
              >
                <FileJson className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>Mesh JSON</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={handleExportCompletePackage}
                className="flex items-center justify-between px-3 py-2.5 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-500/40 rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">Complete JSON</div>
                    <div className="text-[10px] text-slate-400">All 8 sections</div>
                  </div>
                </div>
                <Download className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleExportVerifiedViewBundle}
                className="flex items-center justify-between px-3 py-2.5 bg-blue-950/50 hover:bg-blue-900/50 border border-blue-500/40 rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <FolderArchive className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Full {variant.toUpperCase()} ZIP
                    </div>
                    <div className="text-[10px] text-slate-400">0-byte safe bundle</div>
                  </div>
                </div>
                <Download className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#232836] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                JSON Animation Controller (script.json)
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={handleDownloadDefaultScript}
                className="text-[11px] text-blue-300 hover:text-blue-200 underline"
              >
                Download script.json
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleRunHeadlessScript(
                    createDefaultAnimationScript(variant === 'custom' ? 'apose' : variant),
                    'mp4'
                  )
                }
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-[11px] font-medium text-slate-100 disabled:opacity-50"
              >
                <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
                <span>Script MP4</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleRunHeadlessScript(
                    createDefaultAnimationScript(variant === 'custom' ? 'apose' : variant),
                    'webm_alpha'
                  )
                }
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-[11px] font-medium text-slate-100 disabled:opacity-50"
              >
                <Clapperboard className="w-3.5 h-3.5 text-cyan-400" />
                <span>Script Alpha</span>
              </button>

              <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-[11px] font-medium text-slate-100 cursor-pointer">
                <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                <span>Run script.json</span>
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
          </div>

          <div className="pt-2 border-t border-[#232836] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quality Control (QC)
              </span>
              <button
                type="button"
                disabled={busy || !isViewSynced}
                onClick={handleRunQC}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded text-[11px] font-medium text-emerald-300 transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Run Auto QC</span>
              </button>
            </div>

            {qcReport && (
              <div className="bg-[#12151D] border border-[#252B3B] rounded-lg p-2.5 space-y-1.5 max-h-40 overflow-y-auto">
                {qcReport.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="flex items-start justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-start gap-1.5 min-w-0">
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-slate-200 truncate">{chk.title}</div>
                        <div className="text-[10px] text-slate-400">{chk.summary}</div>
                      </div>
                    </div>
                    <span
                      className={`uppercase text-[10px] font-semibold shrink-0 ${
                        chk.status === 'pass' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {chk.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#232836] space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Master & Project JSON
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportMasterProjectJSON}
                className="flex items-center justify-between px-3 py-2 bg-[#1B2336] hover:bg-[#232D45] border border-blue-500/35 rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <FolderArchive className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">Master JSON</div>
                    <div className="text-[10px] text-slate-400">4 views × 128</div>
                  </div>
                </div>
                <Download className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleExportViewProjectJSON}
                className="flex items-center justify-between px-3 py-2 bg-[#1D2230] hover:bg-[#242B3D] border border-[#2B3347] rounded-lg text-left transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">View JSON</div>
                    <div className="text-[10px] text-slate-400">{variant} + {presets.length}</div>
                  </div>
                </div>
                <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportJSON}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#12151D] hover:bg-[#1B202C] border border-[#293042] rounded-lg text-xs font-medium text-slate-200 transition-colors"
              >
                <FileJson className="w-3.5 h-3.5 text-slate-400" />
                <span>Current Clip JSON</span>
              </button>

              <label className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#12151D] hover:bg-[#1B202C] border border-[#293042] rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer">
                <FileJson className="w-3.5 h-3.5 text-slate-400" />
                <span>Load Project JSON</span>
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
          </div>

          {status && <p className="text-xs text-blue-300 pt-1 text-center">{status}</p>}
        </div>
      </div>
    </div>
  );
};
