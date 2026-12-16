import type {
  ClothingTemplateType,
  FabricPreset,
  Garment3DType,
} from '../types/studio';
import type {
  McpClientPreset,
  McpExportFormat,
  McpPoseAnimation,
  McpShapeKind,
  McpToolDefinition,
  McpToolName,
} from '../types/mcp';
import { getUVRegions } from './robloxUV';

export const MCP_STUDIO_TOOLS: McpToolDefinition[] = [
  {
    name: 'canvas_create_layer',
    description:
      'Create a new editable layer in the 2D Roblox clothing template (shirt, pants, tshirt) or 3D layered garment texture.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Human-readable layer name (e.g. "Hoodie Base")' },
        type: {
          type: 'string',
          enum: ['shirt', 'pants', 'tshirt', '3d_texture'],
          description: 'Target studio canvas or template type',
        },
      },
      required: ['name', 'type'],
    },
  },
  {
    name: 'canvas_draw_shape_or_pattern',
    description:
      'Draw shapes, streetwear seams, collars, cuffs, pockets, zippers, chains, distressing, or text onto the 585x559 Roblox UV template.',
    inputSchema: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'Target layer ID, layer name, or "active"' },
        shape: {
          type: 'string',
          enum: [
            'rect',
            'rounded_rect',
            'circle',
            'line',
            'stripe',
            'collar',
            'cuff',
            'pocket',
            'zipper',
            'chain',
            'shading',
            'distress',
            'fill_region',
            'text',
          ],
          description: 'Pattern or geometry primitive to paint',
        },
        color: { type: 'string', description: 'Hex color string (e.g. "#14161D" or "#D4D8E0")' },
        x: { type: 'number', description: 'Canvas X coordinate on 585x559 UV template' },
        y: { type: 'number', description: 'Canvas Y coordinate on 585x559 UV template' },
        width: { type: 'number', description: 'Bounding width in pixels' },
        height: { type: 'number', description: 'Bounding height in pixels' },
        text: { type: 'string', description: 'Optional label when shape is "text"' },
      },
      required: ['layerId', 'shape', 'color', 'x', 'y', 'width', 'height'],
    },
  },
  {
    name: 'canvas_apply_image_url',
    description:
      'Place a studio graphic, decal, or fabric image URL onto a specific torso, sleeve, or leg region.',
    inputSchema: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: 'Target layer ID, layer name, or "active"' },
        imageUrl: { type: 'string', description: 'Image asset path, data URL, or HTTPS URL' },
        x: { type: 'number', description: 'Center X on 585x559 UV canvas' },
        y: { type: 'number', description: 'Center Y on 585x559 UV canvas' },
        scale: { type: 'number', description: 'Scale factor (0.2 to 2.0)' },
      },
      required: ['layerId', 'imageUrl', 'x', 'y', 'scale'],
    },
  },
  {
    name: 'studio_set_3d_material',
    description:
      'Update 3D layered garment PBR properties (fabric preset, color, roughness, metallic) on the live 3D viewport.',
    inputSchema: {
      type: 'object',
      properties: {
        meshPart: {
          type: 'string',
          description: 'Mesh target ("all", "torso", "sleeves", "hood", "pocket", "trim")',
        },
        colorHex: { type: 'string', description: 'Base fabric hex color (e.g. "#14161C")' },
        roughness: { type: 'number', description: 'PBR roughness 0.05 to 1.0' },
        metallic: { type: 'number', description: 'PBR metallic 0.0 to 1.0' },
        fabricPreset: {
          type: 'string',
          enum: ['cotton_fleece', 'ripstop_nylon', 'brushed_denim', 'patent_leather', 'neon', 'metallic'],
          description: 'Fabric normal/roughness preset',
        },
        garment3D: {
          type: 'string',
          enum: ['hoodie', 'jacket', 'sneakers', 'cap'],
          description: 'Optional 3D garment mesh switch',
        },
      },
      required: ['meshPart', 'colorHex', 'roughness', 'metallic', 'fabricPreset'],
    },
  },
  {
    name: 'studio_preview_pose',
    description:
      'Rotate or animate the live 3D R6/R15 mannequin or 3D garment to inspect front, back, sleeve, or seam alignment.',
    inputSchema: {
      type: 'object',
      properties: {
        animationName: {
          type: 'string',
          enum: ['front', 'back', 'left_profile', 'right_profile', 'turntable', 'inspect_seams', 'stop'],
          description: 'Target camera/pose preset',
        },
      },
      required: ['animationName'],
    },
  },
  {
    name: 'studio_export_roblox_template',
    description: 'Export the active 585x559 Roblox PNG template or 3D OBJ + PBR texture maps.',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['png', 'obj', 'texture_maps'],
          description: 'Export bundle format',
        },
      },
      required: ['format'],
    },
  },
];

