import { BONE_ORDER } from './defaultRig';
import {
  BoneDef,
  BoneId,
  CharacterVariant,
  LayerId,
  LayerMesh,
} from './types';

export interface ExportedLayerMeshData {
  id: LayerId;
  label: string;
  textureFile: string;
  vertexCount: number;
  triangleCount: number;
  vertices: Array<{
    index: number;
    x: number;
    y: number;
    u: number;
    v: number;
    mask: number;
  }>;
  indices: number[];
  weights: Array<{
    vertexIndex: number;
    b0: number;
    bone0: BoneId;
    w0: number;
    b1: number;
    bone1: BoneId;
    w1: number;
  }>;
}

export interface MeshWeightsExportData {
  format: 'rigforge-mesh-weights';
  version: '1.0.0';
  exportedAt: string;
  variant: CharacterVariant;
  imageSize: { width: number; height: number };
  blendRadius: number;
  boneOrder: BoneId[];
  bones: BoneDef[];
  layers: Record<LayerId, ExportedLayerMeshData>;
}

const LAYER_ORDER: LayerId[] = [
  'head',
  'torso',
  'arm_l',
  'arm_r',
  'leg_l',
  'leg_r',
];

export function buildMeshWeightsExportData(
  variant: CharacterVariant,
  width: number,
  height: number,
  blendRadius: number,
  bones: BoneDef[],
  meshes: Record<LayerId, LayerMesh>
): MeshWeightsExportData {
  const layers = {} as Record<LayerId, ExportedLayerMeshData>;

  for (const id of LAYER_ORDER) {
    const mesh = meshes[id];
    const vertices: ExportedLayerMeshData['vertices'] = [];
    const weights: ExportedLayerMeshData['weights'] = [];

    for (let i = 0; i < mesh.vertices.length; i++) {
      const v = mesh.vertices[i];
      vertices.push({
        index: i,
        x: Number(v.x.toFixed(3)),
        y: Number(v.y.toFixed(3)),
        u: Number(v.u.toFixed(6)),
        v: Number(v.v.toFixed(6)),
        mask: Number(v.mask.toFixed(4)),
      });
      weights.push({
        vertexIndex: i,
        b0: v.b0,
        bone0: BONE_ORDER[v.b0] ?? 'root',
        w0: Number(v.w0.toFixed(5)),
        b1: v.b1,
        bone1: BONE_ORDER[v.b1] ?? 'root',
        w1: Number(v.w1.toFixed(5)),
      });
    }

    const indices = Array.from(mesh.indices);
    layers[id] = {
      id,
      label: mesh.label,
      textureFile: `${id}.png`,
      vertexCount: vertices.length,
      triangleCount: Math.floor(indices.length / 3),
      vertices,
      indices,
      weights,
    };
  }

  return {
    format: 'rigforge-mesh-weights',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    variant,
    imageSize: { width, height },
    blendRadius,
    boneOrder: [...BONE_ORDER],
    bones,
    layers,
  };
}
