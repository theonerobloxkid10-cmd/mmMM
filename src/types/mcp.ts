import type {
  CanvasLayer,
  ClothingTemplateType,
  FabricPreset,
  Garment3DType,
  PBRSettings,
} from './studio';

export type McpToolName =
  | 'canvas_create_layer'
  | 'canvas_draw_shape_or_pattern'
  | 'canvas_apply_image_url'
  | 'studio_set_3d_material'
  | 'studio_preview_pose'
  | 'studio_export_roblox_template';

export type McpShapeKind =
  | 'rect'
  | 'rounded_rect'
  | 'circle'
  | 'line'
  | 'stripe'
  | 'collar'
  | 'cuff'
  | 'pocket'
  | 'zipper'
  | 'chain'
  | 'shading'
  | 'distress'
  | 'fill_region'
  | 'text';

export type McpPoseAnimation =
  | 'front'
  | 'back'
  | 'left_profile'
  | 'right_profile'
  | 'turntable'
  | 'inspect_seams'
  | 'stop';

export type McpExportFormat = 'png' | 'obj' | 'texture_maps';

export type McpClientPreset = 'claude' | 'cursor' | 'windsurf' | 'custom';

export interface McpToolDefinition {
  name: McpToolName;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
  };
}

export interface McpToolCall {
  id: string;
  tool: McpToolName;
  args: Record<string, unknown>;
  source: 'external' | 'simulator';
  agentName?: string;
}

export interface McpUndoSnapshot {
  templateType: ClothingTemplateType;
  garment3D: Garment3DType;
  pbr: PBRSettings;
  layers: CanvasLayer[];
  pose: McpPoseAnimation;
}

export interface McpFeedEntry {
  id: string;
  tool: McpToolName;
  summary: string;
  bodyPart: string;
  status: 'running' | 'success' | 'error' | 'undone';
  source: 'external' | 'simulator';
  agentName: string;
  timestamp: number;
  detail?: string;
  snapshotBefore?: McpUndoSnapshot;
}

export interface McpAgentCursorState {
  active: boolean;
  agentName: string;
  bodyPart: string;
  x: number;
  y: number;
  actionLabel: string;
  mode: '2d' | '3d';
  updatedAt: number;
}

export interface McpBridgeSessionInfo {
  pairingCode: string;
  sessionToken: string;
  externalConnected: boolean;
  externalAgentName: string | null;
}

export interface McpCommandResult {
  ok: boolean;
  summary: string;
  bodyPart: string;
  details?: Record<string, unknown>;
  error?: string;
}