export function mapMcpFabricPreset(raw: unknown): {
  preset: FabricPreset;
  metallicOverride?: number;
  roughnessOverride?: number;
} {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'leather' || val === 'patent_leather') {
    return { preset: 'patent_leather' };
  }
  if (val === 'denim' || val === 'brushed_denim') {
    return { preset: 'brushed_denim' };
  }
  if (val === 'cotton' || val === 'cotton_fleece' || val === 'fleece') {
    return { preset: 'cotton_fleece' };
  }
  if (val === 'neon') {
    return { preset: 'ripstop_nylon', roughnessOverride: 0.28, metallicOverride: 0.15 };
  }
  if (val === 'metallic' || val === 'chrome') {
    return { preset: 'patent_leather', roughnessOverride: 0.18, metallicOverride: 0.85 };
  }
  return { preset: 'ripstop_nylon' };
}

export function detectBodyPartFromUV(
  x: number,
  y: number,
  templateType: ClothingTemplateType
): string {
  if (templateType === 'tshirt') {
    return 'T-Shirt Front';
  }
  const regions = getUVRegions(templateType);
  const hit = regions.find(
    (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
  );
  if (hit) return hit.label;

  if (y < 275) {
    return templateType === 'pants' ? 'Waist / Pelvis' : 'Torso';
  }
  if (x < 290) {
    return templateType === 'pants' ? 'Right Leg' : 'Right Arm';
  }
  return templateType === 'pants' ? 'Left Leg' : 'Left Arm';
}

export function validateSafeImageUrl(rawUrl: string): { ok: boolean; normalized: string; error?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, normalized: '', error: 'imageUrl is required.' };
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return { ok: true, normalized: trimmed };
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return { ok: true, normalized: trimmed };
  }
  if (/^data:image\/svg\+xml/i.test(trimmed)) {
    const decoded = trimmed.toLowerCase();
    if (decoded.includes('<script') || decoded.includes('javascript:') || decoded.includes('onerror=')) {
      return { ok: false, normalized: '', error: 'Unsafe SVG content rejected.' };
    }
    return { ok: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, normalized: '', error: 'Only http/https, data:image, or studio asset URLs are allowed.' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '', error: 'Invalid imageUrl format.' };
  }
}

export interface PlannedMcpStep {
  tool: McpToolName;
  args: Record<string, unknown>;
}

/**
 * Converts natural language commands or JSON-RPC 2.0 payloads into executable MCP tool calls
 * for the Built-In MCP Simulator console and quick-test runner.
 */
export function parseMcpCommandInput(
  input: string
): { kind: 'jsonrpc'; steps: PlannedMcpStep[]; rpcId: string | number | null } | { kind: 'nl'; steps: PlannedMcpStep[] } | { kind: 'error'; error: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { kind: 'error', error: 'Enter a natural language outfit prompt or JSON-RPC 2.0 tool call.' };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const steps: PlannedMcpStep[] = [];
      let rpcId: string | number | null = null;

      for (const item of list) {
        if (!item || typeof item !== 'object') {
          return { kind: 'error', error: 'Each JSON-RPC payload must be an object.' };
        }
        const obj = item as Record<string, unknown>;
        if (obj.id !== undefined && (typeof obj.id === 'string' || typeof obj.id === 'number')) {
          rpcId = obj.id;
        }
        if (obj.method === 'tools/call' && obj.params && typeof obj.params === 'object') {
          const params = obj.params as Record<string, unknown>;
          const toolName = String(params.name || '') as McpToolName;
          const args = (params.arguments && typeof params.arguments === 'object'
            ? params.arguments
            : {}) as Record<string, unknown>;
          if (!MCP_STUDIO_TOOLS.some((t) => t.name === toolName)) {
            return { kind: 'error', error: `Unknown MCP tool "${toolName}".` };
          }
          steps.push({ tool: toolName, args });
        } else if (typeof obj.tool === 'string' && MCP_STUDIO_TOOLS.some((t) => t.name === obj.tool)) {
          const args = (obj.args && typeof obj.args === 'object' ? obj.args : {}) as Record<string, unknown>;
          steps.push({ tool: obj.tool as McpToolName, args });
        } else if (typeof obj.name === 'string' && MCP_STUDIO_TOOLS.some((t) => t.name === obj.name)) {
          const args = (obj.arguments && typeof obj.arguments === 'object' ? obj.arguments : {}) as Record<string, unknown>;
          steps.push({ tool: obj.name as McpToolName, args });
        } else {
          return {
            kind: 'error',
            error: 'JSON-RPC payload must use method "tools/call" with params.name and params.arguments.',
          };
        }
      }
      return { kind: 'jsonrpc', steps, rpcId };
    } catch (err) {
      return {
        kind: 'error',
        error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON payload.',
      };
    }
  }

  return { kind: 'nl', steps: planMcpOutfitCommands(trimmed) };
}

