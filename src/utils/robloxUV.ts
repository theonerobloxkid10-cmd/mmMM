import type {
  CanvasLayer,
  ClothingTemplateType,
  CreatorPlatformId,
  SocialConnection,
} from '../types/studio';

export const ROBLOX_CLASSIC_WIDTH = 585;
export const ROBLOX_CLASSIC_HEIGHT = 559;
export const ROBLOX_TSHIRT_SIZE = 512;
export const CLASSIC_TSHIRT_BOX_PRESET_URL =
  '/assets/aistudio/tokyo_techwear_set_classic_tshirt_512x512_c5e8ca86.png';

export interface UVFaceRect {
  id: string;
  label: string;
  group: 'torso' | 'right_limb' | 'left_limb' | 'front';
  face: 'up' | 'down' | 'front' | 'back' | 'left' | 'right';
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export const SHIRT_UV_REGIONS: UVFaceRect[] = [
  // Torso (585x559 official Roblox template coordinates)
  { id: 'torso_up', label: 'Torso Top', group: 'torso', face: 'up', x: 231, y: 8, w: 128, h: 64, accent: '#3B82F6' },
  { id: 'torso_right', label: 'Torso R', group: 'torso', face: 'right', x: 165, y: 74, w: 64, h: 128, accent: '#2563EB' },
  { id: 'torso_front', label: 'Torso Front', group: 'torso', face: 'front', x: 231, y: 74, w: 128, h: 128, accent: '#E58E26' },
  { id: 'torso_left', label: 'Torso L', group: 'torso', face: 'left', x: 361, y: 74, w: 64, h: 128, accent: '#2563EB' },
  { id: 'torso_back', label: 'Torso Back', group: 'torso', face: 'back', x: 427, y: 74, w: 128, h: 128, accent: '#F59E0B' },
  { id: 'torso_down', label: 'Torso Btm', group: 'torso', face: 'down', x: 231, y: 204, w: 128, h: 64, accent: '#3B82F6' },

  // Right Arm (Viewer's left on template)
  { id: 'rarm_up', label: 'R Arm Top', group: 'right_limb', face: 'up', x: 217, y: 289, w: 64, h: 64, accent: '#10B981' },
  { id: 'rarm_right', label: 'R', group: 'right_limb', face: 'right', x: 19, y: 355, w: 64, h: 128, accent: '#059669' },
  { id: 'rarm_back', label: 'Back', group: 'right_limb', face: 'back', x: 85, y: 355, w: 64, h: 128, accent: '#10B981' },
  { id: 'rarm_left', label: 'L', group: 'right_limb', face: 'left', x: 151, y: 355, w: 64, h: 128, accent: '#059669' },
  { id: 'rarm_front', label: 'R Arm Front', group: 'right_limb', face: 'front', x: 217, y: 355, w: 64, h: 128, accent: '#34D399' },
  { id: 'rarm_down', label: 'R Arm Btm', group: 'right_limb', face: 'down', x: 217, y: 485, w: 64, h: 64, accent: '#10B981' },

  // Left Arm (Viewer's right on template)
  { id: 'larm_up', label: 'L Arm Top', group: 'left_limb', face: 'up', x: 308, y: 289, w: 64, h: 64, accent: '#8B5CF6' },
  { id: 'larm_front', label: 'L Arm Front', group: 'left_limb', face: 'front', x: 308, y: 355, w: 64, h: 128, accent: '#A78BFA' },
  { id: 'larm_right', label: 'R', group: 'left_limb', face: 'right', x: 374, y: 355, w: 64, h: 128, accent: '#7C3AED' },
  { id: 'larm_back', label: 'Back', group: 'left_limb', face: 'back', x: 440, y: 355, w: 64, h: 128, accent: '#8B5CF6' },
  { id: 'larm_left', label: 'L', group: 'left_limb', face: 'left', x: 506, y: 355, w: 64, h: 128, accent: '#7C3AED' },
  { id: 'larm_down', label: 'L Arm Btm', group: 'left_limb', face: 'down', x: 308, y: 485, w: 64, h: 64, accent: '#8B5CF6' },
];

export const PANTS_UV_REGIONS: UVFaceRect[] = SHIRT_UV_REGIONS.map((region) => {
  const label = region.label
    .replace('Torso', 'Waist')
    .replace('R Arm', 'R Leg')
    .replace('L Arm', 'L Leg');
  return {
    ...region,
    id: region.id.replace('arm', 'leg').replace('torso', 'waist'),
    label,
  };
});

export const TSHIRT_UV_REGIONS: UVFaceRect[] = [
  { id: 'tshirt_front', label: 'T-Shirt Box (512×512)', group: 'front', face: 'front', x: 0, y: 0, w: 512, h: 512, accent: '#E58E26' },
  { id: 'tshirt_safe_box', label: 'Chest Print Safe Box', group: 'front', face: 'front', x: 64, y: 64, w: 384, h: 384, accent: '#F59E0B' },
];

export function computeBoxedTemplateDrawRect(
  imgWidth: number,
  imgHeight: number,
  boxSize: number = ROBLOX_TSHIRT_SIZE,
  mode: 'contain' | 'cover' = 'contain'
): { dx: number; dy: number; dw: number; dh: number } {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const safeBox = Math.max(1, boxSize);
  const scale =
    mode === 'cover'
      ? Math.max(safeBox / safeW, safeBox / safeH)
      : Math.min(safeBox / safeW, safeBox / safeH);
  const dw = Math.round(safeW * scale);
  const dh = Math.round(safeH * scale);
  const dx = Math.round((safeBox - dw) / 2);
  const dy = Math.round((safeBox - dh) / 2);
  return { dx, dy, dw, dh };
}

export function getTemplateDimensions(template: ClothingTemplateType): { width: number; height: number } {
  if (template === 'tshirt') {
    return { width: ROBLOX_TSHIRT_SIZE, height: ROBLOX_TSHIRT_SIZE };
  }
  return { width: ROBLOX_CLASSIC_WIDTH, height: ROBLOX_CLASSIC_HEIGHT };
}

export function getUVRegions(template: ClothingTemplateType): UVFaceRect[] {
  if (template === 'pants') return PANTS_UV_REGIONS;
  if (template === 'tshirt') return TSHIRT_UV_REGIONS;
  return SHIRT_UV_REGIONS;
}

/**
 * Computes mirrored coordinates for symmetry drawing.
 * On classic 585x559 templates:
 * - If the pointer is inside Torso Front or Torso Back, mirror across that face's vertical centerline.
 * - If the pointer is inside a Right Limb face, mirror to the corresponding Left Limb face!
 * - Fallback mirrors across the canvas horizontal center.
 */
export function computeSymmetricPoint(
  x: number,
  y: number,
  template: ClothingTemplateType
): { x: number; y: number } {
  if (template === 'tshirt') {
    return { x: ROBLOX_TSHIRT_SIZE - x, y };
  }

  const regions = getUVRegions(template);
  const hit = regions.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);

