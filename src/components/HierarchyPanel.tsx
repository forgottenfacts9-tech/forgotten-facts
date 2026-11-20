import React from 'react';
import { Bone, Layers, User } from 'lucide-react';
import { BoneDef, BoneId, CharacterVariant, LayerZConfig } from '../rig/types';

interface HierarchyPanelProps {
  bones: BoneDef[];
  selectedBone: BoneId;
  onSelectBone: (id: BoneId) => void;
  layerZ: LayerZConfig;
  onChangeLayerZ: (next: LayerZConfig) => void;
  variant: CharacterVariant;
  onSelectVariant: (variant: Exclude<CharacterVariant, 'custom'>) => void;
}

const BONE_DEPTH_MAP: Record<BoneId, number> = {
  root: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  upper_arm_l: 3,
  forearm_l: 4,
  hand_l: 5,
  upper_arm_r: 3,
  forearm_r: 4,
  hand_r: 5,
  thigh_l: 1,
  shin_l: 2,
  foot_l: 3,
  thigh_r: 1,
  shin_r: 2,
  foot_r: 3,
};

const VIEW_OPTIONS: Array<{
  id: Exclude<CharacterVariant, 'custom'>;
  label: string;
}> = [
  { id: 'tpose', label: 'Front T-Pose' },
  { id: 'apose', label: 'Front A-Pose' },
  { id: 'side', label: 'Side View' },
  { id: 'back', label: 'Back View' },
];

export const HierarchyPanel: React.FC<HierarchyPanelProps> = ({
  bones,
  selectedBone,
  onSelectBone,
  layerZ,
  onChangeLayerZ,
  variant,
  onSelectVariant,
}) => {
  return (
    <aside className="w-60 shrink-0 flex flex-col bg-[#141720] border-r border-[#232836] select-none">
      {/* Character View Switcher */}
      <div className="p-3 border-b border-[#232836] space-y-2">
        <div className="flex items-center gap-2">
          <User className="w-3.5 h-3.5 text-slate-400" />
          <h2 className="text-xs font-semibold text-slate-200 tracking-wide">
            Character View
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#0F1116] border border-[#252B3B] rounded-md">
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectVariant(opt.id)}
              className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
                variant === opt.id
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-2.5 border-b border-[#232836] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bone className="w-3.5 h-3.5 text-slate-400" />
          <h2 className="text-xs font-semibold text-slate-200 tracking-wide">
            Skeleton Hierarchy
          </h2>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500">
          {bones.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll py-2 px-2 space-y-0.5">
        {bones.map((bone) => {
          const depth = BONE_DEPTH_MAP[bone.id] ?? 0;
          const isSelected = selectedBone === bone.id;
          return (
            <button
              key={bone.id}
              type="button"
              onClick={() => onSelectBone(bone.id)}
              style={{ paddingLeft: `${10 + depth * 12}px` }}
              className={`w-full flex items-center gap-2 pr-2.5 py-1.5 rounded-md text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isSelected
                  ? 'bg-blue-600/20 text-blue-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: bone.color }}
              />
              <span className="truncate">{bone.label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-3 border-t border-[#232836] space-y-2.5">
        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-slate-400" />
          <h3 className="text-xs font-semibold text-slate-200">Arm Depth Order</h3>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              {variant === 'side' ? 'Far Arm' : 'Left Arm'}
            </span>
            <div className="flex items-center p-0.5 bg-[#0F1116] border border-[#252B3B] rounded-md">
              <button
                type="button"
                onClick={() => onChangeLayerZ({ ...layerZ, armLInFront: true })}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
                  layerZ.armLInFront
                    ? 'bg-[#262D3F] text-slate-100 font-medium'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => onChangeLayerZ({ ...layerZ, armLInFront: false })}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
                  !layerZ.armLInFront
                    ? 'bg-[#262D3F] text-slate-100 font-medium'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Back
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              {variant === 'side' ? 'Near Arm' : 'Right Arm'}
            </span>
            <div className="flex items-center p-0.5 bg-[#0F1116] border border-[#252B3B] rounded-md">
              <button
                type="button"
                onClick={() => onChangeLayerZ({ ...layerZ, armRInFront: true })}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
                  layerZ.armRInFront
                    ? 'bg-[#262D3F] text-slate-100 font-medium'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => onChangeLayerZ({ ...layerZ, armRInFront: false })}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap ${
                  !layerZ.armRInFront
                    ? 'bg-[#262D3F] text-slate-100 font-medium'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