export function planMcpOutfitCommands(prompt: string): PlannedMcpStep[] {
  const lower = prompt.toLowerCase();
  const isPants = /\b(pants|jeans|cargo|cargos|trousers|joggers|shorts|sweatpants)\b/.test(lower);
  const templateType: ClothingTemplateType = isPants ? 'pants' : 'shirt';

  const colorMap: Array<[RegExp, { base: string; accent: string; trim: string }]> = [
    [/\b(red|crimson|scarlet)\b/, { base: '#2B0D14', accent: '#EF4444', trim: '#14080B' }],
    [/\b(blue|cobalt|navy|cyan|ice)\b/, { base: '#0F1B33', accent: '#3B82F6', trim: '#091020' }],
    [/\b(green|emerald|olive|matcha|camo)\b/, { base: '#15221B', accent: '#10B981', trim: '#0C1410' }],
    [/\b(pink|coquette|rose|sakura|pastel)\b/, { base: '#2D1724', accent: '#F472B6', trim: '#1B0E16' }],
    [/\b(white|cream|ivory|bone|beige)\b/, { base: '#D9DDE4', accent: '#1E2430', trim: '#94A3B8' }],
    [/\b(gold|amber|orange|bronze)\b/, { base: '#1E1812', accent: '#E58E26', trim: '#110D0A' }],
    [/\b(silver|chrome|metallic|gray|grey)\b/, { base: '#1D2129', accent: '#D1D5DB', trim: '#11141A' }],
  ];
  const matchedPalette =
    colorMap.find(([rx]) => rx.test(lower))?.[1] || {
      base: '#12141B',
      accent: /\b(silver|chain|chrome|y2k)\b/.test(lower) ? '#D4D9E2' : '#E58E26',
      trim: '#0B0D12',
    };

  const hasChains = /\b(chain|chains|silver|y2k|goth|chrome|studs?)\b/.test(lower);
  const hasZipper = /\b(zip|zip-up|zipper|jacket|techwear)\b/.test(lower);
  const hasDistress = /\b(distress|distressed|ripped|worn|vintage|washed|grunge)\b/.test(lower);
  const hasPocket = /\b(hoodie|pocket|cargo|pockets|utility)\b/.test(lower);
  const hasStripes = /\b(stripe|stripes|track|racing|varsity|sport)\b/.test(lower);

  const fabricPreset: FabricPreset = /\b(denim|jean|jeans)\b/.test(lower)
    ? 'brushed_denim'
    : /\b(leather|biker|moto|patent)\b/.test(lower)
      ? 'patent_leather'
      : /\b(nylon|techwear|windbreaker|shell|cargo)\b/.test(lower)
        ? 'ripstop_nylon'
        : 'cotton_fleece';

  const garment3D: Garment3DType = /\b(jacket|bomber|trench|windbreaker|vest)\b/.test(lower)
    ? 'jacket'
    : /\b(sneaker|shoe|shoes|boot|kicks)\b/.test(lower)
      ? 'sneakers'
      : /\b(cap|hat|beanie)\b/.test(lower)
        ? 'cap'
        : 'hoodie';

  const steps: PlannedMcpStep[] = [];
  const baseLayerId = `mcp-base-${Date.now().toString(36).slice(-4)}`;

  steps.push({
    tool: 'canvas_create_layer',
    args: {
      id: baseLayerId,
      name: isPants ? 'MCP Denim / Cargo Base' : 'MCP Hoodie Base',
      type: templateType,
    },
  });

  // Base fill across Torso + Left & Right Limbs
  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: baseLayerId,
      shape: 'fill_region',
      color: matchedPalette.base,
      x: 165,
      y: 8,
      width: 390,
      height: 260,
    },
  });

  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: baseLayerId,
      shape: 'fill_region',
      color: matchedPalette.base,
      x: 19,
      y: 289,
      width: 262,
      height: 260,
    },
  });

  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: baseLayerId,
      shape: 'fill_region',
      color: matchedPalette.base,
      x: 308,
      y: 289,
      width: 262,
      height: 260,
    },
  });

  // Collar / Waistband + Cuffs
  if (!isPants) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: baseLayerId,
        shape: 'collar',
        color: matchedPalette.trim,
        x: 265,
        y: 74,
        width: 60,
        height: 22,
      },
    });
  }

  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: baseLayerId,
      shape: 'cuff',
      color: matchedPalette.trim,
      x: 19,
      y: 462,
      width: 262,
      height: 21,
    },
  });

  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: baseLayerId,
      shape: 'cuff',
      color: matchedPalette.trim,
      x: 308,
      y: 462,
      width: 262,
      height: 21,
    },
  });

  const detailLayerId = `mcp-detail-${Date.now().toString(36).slice(-4)}`;
  steps.push({
    tool: 'canvas_create_layer',
    args: {
      id: detailLayerId,
      name: hasChains ? 'Y2K Chains & Hardware' : 'Garment Seams & Graphics',
      type: templateType,
    },
  });

  if (hasZipper) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'zipper',
        color: matchedPalette.accent,
        x: 292,
        y: 78,
        width: 8,
        height: 122,
      },
    });
  }

  if (hasPocket) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'pocket',
        color: matchedPalette.accent,
        x: isPants ? 217 : 253,
        y: isPants ? 395 : 148,
        width: isPants ? 64 : 84,
        height: isPants ? 40 : 42,
      },
    });
  }

  if (hasChains) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'chain',
        color: '#D7DCE6',
        x: 217,
        y: 382,
        width: 64,
        height: 54,
      },
    });
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'chain',
        color: '#D7DCE6',
        x: 308,
        y: 382,
        width: 64,
        height: 54,
      },
    });
  }

  if (hasStripes) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'stripe',
        color: matchedPalette.accent,
        x: 217,
        y: 358,
        width: 64,
        height: 118,
      },
    });
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'stripe',
        color: matchedPalette.accent,
        x: 308,
        y: 358,
        width: 64,
        height: 118,
      },
    });
  }

  if (hasDistress) {
    steps.push({
      tool: 'canvas_draw_shape_or_pattern',
      args: {
        layerId: detailLayerId,
        shape: 'distress',
        color: '#7B8291',
        x: 240,
        y: 102,
        width: 110,
        height: 82,
      },
    });
  }

  // Subtle fabric fold shading across chest/back
  steps.push({
    tool: 'canvas_draw_shape_or_pattern',
    args: {
      layerId: detailLayerId,
      shape: 'shading',
      color: '#000000',
      x: 231,
      y: 74,
      width: 128,
      height: 128,
    },
  });

  // Back crest decal graphic if shirt/hoodie
  if (!isPants) {
    steps.push({
      tool: 'canvas_apply_image_url',
      args: {
        layerId: detailLayerId,
        imageUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
        x: 491,
        y: 132,
        scale: 0.72,
      },
    });
  }

  // Sync 3D layered material preset & inspect pose
  const pbrDefaults: Record<FabricPreset, { roughness: number; metallic: number }> = {
    cotton_fleece: { roughness: 0.86, metallic: 0.04 },
    ripstop_nylon: { roughness: 0.52, metallic: 0.14 },
    brushed_denim: { roughness: 0.78, metallic: 0.06 },
    patent_leather: { roughness: 0.24, metallic: 0.28 },
  };

  steps.push({
    tool: 'studio_set_3d_material',
    args: {
      meshPart: 'all',
      colorHex: matchedPalette.base,
      roughness: pbrDefaults[fabricPreset].roughness,
      metallic: hasChains ? Math.max(0.24, pbrDefaults[fabricPreset].metallic) : pbrDefaults[fabricPreset].metallic,
      fabricPreset,
      garment3D,
    },
  });

  steps.push({
    tool: 'studio_preview_pose',
    args: {
      animationName: 'inspect_seams',
    },
  });

  return steps;
}

