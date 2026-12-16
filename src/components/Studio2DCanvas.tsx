import React, { Suspense, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  Minus,
  Square,
  Circle,
  PaintBucket,
  Type,
  Pipette,
  FlipHorizontal2,
  Grid,
  Download,
  Undo2,
  Redo2,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Copy,
  RotateCw,
  ArrowUp,
  ArrowDown,
  Upload,
  Sparkles,
} from 'lucide-react';
import type {
  CanvasLayer,
  ClothingTemplateType,
  MannequinRig,
  RemoteCursor,
  Tool2D,
} from '../types/studio';
import type {
  McpAgentCursorState,
  McpPoseAnimation,
  McpShapeKind,
} from '../types/mcp';
import {
  CLASSIC_TSHIRT_BOX_PRESET_URL,
  canEditLayer,
  computeBoxedTemplateDrawRect,
  computeSymmetricPoint,
  getTemplateDimensions,
  getUVRegions,
} from '../utils/robloxUV';
import { compressCanvasForSync, pushBoundedHistory } from '../utils/compat';
import {
  detectBodyPartFromUV,
  drawMcpShapeOnContext,
  validateSafeImageUrl,
} from '../utils/mcpStudioEngine';
import { VerifiedCreatorBadge } from './BrandIcons';

const MannequinPreview3D = React.lazy(() =>
  import('./MannequinPreview3D').then((m) => ({ default: m.MannequinPreview3D }))
);

export interface Studio2DCanvasHandle {
  drawShape: (params: {
    layerId: string;
    shape: McpShapeKind;
    color: string;
    x: number;
    y: number;
    width: number;
    height: number;
    text?: string;
  }) => { ok: boolean; bodyPart: string; layerId: string; layerName: string; dataUrl: string; compositeDataUrl: string };
  applyImage: (params: {
    layerId: string;
    imageUrl: string;
    x: number;
    y: number;
    scale: number;
  }) => Promise<{ ok: boolean; bodyPart: string; layerId: string; error?: string; compositeDataUrl?: string }>;
  exportPng: () => { ok: boolean; width: number; height: number; filename: string };
  captureCompositeDataUrl: () => string;
}

interface Studio2DCanvasProps {
  currentUserId: string;
  currentUserName: string;
  templateType: ClothingTemplateType;
  onChangeTemplateType: (t: ClothingTemplateType) => void;
  layers: CanvasLayer[];
  onLayersChange: (layers: CanvasLayer[]) => void;
  onLayerDataSync: (layerId: string, dataUrl: string) => void;
  onToggleLayerLock: (layerId: string) => void;
  remoteCursors: RemoteCursor[];
  onCursorMove: (x: number, y: number) => void;
  pendingImageStamp: { url: string; nonce: number } | null;
  onConsumePendingStamp: () => void;
  liteMode?: boolean;
  onCompositeSnapshot?: (dataUrl: string, bumpStroke: boolean) => void;
  mcpAgentCursor?: McpAgentCursorState | null;
  mcpPose?: { name: McpPoseAnimation; nonce: number } | null;
}

const SWATCH_COLORS = [
  '#F1F3F5',
  '#181B22',
  '#E58E26',
  '#3B82F6',
  '#EF4444',
  '#10B981',
  '#A855F7',
  '#F59E0B',
  '#64748B',
  '#CBD5E1',
];

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  alpha: number
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const idx0 = (sy * w + sx) * 4;
  const tr = data[idx0];
  const tg = data[idx0 + 1];
  const tb = data[idx0 + 2];
  const ta = data[idx0 + 3];

  const clean = fillHex.replace('#', '');
  const fr = parseInt(clean.slice(0, 2), 16) || 0;
  const fg = parseInt(clean.slice(2, 4), 16) || 0;
  const fb = parseInt(clean.slice(4, 6), 16) || 0;
  const fa = Math.round(alpha * 255);

  if (tr === fr && tg === fg && tb === fb && ta === fa) return;

  const tol = 28;
  const match = (pos: number) =>
    Math.abs(data[pos] - tr) <= tol &&
    Math.abs(data[pos + 1] - tg) <= tol &&
    Math.abs(data[pos + 2] - tb) <= tol &&
    Math.abs(data[pos + 3] - ta) <= tol;

  const stack = [sx, sy];
  const visited = new Uint8Array(w * h);

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const p = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || visited[p]) continue;
    const pos = p * 4;
    if (!match(pos)) continue;

    visited[p] = 1;
    data[pos] = fr;
    data[pos + 1] = fg;
    data[pos + 2] = fb;
    data[pos + 3] = fa;

    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  ctx.putImageData(img, 0, 0);
}