  if (hit) {
    if (hit.group === 'torso' && (hit.face === 'front' || hit.face === 'back' || hit.face === 'up' || hit.face === 'down')) {
      const localX = x - hit.x;
      return { x: hit.x + (hit.w - localX), y };
    }
    if (hit.group === 'right_limb' || hit.group === 'left_limb') {
      const targetGroup = hit.group === 'right_limb' ? 'left_limb' : 'right_limb';
      const counterpart = regions.find((r) => r.group === targetGroup && r.face === hit.face);
      if (counterpart) {
        const localX = x - hit.x;
        const localY = y - hit.y;
        return {
          x: counterpart.x + (counterpart.w - localX),
          y: counterpart.y + localY,
        };
      }
    }
  }

  return { x: ROBLOX_CLASSIC_WIDTH - x, y };
}

export function canEditLayer(layer: CanvasLayer | undefined, userId: string): boolean {
  if (!layer) return false;
  if (!layer.lockedByUserId) return true;
  return layer.lockedByUserId === userId;
}

export function isCreatorPlatform(provider: string): provider is CreatorPlatformId {
  return provider === 'x' || provider === 'facebook' || provider === 'tiktok' || provider === 'roblox';
}

export function getCreatorStatus(connections: SocialConnection[]): {
  verified: boolean;
  platform?: CreatorPlatformId;
  allVerifiedPlatforms: CreatorPlatformId[];
} {
  const verifiedPlatforms = connections
    .filter((c) => c.connected && c.creatorVerified && isCreatorPlatform(c.provider))
    .map((c) => c.provider as CreatorPlatformId);

  return {
    verified: verifiedPlatforms.length > 0,
    platform: verifiedPlatforms[0],
    allVerifiedPlatforms: verifiedPlatforms,
  };
}