export function drawMcpShapeOnContext(
  ctx: CanvasRenderingContext2D,
  shape: McpShapeKind,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
  text?: string
) {
  const safeW = Math.max(2, width);
  const safeH = Math.max(2, height);
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  switch (shape) {
    case 'fill_region': {
      ctx.fillRect(x, y, safeW, safeH);
      break;
    }
    case 'rect': {
      ctx.fillRect(x, y, safeW, safeH);
      break;
    }
    case 'rounded_rect': {
      const r = Math.min(12, safeW / 4, safeH / 4);
      ctx.beginPath();
      ctx.roundRect(x, y, safeW, safeH, r);
      ctx.fill();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.ellipse(x + safeW / 2, y + safeH / 2, safeW / 2, safeH / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'line': {
      ctx.lineWidth = Math.max(2, Math.min(8, Math.round(Math.min(safeW, safeH) * 0.25)));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + width, y + height);
      ctx.stroke();
      break;
    }
    case 'stripe': {
      const stripeW = Math.max(4, Math.round(safeW * 0.14));
      const gap = Math.round(stripeW * 1.4);
      const centerX = x + safeW / 2;
      ctx.fillRect(centerX - stripeW - gap / 2, y, stripeW, safeH);
      ctx.fillRect(centerX + gap / 2, y, stripeW, safeH);
      break;
    }
    case 'collar': {
      ctx.beginPath();
      ctx.ellipse(x + safeW / 2, y, safeW / 2, safeH, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'cuff': {
      ctx.fillRect(x, y, safeW, safeH);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      for (let rx = x + 3; rx < x + safeW; rx += 5) {
        ctx.beginPath();
        ctx.moveTo(rx, y + 2);
        ctx.lineTo(rx, y + safeH - 2);
        ctx.stroke();
      }
      break;
    }
    case 'pocket': {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.roundRect(x, y, safeW, safeH, 6);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 2, y + 2, Math.max(4, safeW - 4), Math.max(4, safeH - 4));
      ctx.setLineDash([]);
      break;
    }
    case 'zipper': {
      const zx = x + safeW / 2;
      ctx.fillStyle = '#0D0F14';
      ctx.fillRect(zx - 3, y, 6, safeH);
      ctx.fillStyle = color;
      for (let zy = y + 3; zy < y + safeH - 3; zy += 5) {
        ctx.fillRect(zx - 2.5, zy, 2, 2.5);
        ctx.fillRect(zx + 0.5, zy + 2, 2, 2.5);
      }
      // Pull tab
      ctx.fillRect(zx - 3.5, y + 10, 7, 10);
      break;
    }
    case 'chain': {
      ctx.lineWidth = 2.2;
      const rows = 2;
      for (let row = 0; row < rows; row++) {
        const cy = y + (row + 0.5) * (safeH / rows);
        const sag = 10;
        ctx.beginPath();
        ctx.moveTo(x + 4, cy - 4);
        ctx.quadraticCurveTo(x + safeW / 2, cy + sag, x + safeW - 4, cy - 4);
        ctx.stroke();
        // Metallic links along curve
        const links = 7;
        for (let i = 0; i <= links; i++) {
          const t = i / links;
          const lx = (1 - t) * (1 - t) * (x + 4) + 2 * (1 - t) * t * (x + safeW / 2) + t * t * (x + safeW - 4);
          const ly = (1 - t) * (1 - t) * (cy - 4) + 2 * (1 - t) * t * (cy + sag) + t * t * (cy - 4);
          ctx.beginPath();
          ctx.ellipse(lx, ly, 3.2, 2.1, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    }
    case 'shading': {
      const grad = ctx.createLinearGradient(x, y, x, y + safeH);
      grad.addColorStop(0, 'rgba(255,255,255,0.06)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.02)');
      grad.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, safeW, safeH);
      break;
    }
    case 'distress': {
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const sy = y + 8 + ((i * 19) % Math.max(12, safeH - 12));
        const sx = x + 6 + ((i * 23) % Math.max(16, safeW - 36));
        const sw = 18 + (i % 3) * 10;
        ctx.strokeStyle = 'rgba(255,255,255,0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + sw, sy + (i % 2 === 0 ? 3 : -2));
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx + 2, sy + 3);
        ctx.lineTo(sx + sw - 2, sy + 4);
        ctx.stroke();
      }
      break;
    }
    case 'text': {
      ctx.font = `700 ${Math.max(12, Math.min(28, Math.round(safeH * 0.65)))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text || 'ATELIER').slice(0, 20), x + safeW / 2, y + safeH / 2);
      break;
    }
  }
  ctx.restore();
}

export function generateMcpConfigJson(
  preset: McpClientPreset,
  params: {
    appOrigin: string;
    pairingCode: string;
    sessionToken: string;
  }
): string {
  const { appOrigin, pairingCode, sessionToken } = params;
  const serverEntry = {
    command: 'npx',
    args: [
      '-y',
      'roblox-clothing-mcp-bridge',
      '--server',
      appOrigin,
      '--code',
      pairingCode,
      '--token',
      sessionToken,
    ],
    env: {
      ATELIERBLOX_URL: appOrigin,
      ATELIERBLOX_PAIRING_CODE: pairingCode,
      ATELIERBLOX_SESSION_TOKEN: sessionToken,
    },
  };

  if (preset === 'custom') {
    return JSON.stringify(
      {
        transport: 'streamable-http / json-rpc-2.0',
        endpoint: `${appOrigin}/api/mcp/rpc`,
        headers: {
          'Content-Type': 'application/json',
          'X-MCP-Pairing-Code': pairingCode,
          Authorization: `Bearer ${sessionToken}`,
        },
        sampleCall: {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'canvas_create_layer',
            arguments: { name: 'Y2K Base', type: 'shirt' },
          },
        },
      },
      null,
      2
    );
  }

  return JSON.stringify(
    {
      mcpServers: {
        'atelierblox-roblox-studio': serverEntry,
      },
    },
    null,
    2
  );
}

export function generateBridgeScript(params: {
  appOrigin: string;
  pairingCode: string;
  sessionToken: string;
}): string {
  const safeOrigin = JSON.stringify(params.appOrigin);
  const safeCode = JSON.stringify(params.pairingCode);
  const safeToken = JSON.stringify(params.sessionToken);

  return `#!/usr/bin/env node
/**
 * AtelierBlox MCP Studio Bridge (Local Stdio <-> Live Browser Studio Relay)
 * Node 18+ required. Zero external npm dependencies.
 * Usage: node bridge.js [--server URL] [--code 123456] [--token TOKEN]
 */
const readline = require('readline');

function readArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const SERVER_URL = readArg('--server', process.env.ATELIERBLOX_URL || ${safeOrigin}).replace(/\\/+$/, '');
const PAIRING_CODE = readArg('--code', process.env.ATELIERBLOX_PAIRING_CODE || ${safeCode});
const SESSION_TOKEN = readArg('--token', process.env.ATELIERBLOX_SESSION_TOKEN || ${safeToken});

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

async function forwardJsonRpc(payload) {
  const res = await fetch(SERVER_URL + '/api/mcp/rpc', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-MCP-Pairing-Code': PAIRING_CODE,
      'Authorization': 'Bearer ' + SESSION_TOKEN,
      'X-MCP-Client': process.env.MCP_CLIENT_NAME || 'External MCP Agent',
    },
    body: JSON.stringify(payload),
  });
  return res.json();
}

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch (err) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\\n');
    return;
  }
  try {
    const response = await forwardJsonRpc(req);
    if (req.id !== undefined) {
      process.stdout.write(JSON.stringify(response) + '\\n');
    }
  } catch (err) {
    if (req.id !== undefined) {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32000, message: err && err.message ? err.message : 'Bridge connection failed' },
      }) + '\\n');
    }
  }
});
`;
}

export function normalizeExportFormat(raw: unknown): McpExportFormat {
  const v = String(raw || '').toLowerCase();
  if (v === 'obj' || v === '.obj') return 'obj';
  if (v === 'texture_maps' || v === 'textures' || v === 'maps') return 'texture_maps';
  return 'png';
}

export function normalizePoseName(raw: unknown): McpPoseAnimation {
  const v = String(raw || '').toLowerCase();
  if (v === 'back' || v === 'rear') return 'back';
  if (v === 'left' || v === 'left_profile') return 'left_profile';
  if (v === 'right' || v === 'right_profile') return 'right_profile';
  if (v === 'turntable' || v === 'spin' || v === 'rotate') return 'turntable';
  if (v === 'inspect_seams' || v === 'seams') return 'inspect_seams';
  if (v === 'stop' || v === 'idle') return 'stop';
  return 'front';
}