export const Studio2DCanvas = React.forwardRef<Studio2DCanvasHandle, Studio2DCanvasProps>(
  (
    {
      currentUserId,
      templateType,
      onChangeTemplateType,
      layers,
      onLayersChange,
      onLayerDataSync,
      onToggleLayerLock,
      remoteCursors,
      onCursorMove,
      pendingImageStamp,
      onConsumePendingStamp,
      liteMode = false,
      onCompositeSnapshot,
      mcpAgentCursor = null,
      mcpPose = null,
    },
    ref
  ) => {
  const templateGroup: 'classic' | 'tshirt' = templateType === 'tshirt' ? 'tshirt' : 'classic';
  const { width: canvasW, height: canvasH } = getTemplateDimensions(templateType);
  const uvRegions = getUVRegions(templateType);
  const maxUndoSteps = liteMode ? 15 : 25;

  const [activeLayerId, setActiveLayerId] = useState<string>(layers[1]?.id || layers[0]?.id || '');
  const [tool, setTool] = useState<Tool2D>('brush');
  const [color, setColor] = useState('#E58E26');
  const [brushSize, setBrushSize] = useState(8);
  const [opacity, setOpacity] = useState(1);
  const [symmetry, setSymmetry] = useState(true);
  const [showUVGuides, setShowUVGuides] = useState(true);
  const [rig, setRig] = useState<MannequinRig>('R15');
  const [autoTurn, setAutoTurn] = useState(false);
  const [textInput, setTextInput] = useState('ATELIER');
  const [statusNote, setStatusNote] = useState('');
  const [revision, setRevision] = useState(0);

  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tshirtFileInputRef = useRef<HTMLInputElement>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const seededGroupsRef = useRef<{ classic: boolean; tshirt: boolean }>({
    classic: false,
    tshirt: false,
  });
  const tshirtSeedCancelledRef = useRef(false);
  const activeGroupRef = useRef<'classic' | 'tshirt'>(templateGroup);
  activeGroupRef.current = templateGroup;

  const undoStackRef = useRef<{
    classic: Array<{ layerId: string; dataUrl: string }>;
    tshirt: Array<{ layerId: string; dataUrl: string }>;
  }>({ classic: [], tshirt: [] });
  const redoStackRef = useRef<{
    classic: Array<{ layerId: string; dataUrl: string }>;
    tshirt: Array<{ layerId: string; dataUrl: string }>;
  }>({ classic: [], tshirt: [] });
  const syncTimerRef = useRef<number | null>(null);
  const lastSyncTimeRef = useRef<number>(0);

  const drawStateRef = useRef<{
    drawing: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    snapshot: ImageData | null;
  }>({
    drawing: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    snapshot: null,
  });

  useEffect(() => {
    if (!layers.some((l) => l.id === activeLayerId) && layers.length > 0) {
      setActiveLayerId(layers[layers.length - 1].id);
    }
  }, [layers, activeLayerId]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const getOrCreateLayerCanvas = useCallback(
    (layerId: string, groupOverride?: 'classic' | 'tshirt'): HTMLCanvasElement => {
      const grp = groupOverride ?? templateGroup;
      const key = `${grp}:${layerId}`;
      const w = grp === 'tshirt' ? 512 : 585;
      const h = grp === 'tshirt' ? 512 : 559;
      let c = layerCanvasesRef.current.get(key);
      if (!c) {
        c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        layerCanvasesRef.current.set(key, c);
      } else if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      return c;
    },
    [templateGroup]
  );

  // Fast 2D visible canvas update + optional 3D mannequin revision bump
  const paintDisplayAndComposite = useCallback(
    (bump3DRevision: boolean) => {
      if (!compositeCanvasRef.current) {
        compositeCanvasRef.current = document.createElement('canvas');
      }
      const comp = compositeCanvasRef.current;
      if (comp.width !== canvasW || comp.height !== canvasH) {
        comp.width = canvasW;
        comp.height = canvasH;
      }
      const compCtx = comp.getContext('2d')!;
      compCtx.clearRect(0, 0, canvasW, canvasH);

      for (const layer of layers) {
        if (!layer.visible) continue;
        const lc = getOrCreateLayerCanvas(layer.id);
        compCtx.save();
        compCtx.globalAlpha = layer.opacity;
        compCtx.drawImage(lc, 0, 0);
        compCtx.restore();
      }

      const display = displayCanvasRef.current;
      if (display) {
        if (display.width !== canvasW || display.height !== canvasH) {
          display.width = canvasW;
          display.height = canvasH;
        }
        const dCtx = display.getContext('2d')!;
        dCtx.clearRect(0, 0, canvasW, canvasH);
        dCtx.drawImage(comp, 0, 0);

        if (showUVGuides) {
          dCtx.save();
          if (templateType === 'tshirt') {
            // Sharp boxed 512x512 outer frame & inner chest print safe box
            dCtx.lineWidth = 2;
            dCtx.strokeStyle = 'rgba(229, 142, 38, 0.72)';
            dCtx.strokeRect(1, 1, canvasW - 2, canvasH - 2);

            const safeBox = uvRegions.find((r) => r.id === 'tshirt_safe_box');
            if (safeBox) {
              dCtx.lineWidth = 1.5;
              dCtx.setLineDash([6, 4]);
              dCtx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
              dCtx.strokeRect(safeBox.x + 0.5, safeBox.y + 0.5, safeBox.w - 1, safeBox.h - 1);
              dCtx.setLineDash([]);
              dCtx.fillStyle = 'rgba(245, 158, 11, 0.85)';
              dCtx.font = '600 10px "JetBrains Mono", monospace';
              dCtx.fillText('CHEST BOX · 512×512', 12, 18);
            }
          } else {
            dCtx.lineWidth = 1;
            dCtx.font = '600 9px "JetBrains Mono", monospace';
            for (const r of uvRegions) {
              dCtx.strokeStyle = `${r.accent}AA`;
              dCtx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
              dCtx.fillStyle = `${r.accent}14`;
              dCtx.fillRect(r.x, r.y, r.w, r.h);
              dCtx.fillStyle = '#E5E7EB';
              if (r.w >= 48) {
                dCtx.fillText(r.label, r.x + 4, r.y + 12);
              }
            }
          }
          dCtx.restore();
        }
      }

      if (bump3DRevision) {
        setRevision((r) => r + 1);
      }
    },
    [layers, canvasW, canvasH, showUVGuides, uvRegions, templateType, getOrCreateLayerCanvas]
  );

  const renderComposite = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    lastSyncTimeRef.current = Date.now();
    paintDisplayAndComposite(true);
  }, [paintDisplayAndComposite]);

  // Throttled/debounced 150ms 3D sync during active brush/touch strokes
  const scheduleDebouncedComposite = useCallback(() => {
    paintDisplayAndComposite(false);
    const elapsed = Date.now() - lastSyncTimeRef.current;
    if (elapsed >= 150) {
      lastSyncTimeRef.current = Date.now();
      setRevision((r) => r + 1);
      return;
    }
    if (syncTimerRef.current === null) {
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        lastSyncTimeRef.current = Date.now();
        paintDisplayAndComposite(true);
      }, 150 - elapsed);
    }
  }, [paintDisplayAndComposite]);

  useEffect(() => {
    let loadedAny = false;
    const regions = getUVRegions(templateType);
    const alreadySeeded = seededGroupsRef.current[templateGroup];

    layers.forEach((layer, idx) => {
      const lc = getOrCreateLayerCanvas(layer.id, templateGroup);
      const ctx = lc.getContext('2d')!;
      if (layer.dataUrl) {
        const img = new Image();
        img.onload = () => {
          // Only sync dataUrls matching this template group's native canvas dimensions
          if (img.naturalWidth !== canvasW || img.naturalHeight !== canvasH) return;
          if (activeGroupRef.current !== templateGroup) return;
          ctx.clearRect(0, 0, canvasW, canvasH);
          ctx.drawImage(img, 0, 0, canvasW, canvasH);
          renderComposite();
        };
        img.src = layer.dataUrl;
        loadedAny = true;
      } else if (!alreadySeeded && idx === 0) {
        if (templateGroup === 'tshirt') {
          ctx.fillStyle = '#090B0E';
          ctx.fillRect(0, 0, canvasW, canvasH);
        } else {
          ctx.fillStyle = '#1E2330';
          for (const r of regions) {
            ctx.fillRect(r.x, r.y, r.w, r.h);
          }
          ctx.fillStyle = '#11141C';
          const torsoUp = regions.find((r) => r.id.includes('up') && r.group === 'torso');
          if (torsoUp) ctx.fillRect(torsoUp.x, torsoUp.y, torsoUp.w, torsoUp.h);
        }
        loadedAny = true;
      } else if (!alreadySeeded && idx === 1) {
        if (templateGroup === 'tshirt') {
          const presetImg = new Image();
          presetImg.onload = () => {
            if (tshirtSeedCancelledRef.current || activeGroupRef.current !== 'tshirt') return;
            const rect = computeBoxedTemplateDrawRect(presetImg.width, presetImg.height, canvasW, 'contain');
            ctx.clearRect(0, 0, canvasW, canvasH);
            ctx.drawImage(presetImg, rect.dx, rect.dy, rect.dw, rect.dh);
            renderComposite();
          };
          presetImg.src = CLASSIC_TSHIRT_BOX_PRESET_URL;
        } else {
          const torsoFront = regions.find((r) => r.face === 'front' && r.group === 'torso');
          if (torsoFront) {
            ctx.fillStyle = '#E58E26';
            ctx.fillRect(torsoFront.x + 16, torsoFront.y + 38, torsoFront.w - 32, 10);
            ctx.fillStyle = '#F1F3F5';
            ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('ATELIER', torsoFront.x + torsoFront.w / 2, torsoFront.y + 68);
          }
        }
        loadedAny = true;
      }
    });

    if (!alreadySeeded && loadedAny) {
      seededGroupsRef.current[templateGroup] = true;
    }
    renderComposite();
  }, [layers, canvasW, canvasH, templateType, templateGroup, getOrCreateLayerCanvas, renderComposite]);

  const activeLayer = layers.find((l) => l.id === activeLayerId);
  const canEditActive = canEditLayer(activeLayer, currentUserId);

  const importImageIntoTShirtBox = useCallback(
    (imgSrc: string, label: string, clearLayerFirst = true) => {
      const targetLayer =
        activeLayer && canEditLayer(activeLayer, currentUserId)
          ? activeLayer
          : layers.find((l) => canEditLayer(l, currentUserId));

      if (!targetLayer) {
        setStatusNote(
          activeLayer?.lockedByName
            ? `Layer locked by ${activeLayer.lockedByName}.`
            : 'Unlock or add a layer first.'
        );
        return;
      }

      tshirtSeedCancelledRef.current = true;
      const lc = getOrCreateLayerCanvas(targetLayer.id, 'tshirt');
      const ctx = lc.getContext('2d')!;
      undoStackRef.current.tshirt = pushBoundedHistory(
        undoStackRef.current.tshirt,
        { layerId: targetLayer.id, dataUrl: compressCanvasForSync(lc, liteMode, true) },
        maxUndoSteps
      );
      redoStackRef.current.tshirt = [];

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (clearLayerFirst) {
          ctx.clearRect(0, 0, 512, 512);
        }
        const rect = computeBoxedTemplateDrawRect(img.width, img.height, 512, 'contain');
        ctx.save();
        ctx.drawImage(img, rect.dx, rect.dy, rect.dw, rect.dh);
        ctx.restore();

        const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
        onLayerDataSync(targetLayer.id, syncDataUrl);
        onLayersChange(layers.map((l) => (l.id === targetLayer.id ? { ...l, dataUrl: syncDataUrl } : l)));
        renderComposite();
        if (onCompositeSnapshot && compositeCanvasRef.current) {
          onCompositeSnapshot(compressCanvasForSync(compositeCanvasRef.current, true, false), true);
        }
        setStatusNote(`Imported "${label}" into 512×512 T-Shirt box.`);
      };
      img.onerror = () => {
        setStatusNote('Failed to read image. Use PNG, JPG, WebP, or SVG.');
      };
      img.src = imgSrc;
    },
    [
      activeLayer,
      currentUserId,
      layers,
      getOrCreateLayerCanvas,
      liteMode,
      maxUndoSteps,
      onLayerDataSync,
      onLayersChange,
      renderComposite,
      onCompositeSnapshot,
    ]
  );

  const handleImportTShirtFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusNote('Unsupported file. Please choose a PNG, JPG, WebP, or SVG template.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importImageIntoTShirtBox(reader.result, file.name, true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBlankTShirtBox = () => {
    const targetLayer =
      activeLayer && canEditLayer(activeLayer, currentUserId)
        ? activeLayer
        : layers[layers.length - 1];
    if (!targetLayer) return;
    tshirtSeedCancelledRef.current = true;
    const lc = getOrCreateLayerCanvas(targetLayer.id, 'tshirt');
    const ctx = lc.getContext('2d')!;
    undoStackRef.current.tshirt = pushBoundedHistory(
      undoStackRef.current.tshirt,
      { layerId: targetLayer.id, dataUrl: compressCanvasForSync(lc, liteMode, true) },
      maxUndoSteps
    );
    redoStackRef.current.tshirt = [];

    if (layers[0]?.id === targetLayer.id) {
      ctx.fillStyle = '#090B0E';
      ctx.fillRect(0, 0, 512, 512);
    } else {
      ctx.clearRect(0, 0, 512, 512);
    }

    const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
    onLayerDataSync(targetLayer.id, syncDataUrl);
    onLayersChange(layers.map((l) => (l.id === targetLayer.id ? { ...l, dataUrl: syncDataUrl } : l)));
    renderComposite();
    if (onCompositeSnapshot && compositeCanvasRef.current) {
      onCompositeSnapshot(compressCanvasForSync(compositeCanvasRef.current, true, false), true);
    }
    setStatusNote(`Cleared "${targetLayer.name}" to a blank 512×512 T-Shirt box.`);
  };

  const stampImageOntoActiveLayer = useCallback(
    (imgUrl: string, dropX?: number, dropY?: number) => {
      if (!activeLayer || !canEditLayer(activeLayer, currentUserId)) {
        setStatusNote(
          activeLayer?.lockedByName
            ? `Layer locked by ${activeLayer.lockedByName}.`
            : 'Select an unlocked layer first.'
        );
        return;
      }

      if (templateGroup === 'tshirt') {
        tshirtSeedCancelledRef.current = true;
      }

      const lc = getOrCreateLayerCanvas(activeLayer.id);
      const ctx = lc.getContext('2d')!;
      undoStackRef.current[templateGroup] = pushBoundedHistory(
        undoStackRef.current[templateGroup],
        { layerId: activeLayer.id, dataUrl: compressCanvasForSync(lc, liteMode, true) },
        maxUndoSteps
      );

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (templateGroup === 'tshirt' && dropX === undefined && dropY === undefined) {
          const rect = computeBoxedTemplateDrawRect(img.width, img.height, 384, 'contain');
          ctx.save();
          ctx.globalAlpha = opacity;
          ctx.drawImage(img, 64 + rect.dx, 64 + rect.dy, rect.dw, rect.dh);
          ctx.restore();
        } else {
          const torsoFront = uvRegions.find((r) => r.face === 'front' && r.group === 'torso');
          const targetW =
            templateGroup === 'tshirt' ? 220 : torsoFront ? Math.min(torsoFront.w - 12, 112) : 160;
          const aspect = img.width / Math.max(img.height, 1);
          const targetH = targetW / Math.max(aspect, 0.2);

          const cx =
            dropX !== undefined
              ? dropX - targetW / 2
              : torsoFront
                ? torsoFront.x + (torsoFront.w - targetW) / 2
                : (canvasW - targetW) / 2;
          const cy =
            dropY !== undefined
              ? dropY - targetH / 2
              : torsoFront
                ? torsoFront.y + (torsoFront.h - targetH) / 2
                : (canvasH - targetH) / 2;

          ctx.save();
          ctx.globalAlpha = opacity;
          ctx.drawImage(img, cx, cy, targetW, targetH);
          ctx.restore();
        }

        const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
        onLayerDataSync(activeLayer.id, syncDataUrl);
        onLayersChange(layers.map((l) => (l.id === activeLayer.id ? { ...l, dataUrl: syncDataUrl } : l)));
        renderComposite();
        if (onCompositeSnapshot && compositeCanvasRef.current) {
          onCompositeSnapshot(compressCanvasForSync(compositeCanvasRef.current, true, false), true);
        }
        setStatusNote(`Stamped graphic onto "${activeLayer.name}".`);
      };
      img.src = imgUrl;
    },
    [
      activeLayer,
      currentUserId,
      templateGroup,
      getOrCreateLayerCanvas,
      uvRegions,
      canvasW,
      canvasH,
      opacity,
      liteMode,
      maxUndoSteps,
      onLayerDataSync,
      onLayersChange,
      layers,
      renderComposite,
      onCompositeSnapshot,
    ]
  );

  useEffect(() => {
    if (pendingImageStamp?.url) {
      stampImageOntoActiveLayer(pendingImageStamp.url);
      onConsumePendingStamp();
    }
  }, [pendingImageStamp, stampImageOntoActiveLayer, onConsumePendingStamp]);

  const clientToCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(rect.width, 1)) * canvasW;
    const y = ((clientY - rect.top) / Math.max(rect.height, 1)) * canvasH;
    return { x, y };
  };

  const commitActiveLayer = (layerId: string) => {
    const lc = getOrCreateLayerCanvas(layerId);
    const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
    onLayerDataSync(layerId, syncDataUrl);
    onLayersChange(layers.map((l) => (l.id === layerId ? { ...l, dataUrl: syncDataUrl } : l)));
    renderComposite();
    if (onCompositeSnapshot && compositeCanvasRef.current) {
      onCompositeSnapshot(compressCanvasForSync(compositeCanvasRef.current, true, false), true);
    }
  };

  const drawStrokeSegment = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    isEraser: boolean
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color;
    }
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  const beginStrokeAt = (x: number, y: number) => {
    if (tool === 'eyedropper') {
      const comp = compositeCanvasRef.current;
      if (comp) {
        const px = comp.getContext('2d')!.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
        if (px[3] > 0) {
          const hex =
            '#' +
            [px[0], px[1], px[2]]
              .map((v) => v.toString(16).padStart(2, '0'))
              .join('');
          setColor(hex);
          setTool('brush');
          setStatusNote(`Sampled color ${hex.toUpperCase()}`);
        }
      }
      return;
    }

    if (!activeLayer || !canEditActive) {
      setStatusNote(
        activeLayer?.lockedByName
          ? `Layer "${activeLayer.name}" is locked by ${activeLayer.lockedByName}.`
          : 'Unlock or add a layer to draw.'
      );
      return;
    }

    if (templateGroup === 'tshirt') {
      tshirtSeedCancelledRef.current = true;
    }
    const lc = getOrCreateLayerCanvas(activeLayer.id);
    const ctx = lc.getContext('2d')!;
    undoStackRef.current[templateGroup] = pushBoundedHistory(
      undoStackRef.current[templateGroup],
      { layerId: activeLayer.id, dataUrl: compressCanvasForSync(lc, liteMode, true) },
      maxUndoSteps
    );
    redoStackRef.current[templateGroup] = [];

    if (tool === 'fill') {
      floodFillCanvas(ctx, x, y, color, opacity);
      if (symmetry) {
        const m = computeSymmetricPoint(x, y, templateType);
        floodFillCanvas(ctx, m.x, m.y, color, opacity);
      }
      commitActiveLayer(activeLayer.id);
      return;
    }

    if (tool === 'text') {
      const label = textInput.trim() || 'ATELIER';
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.max(12, brushSize * 2)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y);
      ctx.restore();
      commitActiveLayer(activeLayer.id);
      return;
    }

    drawStateRef.current = {
      drawing: true,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      snapshot:
        tool === 'line' || tool === 'rect' || tool === 'circle'
          ? ctx.getImageData(0, 0, canvasW, canvasH)
          : null,
    };

    if (tool === 'brush' || tool === 'eraser') {
      drawStrokeSegment(ctx, x, y, x + 0.01, y + 0.01, tool === 'eraser');
      if (symmetry) {
        const m = computeSymmetricPoint(x, y, templateType);
        drawStrokeSegment(ctx, m.x, m.y, m.x + 0.01, m.y + 0.01, tool === 'eraser');
      }
      scheduleDebouncedComposite();
    }
  };

  const moveStrokeTo = (x: number, y: number) => {
    onCursorMove(x, y);

    if (!drawStateRef.current.drawing || !activeLayer || !canEditActive) return;

    const lc = getOrCreateLayerCanvas(activeLayer.id);
    const ctx = lc.getContext('2d')!;
    const st = drawStateRef.current;

    if (tool === 'brush' || tool === 'eraser') {
      drawStrokeSegment(ctx, st.lastX, st.lastY, x, y, tool === 'eraser');
      if (symmetry) {
        const m0 = computeSymmetricPoint(st.lastX, st.lastY, templateType);
        const m1 = computeSymmetricPoint(x, y, templateType);
        drawStrokeSegment(ctx, m0.x, m0.y, m1.x, m1.y, tool === 'eraser');
      }
      st.lastX = x;
      st.lastY = y;
      scheduleDebouncedComposite();
      return;
    }

    if (st.snapshot && (tool === 'line' || tool === 'rect' || tool === 'circle')) {
      ctx.putImageData(st.snapshot, 0, 0);
      const drawShape = (ax: number, ay: number, bx: number, by: number) => {
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = Math.max(2, Math.round(brushSize / 2));
        if (tool === 'line') {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        } else if (tool === 'rect') {
          ctx.strokeRect(
            Math.min(ax, bx),
            Math.min(ay, by),
            Math.abs(bx - ax),
            Math.abs(by - ay)
          );
        } else if (tool === 'circle') {
          const rx = Math.abs(bx - ax) / 2;
          const ry = Math.abs(by - ay) / 2;
          ctx.beginPath();
          ctx.ellipse(
            Math.min(ax, bx) + rx,
            Math.min(ay, by) + ry,
            Math.max(1, rx),
            Math.max(1, ry),
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }
        ctx.restore();
      };

      drawShape(st.startX, st.startY, x, y);
      if (symmetry) {
        const m0 = computeSymmetricPoint(st.startX, st.startY, templateType);
        const m1 = computeSymmetricPoint(x, y, templateType);
        drawShape(m0.x, m0.y, m1.x, m1.y);
      }
      scheduleDebouncedComposite();
    }
  };

  const endStroke = () => {
    if (!drawStateRef.current.drawing || !activeLayer) return;
    drawStateRef.current.drawing = false;
    drawStateRef.current.snapshot = null;
    commitActiveLayer(activeLayer.id);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = clientToCanvasCoords(e.clientX, e.clientY);
    beginStrokeAt(pt.x, pt.y);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = clientToCanvasCoords(e.clientX, e.clientY);
    moveStrokeTo(pt.x, pt.y);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    const pt = clientToCanvasCoords(t.clientX, t.clientY);
    beginStrokeAt(pt.x, pt.y);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    const pt = clientToCanvasCoords(t.clientX, t.clientY);
    moveStrokeTo(pt.x, pt.y);
  };

  const handleUndo = () => {
    const prev = undoStackRef.current[templateGroup].pop();
    if (!prev) return;
    const lc = getOrCreateLayerCanvas(prev.layerId);
    redoStackRef.current[templateGroup] = pushBoundedHistory(
      redoStackRef.current[templateGroup],
      { layerId: prev.layerId, dataUrl: compressCanvasForSync(lc, liteMode, true) },
      maxUndoSteps
    );
    const img = new Image();
    img.onload = () => {
      const ctx = lc.getContext('2d')!;
      ctx.clearRect(0, 0, canvasW, canvasH);
      ctx.drawImage(img, 0, 0, canvasW, canvasH);
      commitActiveLayer(prev.layerId);
    };
    img.src = prev.dataUrl;
  };

  const handleRedo = () => {
    const next = redoStackRef.current[templateGroup].pop();
    if (!next) return;
    const lc = getOrCreateLayerCanvas(next.layerId);
    undoStackRef.current[templateGroup] = pushBoundedHistory(
      undoStackRef.current[templateGroup],
      { layerId: next.layerId, dataUrl: compressCanvasForSync(lc, liteMode, true) },
      maxUndoSteps
    );
    const img = new Image();
    img.onload = () => {
      const ctx = lc.getContext('2d')!;
      ctx.clearRect(0, 0, canvasW, canvasH);
      ctx.drawImage(img, 0, 0, canvasW, canvasH);
      commitActiveLayer(next.layerId);
    };
    img.src = next.dataUrl;
  };

  const handleAddLayer = () => {
    const newLayer: CanvasLayer = {
      id: `layer-${Date.now().toString(36)}`,
      name: `Layer ${layers.length + 1}`,
      visible: true,
      opacity: 1,
      lockedByUserId: null,
      lockedByName: null,
      dataUrl: '',
    };
    getOrCreateLayerCanvas(newLayer.id);
    onLayersChange([...layers, newLayer]);
    setActiveLayerId(newLayer.id);
  };

  const handleDuplicateLayer = (layer: CanvasLayer) => {
    const src = getOrCreateLayerCanvas(layer.id);
    const copyId = `layer-${Date.now().toString(36)}`;
    const dest = getOrCreateLayerCanvas(copyId);
    dest.getContext('2d')!.drawImage(src, 0, 0);
    const dataUrl = compressCanvasForSync(dest, liteMode, true);
    const copy: CanvasLayer = {
      ...layer,
      id: copyId,
      name: `${layer.name} Copy`,
      lockedByUserId: null,
      lockedByName: null,
      dataUrl,
    };
    onLayersChange([...layers, copy]);
    setActiveLayerId(copyId);
  };

  const handleDeleteLayer = (layerId: string) => {
    if (layers.length <= 1) return;
    layerCanvasesRef.current.delete(`classic:${layerId}`);
    layerCanvasesRef.current.delete(`tshirt:${layerId}`);
    const next = layers.filter((l) => l.id !== layerId);
    onLayersChange(next);
  };

  const moveLayer = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= layers.length) return;
    const copy = [...layers];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onLayersChange(copy);
  };

  const handleExportPNG = () => {
    const comp = compositeCanvasRef.current;
    if (!comp) return;
    const link = document.createElement('a');
    link.download = `atelierblox_${templateType}_${canvasW}x${canvasH}.png`;
    link.href = comp.toDataURL('image/png');
    link.click();
    setStatusNote(`Exported ${canvasW}×${canvasH} lossless Roblox PNG.`);
  };

  useImperativeHandle(
    ref,
    () => ({
      drawShape: ({ layerId, shape, color: shapeColor, x, y, width, height, text }) => {
        const target =
          layers.find((l) => l.id === layerId) ||
          layers.find((l) => l.name.toLowerCase() === layerId.toLowerCase()) ||
          layers.find((l) => l.id === activeLayerId) ||
          layers[layers.length - 1];

        const resolvedId = target?.id || layerId;
        const resolvedName = target?.name || 'Active Layer';
        setActiveLayerId(resolvedId);

        const lc = getOrCreateLayerCanvas(resolvedId);
        const ctx = lc.getContext('2d')!;
        drawMcpShapeOnContext(ctx, shape, shapeColor, x, y, width, height, text);

        const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
        onLayerDataSync(resolvedId, syncDataUrl);
        if (target) {
          onLayersChange(
            layers.map((l) => (l.id === resolvedId ? { ...l, dataUrl: syncDataUrl } : l))
          );
        }
        renderComposite();
        const compositeDataUrl = compositeCanvasRef.current
          ? compressCanvasForSync(compositeCanvasRef.current, true, false)
          : syncDataUrl;
        if (onCompositeSnapshot && compositeCanvasRef.current) {
          onCompositeSnapshot(compositeDataUrl, true);
        }
        const bodyPart = detectBodyPartFromUV(x + width / 2, y + height / 2, templateType);
        setStatusNote(`MCP Agent drew ${shape} on ${bodyPart}`);
        return {
          ok: true,
          bodyPart,
          layerId: resolvedId,
          layerName: resolvedName,
          dataUrl: syncDataUrl,
          compositeDataUrl,
        };
      },
      applyImage: async ({ layerId, imageUrl, x, y, scale }) => {
        const check = validateSafeImageUrl(imageUrl);
        if (!check.ok) {
          return { ok: false, bodyPart: 'Torso', layerId, error: check.error };
        }
        const target =
          layers.find((l) => l.id === layerId) ||
          layers.find((l) => l.name.toLowerCase() === layerId.toLowerCase()) ||
          layers.find((l) => l.id === activeLayerId) ||
          layers[layers.length - 1];
        const resolvedId = target?.id || layerId;
        setActiveLayerId(resolvedId);

        return new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const lc = getOrCreateLayerCanvas(resolvedId);
            const ctx = lc.getContext('2d')!;
            const clampedScale = Math.max(0.15, Math.min(2.5, scale || 0.75));
            const targetW = Math.round(112 * clampedScale);
            const aspect = img.width / Math.max(img.height, 1);
            const targetH = Math.round(targetW / Math.max(aspect, 0.25));
            ctx.save();
            ctx.drawImage(img, x - targetW / 2, y - targetH / 2, targetW, targetH);
            ctx.restore();

            const syncDataUrl = compressCanvasForSync(lc, liteMode, true);
            onLayerDataSync(resolvedId, syncDataUrl);
            if (target) {
              onLayersChange(
                layers.map((l) => (l.id === resolvedId ? { ...l, dataUrl: syncDataUrl } : l))
              );
            }
            renderComposite();
            const compositeDataUrl = compositeCanvasRef.current
              ? compressCanvasForSync(compositeCanvasRef.current, true, false)
              : syncDataUrl;
            if (onCompositeSnapshot && compositeCanvasRef.current) {
              onCompositeSnapshot(compositeDataUrl, true);
            }
            const bodyPart = detectBodyPartFromUV(x, y, templateType);
            setStatusNote(`MCP Agent stamped graphic on ${bodyPart}`);
            resolve({ ok: true, bodyPart, layerId: resolvedId, compositeDataUrl });
          };
          img.onerror = () => {
            resolve({
              ok: false,
              bodyPart: detectBodyPartFromUV(x, y, templateType),
              layerId: resolvedId,
              error: 'Image failed to load cleanly onto UV canvas.',
            });
          };
          img.src = check.normalized;
        });
      },
      exportPng: () => {
        handleExportPNG();
        return {
          ok: true,
          width: canvasW,
          height: canvasH,
          filename: `atelierblox_${templateType}_${canvasW}x${canvasH}.png`,
        };
      },
      captureCompositeDataUrl: () => {
        if (!compositeCanvasRef.current) return '';
        return compressCanvasForSync(compositeCanvasRef.current, true, false);
      },
    }),
    [
      layers,
      activeLayerId,
      getOrCreateLayerCanvas,
      liteMode,
      onLayerDataSync,
      onLayersChange,
      renderComposite,
      onCompositeSnapshot,
      templateType,
      canvasW,
      canvasH,
    ]
  );

  const handleCanvasDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          if (templateGroup === 'tshirt') {
            importImageIntoTShirtBox(reader.result, droppedFile.name, true);
          } else {
            const pt = clientToCanvasCoords(e.clientX, e.clientY);
            stampImageOntoActiveLayer(reader.result, pt.x, pt.y);
          }
        }
      };
      reader.readAsDataURL(droppedFile);
      return;
    }
    const droppedUrl =
      e.dataTransfer.getData('application/x-atelier-image') ||
      e.dataTransfer.getData('text/uri-list') ||
      e.dataTransfer.getData('text/plain');
    if (droppedUrl) {
      const pt = clientToCanvasCoords(e.clientX, e.clientY);
      stampImageOntoActiveLayer(droppedUrl, pt.x, pt.y);
    }
  };

  const TOOLS: Array<{ id: Tool2D; label: string; icon: React.ReactNode }> = [
    { id: 'brush', label: 'Brush', icon: <Brush className="w-4 h-4" /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    { id: 'line', label: 'Line', icon: <Minus className="w-4 h-4" /> },
    { id: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
    { id: 'circle', label: 'Ellipse', icon: <Circle className="w-4 h-4" /> },
    { id: 'fill', label: 'Fill', icon: <PaintBucket className="w-4 h-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
    { id: 'eyedropper', label: 'Eyedropper', icon: <Pipette className="w-4 h-4" /> },
  ];

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-0 lg:overflow-hidden bg-[#0E1015]">
      {/* Left Tool Rail */}
      <aside className="w-full lg:w-56 shrink-0 border-b lg:border-b-0 lg:border-r border-white/8 bg-[#12141B] flex flex-col overflow-y-auto legacy-scroll-touch p-3 gap-4">
        {/* Template Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[#9CA3AF]">Template Type</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0C0D10] border border-white/6">
            {(
              [
                { id: 'shirt', label: 'Shirt' },
                { id: 'pants', label: 'Pants' },
                { id: 'tshirt', label: 'T-Shirt' },
              ] as Array<{ id: ClothingTemplateType; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTemplateType(t.id)}
                className={`min-h-[36px] px-2 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  templateType === t.id
                    ? 'bg-[#E58E26] text-[#0C0D10] font-semibold'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-mono text-[#6B7280] whitespace-nowrap">
            {templateType === 'tshirt'
              ? `${canvasW}×${canvasH} px · Boxed 1:1`
              : `${canvasW}×${canvasH} px · Roblox Classic`}
          </div>

          {templateType === 'tshirt' && (
            <div className="pt-1.5 space-y-1.5">
              <input
                ref={tshirtFileInputRef}
                data-testid="import-tshirt-template-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleImportTShirtFile}
                className="hidden"
              />
              <button
                type="button"
                data-testid="import-tshirt-template-btn"
                onClick={() => tshirtFileInputRef.current?.click()}
                className="w-full min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-[#E58E26]/60 bg-[#E58E26]/15 hover:bg-[#E58E26]/25 text-xs font-semibold text-[#FCD34D] transition-colors"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Import T-Shirt Template</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="blank-tshirt-box-btn"
                  onClick={handleBlankTShirtBox}
                  className="min-h-[32px] px-2 py-1 rounded border border-white/10 bg-[#181B22] hover:bg-[#222632] text-[11px] font-medium text-[#D1D5DB] transition-colors"
                >
                  Blank Box
                </button>
                <button
                  type="button"
                  data-testid="starter-tshirt-box-btn"
                  onClick={() =>
                    importImageIntoTShirtBox(
                      CLASSIC_TSHIRT_BOX_PRESET_URL,
                      'Starter T-Shirt Box',
                      true
                    )
                  }
                  className="min-h-[32px] inline-flex items-center justify-center gap-1 px-2 py-1 rounded border border-white/10 bg-[#181B22] hover:bg-[#222632] text-[11px] font-medium text-[#D1D5DB] transition-colors"
                >
                  <Sparkles className="w-3 h-3 text-[#E58E26]" />
                  <span>Starter Box</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawing Tools Grid */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[#9CA3AF]">Tools</span>
          <div className="grid grid-cols-4 gap-1.5">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                title={t.label}
                aria-label={t.label}
                onClick={() => setTool(t.id)}
                className={`flex items-center justify-center min-h-[40px] rounded-lg border transition-colors ${
                  tool === t.id
                    ? 'bg-[#E58E26]/20 border-[#E58E26] text-[#F59E0B]'
                    : 'bg-[#181B22] border-white/6 text-[#C4C9D4] hover:text-white hover:border-white/20'
                }`}
              >
                {t.icon}
              </button>
            ))}
          </div>
        </div>

        {/* Text Stamp Input */}
        {tool === 'text' && (
          <div className="space-y-1.5">
            <label htmlFor="tool-text-stamp" className="text-xs font-medium text-[#9CA3AF]">
              Text Stamp
            </label>
            <input
              id="tool-text-stamp"
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              maxLength={24}
              className="w-full rounded-lg bg-[#181B22] border border-white/10 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#E58E26]"
            />
          </div>
        )}

        {/* Color Picker & Swatches */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="color-2d-picker" className="text-xs font-medium text-[#9CA3AF]">
              Color
            </label>
            <span className="text-[11px] font-mono text-[#C4C9D4]">{color.toUpperCase()}</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="color-2d-picker"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-10 h-9 rounded cursor-pointer bg-transparent border border-white/15"
            />
            <div className="grid grid-cols-5 gap-1.5 flex-1">
              {SWATCH_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  onClick={() => setColor(swatch)}
                  className={`h-5 rounded-sm border ${
                    color.toLowerCase() === swatch.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-white/15'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Size & Opacity */}
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-[#9CA3AF]">Brush Size</span>
              <span className="font-mono text-[#E5E7EB]">{brushSize}px</span>
            </div>
            <input
              type="range"
              aria-label="Brush size"
              min={1}
              max={48}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full accent-[#E58E26]"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-[#9CA3AF]">Opacity</span>
              <span className="font-mono text-[#E5E7EB]">{Math.round(opacity * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label="Brush opacity"
              min={10}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(e) => setOpacity(Number(e.target.value) / 100)}
              className="w-full accent-[#E58E26]"
            />
          </div>
        </div>

        {/* Canvas Toggles */}
        <div className="space-y-1.5 pt-1 border-t border-white/8">
          <button
            type="button"
            onClick={() => setSymmetry((s) => !s)}
            className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              symmetry
                ? 'bg-[#3B82F6]/15 border-[#3B82F6]/50 text-[#93C5FD]'
                : 'bg-[#181B22] border-white/8 text-[#9CA3AF] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2">
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <span>Symmetry</span>
            </span>
            <span>{symmetry ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowUVGuides((g) => !g)}
            className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              showUVGuides
                ? 'bg-[#1D222D] border-white/15 text-white'
                : 'bg-[#181B22] border-white/8 text-[#9CA3AF] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2">
              <Grid className="w-3.5 h-3.5" />
              <span>UV Template Guides</span>
            </span>
            <span>{showUVGuides ? 'On' : 'Off'}</span>
          </button>
        </div>

        {/* History & Export */}
        <div className="mt-auto space-y-2 pt-2 border-t border-white/8">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              className="min-h-[40px] flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/8 text-xs font-medium text-[#D1D5DB]"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              className="min-h-[40px] flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/8 text-xs font-medium text-[#D1D5DB]"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
          </div>
          <div className="text-[10px] font-mono text-[#6B7280] text-center">
            History limit: {maxUndoSteps} actions
          </div>
          <button
            type="button"
            onClick={handleExportPNG}
            className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Roblox PNG</span>
          </button>
        </div>
      </aside>

      {/* Center 585x559 UV Canvas Area */}
      <div className="flex-1 min-w-0 flex flex-col items-center justify-center p-3 sm:p-4 overflow-auto relative">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 w-full mb-2 text-xs text-[#9CA3AF] ${
            templateType === 'tshirt' ? 'max-w-[460px]' : 'max-w-[540px]'
          }`}
        >
          <span className="truncate">
            Active Layer: <strong className="text-white">{activeLayer?.name || 'None'}</strong>
            {activeLayer?.lockedByUserId && (
              <span className="ml-2 text-[#F59E0B]">
                (Locked by {activeLayer.lockedByName})
              </span>
            )}
          </span>
          <span className="font-mono text-[11px] truncate">
            {statusNote || 'Paint with mouse or touch'}
          </span>
        </div>

        <div
          data-testid="studio-canvas-box"
          className={`relative shadow-2xl overflow-hidden max-w-full ${
            templateType === 'tshirt'
              ? 'rounded-none border-2 border-[#E58E26]/65 bg-[#090B0E] w-[min(460px,100%)] aspect-square'
              : 'rounded-xl border border-white/12 canvas-checkerboard'
          }`}
        >
          <canvas
            ref={displayCanvasRef}
            data-testid="studio-2d-canvas"
            width={canvasW}
            height={canvasH}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={endStroke}
            onMouseLeave={endStroke}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={endStroke}
            onTouchCancel={endStroke}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleCanvasDrop}
            className={`block cursor-crosshair touch-none-canvas ${
              templateType === 'tshirt'
                ? 'w-full h-full max-h-[calc(100vh-175px)]'
                : 'max-w-full max-h-[calc(100vh-175px)] w-auto h-auto'
            }`}
            style={{ aspectRatio: `${canvasW} / ${canvasH}` }}
          />

          {/* Live Multiplayer Remote Cursors */}
          {remoteCursors
            .filter((c) => c.mode === '2d')
            .map((cursor) => (
              <div
                key={cursor.userId}
                className="pointer-events-none absolute z-20 flex items-start gap-1 transition-transform duration-75"
                style={{
                  left: `${(cursor.x / canvasW) * 100}%`,
                  top: `${(cursor.y / canvasH) * 100}%`,
                }}
              >
                <svg viewBox="0 0 18 18" className="w-4 h-4 drop-shadow" style={{ color: cursor.color }}>
                  <path fill="currentColor" d="M1 1l6 15 2.5-5.5L15 8z" />
                </svg>
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-white shadow whitespace-nowrap"
                  style={{ backgroundColor: cursor.color }}
                >
                  <span>{cursor.displayName}</span>
                  {cursor.verifiedCreator && <VerifiedCreatorBadge size="xs" />}
                </span>
              </div>
            ))}

          {/* Animated External / Simulator MCP AI Agent Cursor */}
          {mcpAgentCursor?.active && (() => {
            const xPct = Math.max(4, Math.min(92, (mcpAgentCursor.x / canvasW) * 100));
            const yPct = Math.max(4, Math.min(92, (mcpAgentCursor.y / canvasH) * 100));
            const flipLeft = xPct > 52;
            return (
              <div
                data-testid="mcp-2d-agent-cursor"
                className="pointer-events-none absolute z-30 transition-all duration-300 ease-out"
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
              >
                <span className="relative flex items-center justify-center">
                  <span className="absolute w-6 h-6 rounded-full bg-emerald-400/25 animate-ping" />
                  <svg viewBox="0 0 20 20" className="w-4 h-4 text-emerald-400 drop-shadow relative">
                    <path fill="currentColor" d="M2 2l6 16 2.6-5.6L16 10z" />
                  </svg>
                </span>
                <span
                  className={`absolute top-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0C0D10]/95 border border-emerald-400/60 text-[10px] font-mono font-semibold text-emerald-300 shadow-lg whitespace-nowrap ${
                    flipLeft ? 'right-full mr-1.5' : 'left-full ml-1.5'
                  }`}
                >
                  <span>{mcpAgentCursor.agentName}</span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="text-[#F59E0B]">{mcpAgentCursor.bodyPart}</span>
                </span>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Right Split: Live 3D Mannequin + Layers */}
      <div className="w-full lg:w-72 xl:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-white/8 bg-[#12141B] flex flex-col min-h-[420px] lg:min-h-0">
        {/* Live 3D R6/R15 Mannequin Preview */}
        <div className="h-[46%] min-h-[240px] flex flex-col border-b border-white/8">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-[#151821]">
            <span className="text-xs font-semibold text-white">Live 3D Mannequin</span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded bg-[#0C0D10] p-0.5 border border-white/8">
                {(['R6', 'R15'] as MannequinRig[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRig(r)}
                    className={`min-h-[30px] px-2 py-0.5 rounded text-[11px] font-mono font-medium transition-colors ${
                      rig === r ? 'bg-[#E58E26] text-[#0C0D10]' : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                type="button"
                title="Toggle turntable rotation"
                aria-label="Toggle turntable rotation"
                onClick={() => setAutoTurn((t) => !t)}
                className={`min-h-[30px] min-w-[30px] inline-flex items-center justify-center p-1 rounded border text-xs transition-colors ${
                  autoTurn
                    ? 'bg-[#E58E26]/20 border-[#E58E26] text-[#F59E0B]'
                    : 'bg-[#181B22] border-white/8 text-[#9CA3AF] hover:text-white'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 relative">
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-xs text-[#9CA3AF] bg-[#111318]">
                  Loading 3D preview...
                </div>
              }
            >
              <MannequinPreview3D
                rig={rig}
                templateType={templateType}
                compositeCanvas={compositeCanvasRef.current}
                revision={revision}
                autoTurn={autoTurn}
                liteMode={liteMode}
                mcpPose={mcpPose}
                mcpAgentCursor={mcpAgentCursor}
              />
            </Suspense>
          </div>
        </div>

        {/* Layer Manager */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-[#151821]">
            <span className="text-xs font-semibold text-white">Layers ({layers.length})</span>
            <button
              type="button"
              onClick={handleAddLayer}
              className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#222632] hover:bg-[#2C3140] text-[11px] font-medium text-white transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Add Layer</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto legacy-scroll-touch p-2 space-y-1.5">
            {[...layers].reverse().map((layer) => {
              const idx = layers.findIndex((l) => l.id === layer.id);
              const isSelected = layer.id === activeLayerId;
              const lockedByOther =
                Boolean(layer.lockedByUserId) && layer.lockedByUserId !== currentUserId;
              const lockedByMe = layer.lockedByUserId === currentUserId;

              return (
                <div
                  key={layer.id}
                  className={`rounded-lg border p-2 transition-colors ${
                    isSelected
                      ? 'bg-[#1B1F29] border-[#E58E26]/70'
                      : 'bg-[#161920] border-white/6 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveLayerId(layer.id)}
                      className="flex-1 min-h-[32px] text-left text-xs font-medium text-white truncate"
                    >
                      {layer.name}
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Toggle visibility for ${layer.name}`}
                        onClick={() =>
                          onLayersChange(
                            layers.map((l) =>
                              l.id === layer.id ? { ...l, visible: !l.visible } : l
                            )
                          )
                        }
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-white"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        aria-label={
                          lockedByMe
                            ? `Unlock ${layer.name}`
                            : lockedByOther
                              ? `Locked by ${layer.lockedByName}`
                              : `Lock ${layer.name}`
                        }
                        disabled={lockedByOther}
                        onClick={() => onToggleLayerLock(layer.id)}
                        className={`p-1.5 rounded transition-colors ${
                          lockedByOther
                            ? 'text-[#EF4444] cursor-not-allowed'
                            : lockedByMe
                              ? 'text-[#F59E0B]'
                              : 'text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {layer.lockedByUserId ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={`Duplicate ${layer.name}`}
                        onClick={() => handleDuplicateLayer(layer)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-white"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${layer.name}`}
                        disabled={layers.length <= 1 || lockedByOther}
                        onClick={() => handleDeleteLayer(layer.id)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-[#EF4444] disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {layer.lockedByUserId && (
                    <div className="text-[10px] text-[#F59E0B] mt-1">
                      Locked by {lockedByMe ? 'you' : layer.lockedByName}
                    </div>
                  )}

                  {isSelected && (
                    <div className="mt-2 pt-2 border-t border-white/6 flex items-center gap-2">
                      <span className="text-[10px] text-[#9CA3AF]">Opacity</span>
                      <input
                        type="range"
                        aria-label={`Opacity for ${layer.name}`}
                        min={10}
                        max={100}
                        value={Math.round(layer.opacity * 100)}
                        onChange={(e) =>
                          onLayersChange(
                            layers.map((l) =>
                              l.id === layer.id
                                ? { ...l, opacity: Number(e.target.value) / 100 }
                                : l
                            )
                          )
                        }
                        className="flex-1 accent-[#E58E26] h-1"
                      />
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} up`}
                        disabled={idx === layers.length - 1}
                        onClick={() => moveLayer(idx, 1)}
                        className="p-1 text-[#9CA3AF] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} down`}
                        disabled={idx === 0}
                        onClick={() => moveLayer(idx, -1)}
                        className="p-1 text-[#9CA3AF] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
  }
);
Studio2DCanvas.displayName = 'Studio2DCanvas';
