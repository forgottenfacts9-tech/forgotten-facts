import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  FlipHorizontal2,
  Footprints,
  Play,
  RotateCcw,
  Search,
  Sliders,
} from 'lucide-react';
import { ANIMATION_CATEGORIES } from '../rig/animationLibrary';
import { IK_CHAINS } from '../rig/defaultRig';
import { applyTwoBoneIK, syncIKTargetsFromPose } from '../rig/kinematics';
import {
  AnimationCategoryId,
  AnimationClip,
  BoneDef,
  BoneId,
  IKChainId,
  PoseState,
  StudioMode,
} from '../rig/types';

interface InspectorPanelProps {
  mode: StudioMode;
  bones: BoneDef[];
  selectedBone: BoneId;
  pose: PoseState;
  pinFeet: boolean;
  blendRadius: number;
  secondaryBounce: boolean;
  presets: AnimationClip[];
  activeClipId: string;
  onUpdatePose: (next: PoseState, commit?: boolean) => void;
  onTogglePinFeet: () => void;
  onChangeBlendRadius: (val: number) => void;
  onToggleSecondaryBounce: () => void;
  onSelectPreset: (clip: AnimationClip) => void;
  onResetDefaultRig: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  mode,
  bones,
  selectedBone,
  pose,
  pinFeet,
  blendRadius,
  secondaryBounce,
  presets,
  activeClipId,
  onUpdatePose,
  onTogglePinFeet,
  onChangeBlendRadius,
  onToggleSecondaryBounce,
  onSelectPreset,
  onResetDefaultRig,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | AnimationCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rigOpen, setRigOpen] = useState(true);

  const boneDef = bones.find((b) => b.id === selectedBone) ?? bones[0];
  const angleDeg = ((pose.angles[selectedBone] ?? 0) * 180) / Math.PI;
  const sx = pose.scaleX[selectedBone] ?? 1;
  const sy = pose.scaleY[selectedBone] ?? 1;

  const setBoneAngleDeg = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    const next: PoseState = {
      ...pose,
      angles: { ...pose.angles, [selectedBone]: rad },
    };
    onUpdatePose(syncIKTargetsFromPose(bones, next), true);
  };

  const setBoneScale = (axis: 'scaleX' | 'scaleY', val: number) => {
    const next: PoseState = {
      ...pose,
      [axis]: { ...pose[axis], [selectedBone]: val },
    };
    onUpdatePose(syncIKTargetsFromPose(bones, next), true);
  };

  const resetBone = () => {
    const next: PoseState = {
      ...pose,
      rootOffset: selectedBone === 'root' ? { x: 0, y: 0 } : pose.rootOffset,
      angles: { ...pose.angles, [selectedBone]: 0 },
      scaleX: { ...pose.scaleX, [selectedBone]: 1 },
      scaleY: { ...pose.scaleY, [selectedBone]: 1 },
    };
    onUpdatePose(syncIKTargetsFromPose(bones, next), true);
  };

  const chainIds: IKChainId[] = ['arm_l', 'arm_r', 'leg_l', 'leg_r'];

  const filteredClips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return presets.filter((c) => {
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.subtitle && c.subtitle.toLowerCase().includes(q))
      );
    });
  }, [presets, searchQuery, selectedCategory]);

  return (
    <aside className="w-80 shrink-0 flex flex-col bg-[#141720] border-l border-[#232836] min-h-0">
      {/* Collapsible Bone + IK + Skinning Controls */}
      <div className="border-b border-[#232836]">
        <button
          type="button"
          onClick={() => setRigOpen((v) => !v)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-200 hover:bg-white/[0.02] transition-colors"
        >
          <span className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <span>Bone & IK Controls</span>
            <span className="text-[11px] font-normal text-slate-400 truncate max-w-[110px]">
              ({boneDef.label})
            </span>
          </span>
          {rigOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>

        {rigOpen && (
          <div className="max-h-72 overflow-y-auto studio-scroll border-t border-[#232836]">
            {/* Section 1: Selected Bone Transform */}
            <div className="p-3.5 border-b border-[#232836] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200 truncate">
                  {boneDef.label}
                </span>
                <button
                  type="button"
                  onClick={resetBone}
                  title="Reset Selected Bone"
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-100 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Rotation</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {angleDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={Math.round(angleDeg)}
                    onChange={(e) => setBoneAngleDeg(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Length</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {sx.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.02}
                      value={sx}
                      onChange={(e) => setBoneScale('scaleX', Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Squash</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {sy.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.02}
                      value={sy}
                      onChange={(e) => setBoneScale('scaleY', Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>
                </div>

                {selectedBone === 'root' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Root X</span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {Math.round(pose.rootOffset.x)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-250}
                        max={250}
                        step={1}
                        value={Math.round(pose.rootOffset.x)}
                        onChange={(e) =>
                          onUpdatePose(
                            {
                              ...pose,
                              rootOffset: {
                                ...pose.rootOffset,
                                x: Number(e.target.value),
                              },
                            },
                            true
                          )
                        }
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Root Y</span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {Math.round(pose.rootOffset.y)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-250}
                        max={350}
                        step={1}
                        value={Math.round(pose.rootOffset.y)}
                        onChange={(e) =>
                          onUpdatePose(
                            {
                              ...pose,
                              rootOffset: {
                                ...pose.rootOffset,
                                y: Number(e.target.value),
                              },
                            },
                            true
                          )
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Inverse Kinematics */}
            <div className="p-3.5 border-b border-[#232836] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">
                  Inverse Kinematics
                </h3>
                <button
                  type="button"
                  onClick={onTogglePinFeet}
                  className={`flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border transition-colors whitespace-nowrap ${
                    pinFeet
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-medium'
                      : 'bg-[#0F1116] border-[#252B3B] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Footprints className="w-3 h-3" />
                  <span>Pin Feet</span>
                </button>
              </div>

              <div className="space-y-1">
                {chainIds.map((cid) => {
                  const chain = IK_CHAINS[cid];
                  const enabled = pose.ikEnabled[cid];
                  const flipped = pose.ikFlip[cid];
                  return (
                    <div
                      key={cid}
                      className="flex items-center justify-between py-0.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePose(
                            {
                              ...pose,
                              ikEnabled: { ...pose.ikEnabled, [cid]: !enabled },
                            },
                            true
                          )
                        }
                        className="flex items-center gap-2 text-left text-slate-300 hover:text-white transition-colors"
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[10px] ${
                            enabled
                              ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                              : 'bg-[#0F1116] border-[#2D3548] text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                        <span>{chain.label.replace(' IK', '')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const flippedPose: PoseState = {
                            ...pose,
                            ikFlip: { ...pose.ikFlip, [cid]: !flipped },
                          };
                          const solved = flippedPose.ikEnabled[cid]
                            ? applyTwoBoneIK(
                                bones,
                                flippedPose,
                                cid,
                                flippedPose.ikTargets[cid]
                              )
                            : flippedPose;
                          onUpdatePose(solved, true);
                        }}
                        title="Flip Elbow/Knee Bend Direction"
                        className={`flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border transition-colors whitespace-nowrap ${
                          flipped
                            ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                            : 'bg-[#0F1116] border-[#252B3B] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <FlipHorizontal2 className="w-3 h-3" />
                        <span>Flip</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Mesh Skinning & Physics */}
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">
                  Skinning & Motion
                </h3>
                {mode === 'edit_rig' && (
                  <button
                    type="button"
                    onClick={onResetDefaultRig}
                    className="text-[11px] text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Restore Rig
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Joint Smoothness</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {blendRadius}px
                  </span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={84}
                  step={2}
                  value={blendRadius}
                  onChange={(e) => onChangeBlendRadius(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <button
                type="button"
                onClick={onToggleSecondaryBounce}
                className="w-full flex items-center justify-between py-0.5 text-xs text-slate-300 hover:text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-slate-400" />
                  <span>Secondary Head Bounce</span>
                </span>
                <span
                  className={`px-2 py-0.5 text-[11px] rounded border ${
                    secondaryBounce
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#0F1116] border-[#252B3B] text-slate-500'
                  }`}
                >
                  {secondaryBounce ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 4: Full Categorized Animation Library (11 Categories, 128 Clips) */}
      <div className="flex-1 flex flex-col min-h-0 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">
            Animation Library
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {filteredClips.length} / {presets.length}
          </span>
        </div>

        {/* Search + Category Filter */}
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search animations (EN / বাংলা)..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#0F1116] border border-[#252B3B] rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) =>
              setSelectedCategory(e.target.value as 'all' | AnimationCategoryId)
            }
            className="w-full px-2.5 py-1.5 text-xs bg-[#0F1116] border border-[#252B3B] rounded-md text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Categories ({presets.length})</option>
            {ANIMATION_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label} — {cat.bnLabel} ({cat.count})
              </option>
            ))}
          </select>
        </div>

        {/* Scrollable Animation List */}
        <div className="flex-1 overflow-y-auto studio-scroll space-y-1.5 pr-1">
          {filteredClips.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching animations
            </div>
          ) : (
            filteredClips.map((clip) => {
              const active = activeClipId === clip.id;
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => onSelectPreset(clip)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-blue-600/20 border-blue-500/60 text-blue-100'
                      : 'bg-[#191D28] border-[#262C3B] text-slate-200 hover:border-slate-500 hover:bg-[#1E2331]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{clip.name}</div>
                    {clip.subtitle && (
                      <div className="text-[11px] text-slate-400 truncate">
                        {clip.subtitle}
                      </div>
                    )}
                  </div>
                  <Play
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-blue-400' : 'text-slate-500'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
