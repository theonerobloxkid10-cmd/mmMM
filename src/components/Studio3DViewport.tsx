import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Brush,
  Orbit,
  Download,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Eye,
} from 'lucide-react';
import type { FabricPreset, Garment3DType, PBRSettings } from '../types/studio';
import type {
  McpAgentCursorState,
  McpExportFormat,
  McpPoseAnimation,
  McpShapeKind,
} from '../types/mcp';
import {
  applyStudioEnvironment,
  createOnDemandLoop,
  createProceduralFabricTextures,
  createStudioRenderer,
} from '../utils/threeSetup';
import { generateOBJBundle, type ExportMeshEntry } from '../utils/objExporter';
import { compressCanvasForSync } from '../utils/compat';
import { drawMcpShapeOnContext } from '../utils/mcpStudioEngine';

export interface Studio3DViewportHandle {
  drawPattern: (params: {
    shape: McpShapeKind;
    color: string;
    x: number;
    y: number;
    width: number;
    height: number;
    text?: string;
  }) => { ok: boolean };
  applyImage: (url: string) => void;
  setPose: (pose: McpPoseAnimation) => void;
  exportBundle: (format: McpExportFormat) => { ok: boolean; format: McpExportFormat };
}

interface Studio3DViewportProps {
  garment: Garment3DType;
  onChangeGarment: (g: Garment3DType) => void;
  pbr: PBRSettings;
  onChangePbr: (pbr: PBRSettings) => void;
  pendingImageStamp: { url: string; nonce: number } | null;
  onConsumePendingStamp: () => void;
  syncedTextureUrl: string | null;
  onBroadcastTexture: (dataUrl: string) => void;
  liteMode?: boolean;
  mcpAgentCursor?: McpAgentCursorState | null;
  mcpPose?: { name: McpPoseAnimation; nonce: number } | null;
}

const GARMENT_OPTIONS: Array<{ id: Garment3DType; label: string }> = [
  { id: 'hoodie', label: 'Pullover Hoodie' },
  { id: 'jacket', label: 'Techwear Jacket' },
  { id: 'sneakers', label: 'High-Top Sneakers' },
  { id: 'cap', label: 'Structured Cap' },
];

const FABRIC_PRESETS: Array<{ id: FabricPreset; label: string; roughness: number; metalness: number }> = [
  { id: 'cotton_fleece', label: 'Cotton Fleece', roughness: 0.88, metalness: 0.02 },
  { id: 'ripstop_nylon', label: 'Ripstop Nylon', roughness: 0.56, metalness: 0.12 },
  { id: 'brushed_denim', label: 'Brushed Denim', roughness: 0.78, metalness: 0.05 },
  { id: 'patent_leather', label: 'Patent Leather', roughness: 0.24, metalness: 0.28 },
];

function paintDefaultGarmentTexture(tCtx: CanvasRenderingContext2D, texSize: number, baseHex: string) {
  const s = texSize / 1024;
  tCtx.fillStyle = baseHex;
  tCtx.fillRect(0, 0, texSize, texSize);
  tCtx.strokeStyle = 'rgba(255,255,255,0.08)';
  tCtx.lineWidth = Math.max(2, Math.round(4 * s));
  tCtx.setLineDash([Math.max(6, Math.round(12 * s)), Math.max(4, Math.round(8 * s))]);
  tCtx.strokeRect(24 * s, 24 * s, 976 * s, 976 * s);
  tCtx.setLineDash([]);
  tCtx.fillStyle = '#E58E26';
  tCtx.fillRect(360 * s, 420 * s, 304 * s, Math.max(8, Math.round(18 * s)));
  tCtx.fillStyle = '#F1F3F5';
  tCtx.font = `700 ${Math.max(20, Math.round(44 * s))}px "Plus Jakarta Sans", sans-serif`;
  tCtx.textAlign = 'center';
  tCtx.fillText('ATELIERBLOX', 512 * s, 396 * s);
}

/**
 * Builds composite 5-10 part procedural 3D clothing garments so no garment is ever a single primitive.
 */
function buildGarmentGroup(
  garment: Garment3DType,
  primaryMat: THREE.MeshPhysicalMaterial,
  trimMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  disableShadows: boolean,
  liteMode: boolean
): { group: THREE.Group; paintTargets: THREE.Mesh[]; exportMeshes: ExportMeshEntry[] } {
  const group = new THREE.Group();
  const paintTargets: THREE.Mesh[] = [];
  const exportMeshes: ExportMeshEntry[] = [];
  const seg = liteMode ? 14 : 24;
  const subSeg = liteMode ? 12 : 18;

  const registerMesh = (name: string, mesh: THREE.Mesh, paintable: boolean) => {
    mesh.castShadow = !disableShadows;
    mesh.receiveShadow = !disableShadows;
    group.add(mesh);
    exportMeshes.push({ name, mesh });
    if (paintable) paintTargets.push(mesh);
  };

  if (garment === 'hoodie') {
    const bodyGeo = new THREE.CylinderGeometry(0.72, 0.78, 1.48, seg, 2);
    bodyGeo.scale(1.0, 1.0, 0.62);
    const body = new THREE.Mesh(bodyGeo, primaryMat);
    body.position.set(0, 1.42, 0);
    registerMesh('Hoodie_Torso', body, true);

    const yokeGeo = new THREE.SphereGeometry(0.74, seg, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    yokeGeo.scale(1.0, 0.42, 0.62);
    const yoke = new THREE.Mesh(yokeGeo, primaryMat);
    yoke.position.set(0, 2.12, 0);
    registerMesh('Hoodie_Shoulders', yoke, true);

    const collarGeo = new THREE.TorusGeometry(0.32, 0.08, 10, seg);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, trimMat);
    collar.position.set(0, 2.34, 0.02);
    registerMesh('Hoodie_Collar', collar, false);

    const hemGeo = new THREE.CylinderGeometry(0.78, 0.76, 0.22, seg);
    hemGeo.scale(1.0, 1.0, 0.62);
    const hem = new THREE.Mesh(hemGeo, trimMat);
    hem.position.set(0, 0.62, 0);
    registerMesh('Hoodie_Waistband', hem, false);

    const pocketGeo = new THREE.BoxGeometry(0.84, 0.42, 0.14);
    const pocket = new THREE.Mesh(pocketGeo, primaryMat);
    pocket.position.set(0, 1.0, 0.44);
    registerMesh('Hoodie_Pocket', pocket, true);

    [-1, 1].forEach((side) => {
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, subSeg, 10), primaryMat);
      shoulderCap.position.set(side * 0.72, 2.08, 0);
      registerMesh(side < 0 ? 'Hoodie_RightShoulder' : 'Hoodie_LeftShoulder', shoulderCap, true);

      const sleeveGeo = new THREE.CylinderGeometry(0.23, 0.19, 1.24, subSeg);
      const sleeve = new THREE.Mesh(sleeveGeo, primaryMat);
      sleeve.position.set(side * 0.88, 1.54, 0);
      sleeve.rotation.z = side * 0.26;
      registerMesh(side < 0 ? 'Hoodie_RightSleeve' : 'Hoodie_LeftSleeve', sleeve, true);

      const cuffGeo = new THREE.CylinderGeometry(0.19, 0.17, 0.18, subSeg);
      const cuff = new THREE.Mesh(cuffGeo, trimMat);
      cuff.position.set(side * 1.05, 0.96, 0);
      cuff.rotation.z = side * 0.26;
      registerMesh(side < 0 ? 'Hoodie_RightCuff' : 'Hoodie_LeftCuff', cuff, false);
    });

    const hoodGeo = new THREE.SphereGeometry(0.52, subSeg, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
    hoodGeo.scale(0.95, 1.02, 1.08);
    const hood = new THREE.Mesh(hoodGeo, primaryMat);
    hood.position.set(0, 2.48, -0.08);
    hood.rotation.x = -0.32;
    registerMesh('Hoodie_HoodShell', hood, true);

    [-0.14, 0.14].forEach((xOff, i) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), trimMat);
      cord.position.set(xOff, 1.98, 0.48);
      registerMesh(`Hoodie_Drawstring_${i}`, cord, false);

      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 8), metalMat);
      aglet.position.set(xOff, 1.68, 0.48);
      registerMesh(`Hoodie_Aglet_${i}`, aglet, false);
    });
  } else if (garment === 'jacket') {
    const torsoGeo = new THREE.CylinderGeometry(0.76, 0.8, 1.65, seg, 2);
    torsoGeo.scale(1.02, 1.0, 0.65);
    const torso = new THREE.Mesh(torsoGeo, primaryMat);
    torso.position.set(0, 1.48, 0);
    registerMesh('Jacket_Torso', torso, true);

    const collarGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.34, subSeg, 1, true);
    const collar = new THREE.Mesh(collarGeo, trimMat);
    collar.position.set(0, 2.42, 0);
    registerMesh('Jacket_StormCollar', collar, false);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.64, 0.08), trimMat);
    placket.position.set(0, 1.48, 0.51);
    registerMesh('Jacket_Placket', placket, false);

    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), metalMat);
    zipPull.position.set(0, 2.1, 0.56);
    registerMesh('Jacket_ZipPull', zipPull, false);

    [-0.36, 0.36].forEach((xOff, idx) => {
      const chestPocket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.12), primaryMat);
      chestPocket.position.set(xOff, 1.72, 0.48);
      registerMesh(`Jacket_ChestPocket_${idx}`, chestPocket, true);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), metalMat);
      buckle.position.set(xOff, 1.88, 0.55);
      registerMesh(`Jacket_Buckle_${idx}`, buckle, false);
    });

    [-1, 1].forEach((side) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 1.32, subSeg), primaryMat);
      sleeve.position.set(side * 0.96, 1.56, 0);
      sleeve.rotation.z = side * 0.25;
      registerMesh(side < 0 ? 'Jacket_RightSleeve' : 'Jacket_LeftSleeve', sleeve, true);

      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.1, subSeg), metalMat);
      strap.position.set(side * 1.12, 0.98, 0);
      strap.rotation.z = side * 0.25;
      registerMesh(side < 0 ? 'Jacket_RightStrap' : 'Jacket_LeftStrap', strap, false);
    });
  } else if (garment === 'sneakers') {
    [-0.55, 0.55].forEach((xOff, sideIdx) => {
      const prefix = sideIdx === 0 ? 'Sneaker_Right' : 'Sneaker_Left';
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 1.48), trimMat);
      sole.position.set(xOff, 0.24, 0);
      registerMesh(`${prefix}_Midsole`, sole, false);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.98), primaryMat);
      upper.position.set(xOff, 0.72, -0.2);
      registerMesh(`${prefix}_Upper`, upper, true);

      const toeGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.34, subSeg);
      toeGeo.scale(1.0, 1.0, 1.45);
      const toe = new THREE.Mesh(toeGeo, primaryMat);
      toe.position.set(xOff, 0.48, 0.36);
      registerMesh(`${prefix}_ToeBox`, toe, true);

      const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.12), trimMat);
      tongue.position.set(xOff, 1.06, 0.12);
      tongue.rotation.x = -0.25;
      registerMesh(`${prefix}_Tongue`, tongue, false);

      [0.64, 0.82, 1.0].forEach((ey, eIdx) => {
        const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 6, 10), metalMat);
        eyelet.position.set(xOff + 0.16, ey, 0.24 - eIdx * 0.08);
        eyelet.rotation.y = Math.PI / 2;
        registerMesh(`${prefix}_Eyelet_${eIdx}`, eyelet, false);
      });
    });
  } else {
    const crownGeo = new THREE.SphereGeometry(0.95, seg, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    crownGeo.scale(0.95, 0.9, 1.05);
    const crown = new THREE.Mesh(crownGeo, primaryMat);
    crown.position.set(0, 1.15, -0.05);
    registerMesh('Cap_Crown', crown, true);

    const brimGeo = new THREE.CylinderGeometry(0.96, 1.02, 0.07, seg, 1, false, -Math.PI * 0.38, Math.PI * 0.76);
    brimGeo.scale(1.0, 1.0, 1.35);
    const brim = new THREE.Mesh(brimGeo, primaryMat);
    brim.position.set(0, 1.15, 0.48);
    brim.rotation.x = 0.08;
    registerMesh('Cap_Brim', brim, true);

    const button = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), trimMat);
    button.position.set(0, 2.02, -0.05);
    registerMesh('Cap_TopButton', button, false);

    const sweatband = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, seg), trimMat);
    sweatband.rotation.x = Math.PI / 2;
    sweatband.position.set(0, 1.15, -0.05);
    registerMesh('Cap_Band', sweatband, false);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), metalMat);
    buckle.position.set(0, 1.24, -1.03);
    registerMesh('Cap_RearClasp', buckle, false);
  }

  return { group, paintTargets, exportMeshes };
}

export const Studio3DViewport = React.forwardRef<Studio3DViewportHandle, Studio3DViewportProps>(
  (
    {
      garment,
      onChangeGarment,
      pbr,
      onChangePbr,
      pendingImageStamp,
      onConsumePendingStamp,
      syncedTextureUrl,
      onBroadcastTexture,
      liteMode = false,
      mcpAgentCursor = null,
      mcpPose = null,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const uvPreviewRef = useRef<HTMLCanvasElement>(null);
    const fallback2DCanvasRef = useRef<HTMLCanvasElement>(null);
    const savedTextureSnapshotRef = useRef<string | null>(null);

  const [interactionMode, setInteractionMode] = useState<'paint' | 'orbit'>('paint');
  const [brushColor, setBrushColor] = useState('#E58E26');
  const [brushSize, setBrushSize] = useState(24);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showUvMini, setShowUvMini] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Tap or click garment to paint 3D UV · Drag background to orbit');

  const texSize = liteMode ? 512 : 1024;

  const propsRef = useRef({
    garment,
    pbr,
    interactionMode,
    brushColor,
    brushSize,
    liteMode,
    onBroadcastTexture,
  });
  propsRef.current = {
    garment,
    pbr,
    interactionMode,
    brushColor,
    brushSize,
    liteMode,
    onBroadcastTexture,
  };

  const sceneApiRef = useRef<{
    rebuildGarment: () => void;
    updateMaterials: () => void;
    paintMcpPattern: (params: {
      shape: McpShapeKind;
      color: string;
      x: number;
      y: number;
      width: number;
      height: number;
      text?: string;
    }) => void;
    setPose: (pose: McpPoseAnimation) => void;
    stampImageToUV: (url: string) => void;
    loadTextureDataUrl: (url: string) => void;
    resetGarmentTexture: () => void;
    exportOBJ: () => void;
    requestRender: () => void;
  }>({
    rebuildGarment: () => {},
    updateMaterials: () => {},
    paintMcpPattern: () => {},
    setPose: () => {},
    stampImageToUV: () => {},
    loadTextureDataUrl: () => {},
    resetGarmentTexture: () => {},
    exportOBJ: () => {},
    requestRender: () => {},
  });

  useImperativeHandle(
    ref,
    () => ({
      drawPattern: (params) => {
        sceneApiRef.current.paintMcpPattern(params);
        return { ok: true };
      },
      applyImage: (url: string) => {
        sceneApiRef.current.stampImageToUV(url);
      },
      setPose: (pose: McpPoseAnimation) => {
        sceneApiRef.current.setPose(pose);
      },
      exportBundle: (format: McpExportFormat) => {
        sceneApiRef.current.exportOBJ();
        return { ok: true, format };
      },
    }),
    []
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const currentTexSize = liteMode ? 512 : 1024;
    const fabricMapSize = liteMode ? 128 : 256;

    const texCanvas = document.createElement('canvas');
    texCanvas.width = currentTexSize;
    texCanvas.height = currentTexSize;
    const tCtx = texCanvas.getContext('2d')!;

    paintDefaultGarmentTexture(tCtx, currentTexSize, propsRef.current.pbr.baseColor);
    if (savedTextureSnapshotRef.current) {
      const snapImg = new Image();
      snapImg.onload = () => {
        tCtx.clearRect(0, 0, currentTexSize, currentTexSize);
        tCtx.drawImage(snapImg, 0, 0, currentTexSize, currentTexSize);
      };
      snapImg.src = savedTextureSnapshotRef.current;
    }

    const syncMiniPreview = () => {
      const mini = uvPreviewRef.current;
      if (mini) {
        const mCtx = mini.getContext('2d');
        if (mCtx) {
          mCtx.clearRect(0, 0, mini.width, mini.height);
          mCtx.drawImage(texCanvas, 0, 0, mini.width, mini.height);
        }
      }
      const fb = fallback2DCanvasRef.current;
      if (fb) {
        const fCtx = fb.getContext('2d');
        if (fCtx) {
          fCtx.clearRect(0, 0, fb.width, fb.height);
          fCtx.drawImage(texCanvas, 0, 0, fb.width, fb.height);
        }
      }
    };

    const { renderer, isSoftwareGl } = createStudioRenderer(container, liteMode);

    if (!renderer) {
      setWebglUnavailable(true);
      setStatusMessage('2D UV Texture Fallback Active (WebGL disabled on device)');
      syncMiniPreview();

      let painting2D = false;
      let lastX = 0;
      let lastY = 0;

      const getCoords = (clientX: number, clientY: number) => {
        const fb = fallback2DCanvasRef.current;
        if (!fb) return { x: 0, y: 0 };
        const rect = fb.getBoundingClientRect();
        return {
          x: ((clientX - rect.left) / Math.max(rect.width, 1)) * currentTexSize,
          y: ((clientY - rect.top) / Math.max(rect.height, 1)) * currentTexSize,
        };
      };

      const drawSeg2D = (x0: number, y0: number, x1: number, y1: number) => {
        const scale = currentTexSize / 1024;
        tCtx.save();
        tCtx.strokeStyle = propsRef.current.brushColor;
        tCtx.lineWidth = Math.max(2, propsRef.current.brushSize * scale);
        tCtx.lineCap = 'round';
        tCtx.lineJoin = 'round';
        tCtx.beginPath();
        tCtx.moveTo(x0, y0);
        tCtx.lineTo(x1, y1);
        tCtx.stroke();
        tCtx.restore();
        syncMiniPreview();
      };

      const onMouseDown2D = (e: MouseEvent) => {
        painting2D = true;
        const pt = getCoords(e.clientX, e.clientY);
        lastX = pt.x;
        lastY = pt.y;
        drawSeg2D(pt.x, pt.y, pt.x + 0.01, pt.y + 0.01);
      };
      const onMouseMove2D = (e: MouseEvent) => {
        if (!painting2D) return;
        const pt = getCoords(e.clientX, e.clientY);
        drawSeg2D(lastX, lastY, pt.x, pt.y);
        lastX = pt.x;
        lastY = pt.y;
      };
      const onTouchStart2D = (e: TouchEvent) => {
        if (e.touches.length === 0) return;
        e.preventDefault();
        painting2D = true;
        const pt = getCoords(e.touches[0].clientX, e.touches[0].clientY);
        lastX = pt.x;
        lastY = pt.y;
        drawSeg2D(pt.x, pt.y, pt.x + 0.01, pt.y + 0.01);
      };
      const onTouchMove2D = (e: TouchEvent) => {
        if (!painting2D || e.touches.length === 0) return;
        e.preventDefault();
        const pt = getCoords(e.touches[0].clientX, e.touches[0].clientY);
        drawSeg2D(lastX, lastY, pt.x, pt.y);
        lastX = pt.x;
        lastY = pt.y;
      };
      const onEnd2D = () => {
        if (!painting2D) return;
        painting2D = false;
        const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
        savedTextureSnapshotRef.current = compressed;
        propsRef.current.onBroadcastTexture(compressed);
      };

      const fbEl = fallback2DCanvasRef.current;
      if (fbEl) {
        fbEl.addEventListener('mousedown', onMouseDown2D);
        window.addEventListener('mousemove', onMouseMove2D);
        window.addEventListener('mouseup', onEnd2D);
        fbEl.addEventListener('touchstart', onTouchStart2D, { passive: false });
        fbEl.addEventListener('touchmove', onTouchMove2D, { passive: false });
        fbEl.addEventListener('touchend', onEnd2D);
        fbEl.addEventListener('touchcancel', onEnd2D);
      }

      sceneApiRef.current = {
        rebuildGarment: () => {},
        updateMaterials: () => {},
        paintMcpPattern: ({ shape, color, x, y, width, height, text }) => {
          const sx = currentTexSize / 585;
          const sy = currentTexSize / 559;
          drawMcpShapeOnContext(tCtx, shape, color, x * sx, y * sy, width * sx, height * sy, text);
          syncMiniPreview();
          const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
          savedTextureSnapshotRef.current = compressed;
          propsRef.current.onBroadcastTexture(compressed);
        },
        setPose: () => {},
        requestRender: () => {},
        stampImageToUV: (url: string) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            tCtx.drawImage(img, currentTexSize * 0.25, currentTexSize * 0.25, currentTexSize * 0.5, currentTexSize * 0.5);
            syncMiniPreview();
            const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
            savedTextureSnapshotRef.current = compressed;
            propsRef.current.onBroadcastTexture(compressed);
          };
          img.src = url;
        },
        loadTextureDataUrl: (url: string) => {
          const img = new Image();
          img.onload = () => {
            tCtx.clearRect(0, 0, currentTexSize, currentTexSize);
            tCtx.drawImage(img, 0, 0, currentTexSize, currentTexSize);
            syncMiniPreview();
          };
          img.src = url;
        },
        resetGarmentTexture: () => {
          paintDefaultGarmentTexture(tCtx, currentTexSize, propsRef.current.pbr.baseColor);
          syncMiniPreview();
          const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
          savedTextureSnapshotRef.current = compressed;
          propsRef.current.onBroadcastTexture(compressed);
        },
        exportOBJ: () => {
          const a = document.createElement('a');
          a.download = `${propsRef.current.garment}_albedo.png`;
          a.href = texCanvas.toDataURL('image/png');
          a.click();
          setStatusMessage(`Exported ${propsRef.current.garment} lossless PNG texture.`);
        },
      };

      return () => {
        if (fbEl) {
          fbEl.removeEventListener('mousedown', onMouseDown2D);
          fbEl.removeEventListener('touchstart', onTouchStart2D);
          fbEl.removeEventListener('touchmove', onTouchMove2D);
          fbEl.removeEventListener('touchend', onEnd2D);
          fbEl.removeEventListener('touchcancel', onEnd2D);
        }
        window.removeEventListener('mousemove', onMouseMove2D);
        window.removeEventListener('mouseup', onEnd2D);
      };
    }

    setWebglUnavailable(false);
    const disableShadows = liteMode || isSoftwareGl;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0f14);
    scene.fog = new THREE.Fog(0x0d0f14, 10, 26);
    const envMap = liteMode ? null : applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      60
    );
    camera.position.set(2.5, 2.4, 5.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.enableDamping = !disableShadows;
    controls.dampingFactor = 0.08;

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e222b, liteMode ? 1.1 : 0.75));
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.7);
    keyLight.position.set(4.5, 7, 5);
    if (!disableShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.95);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    const stageGeo = new THREE.CylinderGeometry(1.8, 1.92, 0.14, liteMode ? 24 : 48);
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x171a22, roughness: 0.72, metalness: 0.25 });
    const stageBase = new THREE.Mesh(stageGeo, stageMat);
    stageBase.position.y = -0.07;
    stageBase.receiveShadow = !disableShadows;
    scene.add(stageBase);

    const ringGeo = new THREE.RingGeometry(1.74, 1.79, liteMode ? 24 : 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe58e26,
      roughness: 0.3,
      metalness: 0.7,
      side: THREE.DoubleSide,
    });
    const accentRing = new THREE.Mesh(ringGeo, ringMat);
    accentRing.rotation.x = -Math.PI / 2;
    accentRing.position.y = 0.005;
    scene.add(accentRing);

    const albedoTex = new THREE.CanvasTexture(texCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    const maxAniso = liteMode ? 1 : renderer.capabilities.getMaxAnisotropy();
    albedoTex.anisotropy = maxAniso;

    let fabricMaps = createProceduralFabricTextures(
      propsRef.current.pbr.fabricPreset,
      maxAniso,
      fabricMapSize
    );

    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: albedoTex,
      bumpMap: fabricMaps.bumpTexture,
      bumpScale: propsRef.current.pbr.normalStrength * 0.04,
      roughnessMap: fabricMaps.roughnessTexture,
      roughness: propsRef.current.pbr.roughness,
      metalness: propsRef.current.pbr.metalness,
      sheen: liteMode ? 0 : 0.35,
      sheenRoughness: 0.6,
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x11141c,
      roughness: 0.85,
      metalness: 0.05,
    });

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.92,
    });

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    let activePaintTargets: THREE.Mesh[] = [];
    let activeExportMeshes: ExportMeshEntry[] = [];

    syncMiniPreview();

    const disposeRootGroup = () => {
      while (rootGroup.children.length > 0) {
        const child = rootGroup.children.pop()!;
        child.traverse((n) => {
          if ((n as THREE.Mesh).isMesh) {
            (n as THREE.Mesh).geometry.dispose();
          }
        });
      }
    };

    const rebuildGarment = () => {
      disposeRootGroup();
      const built = buildGarmentGroup(
        propsRef.current.garment,
        primaryMat,
        trimMat,
        metalMat,
        disableShadows,
        liteMode
      );
      rootGroup.add(built.group);
      activePaintTargets = built.paintTargets;
      activeExportMeshes = built.exportMeshes;
    };

    rebuildGarment();

    const updateMaterials = () => {
      const nextPbr = propsRef.current.pbr;
      fabricMaps.bumpTexture.dispose();
      fabricMaps.roughnessTexture.dispose();
      fabricMaps = createProceduralFabricTextures(nextPbr.fabricPreset, maxAniso, fabricMapSize);

      primaryMat.bumpMap = fabricMaps.bumpTexture;
      primaryMat.roughnessMap = fabricMaps.roughnessTexture;
      primaryMat.bumpScale = nextPbr.normalStrength * 0.04;
      primaryMat.roughness = nextPbr.roughness;
      primaryMat.metalness = nextPbr.metalness;
      primaryMat.needsUpdate = true;
    };

    const loop = createOnDemandLoop(renderer, scene, camera, controls, disableShadows);
    controls.addEventListener('change', loop.requestRender);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isPainting = false;
    let lastUV: { u: number; v: number } | null = null;

    const getHitUVFromClient = (clientX: number, clientY: number): { u: number; v: number } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(activePaintTargets, false);
      if (hits.length > 0 && hits[0].uv) {
        return { u: hits[0].uv.x, v: hits[0].uv.y };
      }
      return null;
    };

    const paintUVSegment = (a: { u: number; v: number }, b: { u: number; v: number }) => {
      const ax = a.u * currentTexSize;
      const ay = (1 - a.v) * currentTexSize;
      const bx = b.u * currentTexSize;
      const by = (1 - b.v) * currentTexSize;
      const scale = currentTexSize / 1024;

      tCtx.save();
      tCtx.strokeStyle = propsRef.current.brushColor;
      tCtx.lineWidth = Math.max(2, propsRef.current.brushSize * scale);
      tCtx.lineCap = 'round';
      tCtx.lineJoin = 'round';
      tCtx.beginPath();
      tCtx.moveTo(ax, ay);
      tCtx.lineTo(bx, by);
      tCtx.stroke();
      tCtx.restore();

      albedoTex.needsUpdate = true;
      syncMiniPreview();
      loop.requestRender();
    };

    const finishStroke = () => {
      if (isPainting) {
        isPainting = false;
        lastUV = null;
        controls.enabled = true;
        const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
        savedTextureSnapshotRef.current = compressed;
        propsRef.current.onBroadcastTexture(compressed);
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      if (propsRef.current.interactionMode !== 'paint' || ev.button !== 0 || ev.altKey) {
        controls.enabled = true;
        return;
      }
      const uv = getHitUVFromClient(ev.clientX, ev.clientY);
      if (!uv) {
        controls.enabled = true;
        return;
      }
      controls.enabled = false;
      isPainting = true;
      lastUV = uv;
      paintUVSegment(uv, uv);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch' || !isPainting || !lastUV) return;
      const uv = getHitUVFromClient(ev.clientX, ev.clientY);
      if (uv) {
        paintUVSegment(lastUV, uv);
        lastUV = uv;
      }
    };

    const onPointerUp = () => finishStroke();

    const onTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1 || propsRef.current.interactionMode !== 'paint') {
        controls.enabled = true;
        return;
      }
      const t = ev.touches[0];
      const uv = getHitUVFromClient(t.clientX, t.clientY);
      if (!uv) {
        controls.enabled = true;
        return;
      }
      ev.preventDefault();
      controls.enabled = false;
      isPainting = true;
      lastUV = uv;
      paintUVSegment(uv, uv);
    };

    const onTouchMove = (ev: TouchEvent) => {
      if (!isPainting || !lastUV || ev.touches.length !== 1) return;
      ev.preventDefault();
      const t = ev.touches[0];
      const uv = getHitUVFromClient(t.clientX, t.clientY);
      if (uv) {
        paintUVSegment(lastUV, uv);
        lastUV = uv;
      }
    };

    const onTouchEnd = () => finishStroke();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: false });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', onTouchEnd);
    renderer.domElement.addEventListener('touchcancel', onTouchEnd);

    sceneApiRef.current = {
      rebuildGarment,
      updateMaterials,
      paintMcpPattern: ({ shape, color, x, y, width, height, text }) => {
        const sx = currentTexSize / 585;
        const sy = currentTexSize / 559;
        drawMcpShapeOnContext(tCtx, shape, color, x * sx, y * sy, width * sx, height * sy, text);
        albedoTex.needsUpdate = true;
        syncMiniPreview();
        loop.requestRender();
        const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
        savedTextureSnapshotRef.current = compressed;
        propsRef.current.onBroadcastTexture(compressed);
        setStatusMessage(`MCP Agent applied ${shape} onto 3D garment UV.`);
      },
      setPose: (pose: McpPoseAnimation) => {
        if (pose === 'back') rootGroup.rotation.y = Math.PI;
        else if (pose === 'left_profile') rootGroup.rotation.y = -Math.PI / 2;
        else if (pose === 'right_profile') rootGroup.rotation.y = Math.PI / 2;
        else if (pose === 'inspect_seams' || pose === 'turntable') rootGroup.rotation.y += Math.PI * 0.35;
        else if (pose === 'front') rootGroup.rotation.y = 0;
        loop.requestRender();
        setStatusMessage(`MCP Agent rotated garment to "${pose}" view.`);
      },
      requestRender: loop.requestRender,
      stampImageToUV: (url: string) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          tCtx.drawImage(
            img,
            currentTexSize * 0.25,
            currentTexSize * 0.25,
            currentTexSize * 0.5,
            currentTexSize * 0.5
          );
          albedoTex.needsUpdate = true;
          syncMiniPreview();
          loop.requestRender();
          const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
          savedTextureSnapshotRef.current = compressed;
          propsRef.current.onBroadcastTexture(compressed);
          setStatusMessage('Applied image texture onto 3D garment UV.');
        };
        img.src = url;
      },
      loadTextureDataUrl: (url: string) => {
        const img = new Image();
        img.onload = () => {
          tCtx.clearRect(0, 0, currentTexSize, currentTexSize);
          tCtx.drawImage(img, 0, 0, currentTexSize, currentTexSize);
          albedoTex.needsUpdate = true;
          syncMiniPreview();
          loop.requestRender();
        };
        img.src = url;
      },
      resetGarmentTexture: () => {
        paintDefaultGarmentTexture(tCtx, currentTexSize, propsRef.current.pbr.baseColor);
        albedoTex.needsUpdate = true;
        syncMiniPreview();
        loop.requestRender();
        const compressed = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
        savedTextureSnapshotRef.current = compressed;
        propsRef.current.onBroadcastTexture(compressed);
        setStatusMessage('Reset 3D UV texture to base fabric.');
      },
      exportOBJ: () => {
        const { obj, mtl } = generateOBJBundle(
          activeExportMeshes,
          `AtelierBlox_${propsRef.current.garment}`,
          `${propsRef.current.garment}_albedo.png`
        );

        const triggerDownload = (filename: string, href: string) => {
          const a = document.createElement('a');
          a.download = filename;
          a.href = href;
          a.click();
        };

        const objBlob = new Blob([obj], { type: 'text/plain;charset=utf-8' });
        const mtlBlob = new Blob([mtl], { type: 'text/plain;charset=utf-8' });
        triggerDownload(`atelierblox_${propsRef.current.garment}.obj`, URL.createObjectURL(objBlob));
        setTimeout(() => {
          triggerDownload(`atelierblox_${propsRef.current.garment}.mtl`, URL.createObjectURL(mtlBlob));
        }, 120);
        setTimeout(() => {
          triggerDownload(`${propsRef.current.garment}_albedo.png`, texCanvas.toDataURL('image/png'));
        }, 240);
        setTimeout(() => {
          triggerDownload(`${propsRef.current.garment}_normal_bump.png`, fabricMaps.bumpCanvas.toDataURL('image/png'));
        }, 360);

        setStatusMessage(`Exported ${propsRef.current.garment} .obj, .mtl & lossless PNG maps.`);
      },
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 100);
      const h = Math.max(container.clientHeight, 100);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      loop.requestRender();
    });
    resizeObserver.observe(container);

    if (!disableShadows) {
      renderer.compile(scene, camera);
    }
    loop.requestRender();

    return () => {
      savedTextureSnapshotRef.current = compressCanvasForSync(texCanvas, propsRef.current.liteMode, false);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onTouchEnd);
      controls.removeEventListener('change', loop.requestRender);
      loop.dispose();
      controls.dispose();
      disposeRootGroup();
      stageGeo.dispose();
      stageMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      albedoTex.dispose();
      fabricMaps.bumpTexture.dispose();
      fabricMaps.roughnessTexture.dispose();
      primaryMat.dispose();
      trimMat.dispose();
      metalMat.dispose();
      if (envMap) envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [liteMode]);

  useEffect(() => {
    sceneApiRef.current.rebuildGarment();
    sceneApiRef.current.requestRender();
  }, [garment]);

  useEffect(() => {
    sceneApiRef.current.updateMaterials();
    sceneApiRef.current.requestRender();
  }, [pbr]);

  useEffect(() => {
    if (pendingImageStamp?.url) {
      sceneApiRef.current.stampImageToUV(pendingImageStamp.url);
      onConsumePendingStamp();
    }
  }, [pendingImageStamp, onConsumePendingStamp]);

  useEffect(() => {
    if (syncedTextureUrl) {
      sceneApiRef.current.loadTextureDataUrl(syncedTextureUrl);
    }
  }, [syncedTextureUrl]);

  useEffect(() => {
    if (mcpPose) {
      sceneApiRef.current.setPose(mcpPose.name);
    }
  }, [mcpPose]);

  return (
    <div className="relative flex-1 min-h-[380px] lg:min-h-0 overflow-hidden bg-[#0D0F14]">
      {/* Dedicated Isolated WebGL Container */}
      <div
        ref={mountRef}
        data-testid="studio-3d-viewport"
        className="w-full h-full legacy-select-none flex items-center justify-center"
      >
        {webglUnavailable && (
          <div className="p-4 flex flex-col items-center gap-2">
            <canvas
              ref={fallback2DCanvasRef}
              width={texSize}
              height={texSize}
              className="w-64 h-64 sm:w-80 sm:h-80 rounded-xl border border-white/15 touch-none-canvas cursor-crosshair"
            />
            <span className="text-xs text-[#9CA3AF]">Paint directly on the 2D UV texture above</span>
          </div>
        )}
      </div>

      {/* Animated AI Agent HUD Cursor over 3D Garment */}
      {mcpAgentCursor?.active && (
        <div
          data-testid="mcp-3d-viewport-cursor"
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out"
          style={{
            left: mcpAgentCursor.bodyPart.toLowerCase().includes('l arm')
              ? '62%'
              : mcpAgentCursor.bodyPart.toLowerCase().includes('r arm')
                ? '38%'
                : '50%',
            top: '45%',
          }}
        >
          <div className="w-10 h-10 rounded-full border-2 border-emerald-400 bg-emerald-400/15 animate-pulse flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="mt-1.5 px-2.5 py-1 rounded bg-[#0C0D10]/95 border border-emerald-400/60 text-[11px] font-mono text-emerald-300 whitespace-nowrap shadow-lg">
            {mcpAgentCursor.agentName} · {mcpAgentCursor.bodyPart}
          </div>
        </div>
      )}

      {/* Minimal Top-Left Viewport Info */}
      <div className="absolute top-3 left-3 z-10 max-w-[calc(100%-130px)] flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-[#13151B]/95 border border-white/10 text-xs">
        <span className="font-semibold text-white">
          {GARMENT_OPTIONS.find((g) => g.id === garment)?.label}
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-[#6B7280]">·</span>
        <span className="hidden sm:inline text-[#9CA3AF] truncate">{statusMessage}</span>
      </div>

      {/* Top-Right UV Map Mini-Preview */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setShowUvMini((v) => !v)}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13151B]/95 border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-white"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{showUvMini ? 'Hide UV Map' : 'Show UV Map'}</span>
          <span className="sm:hidden">UV</span>
        </button>

        {showUvMini && !webglUnavailable && (
          <div className="hidden sm:block rounded-xl bg-[#13151B]/95 border border-white/10 p-2 shadow-xl">
            <div className="text-[10px] font-mono text-[#9CA3AF] mb-1">
              {texSize}×{texSize} UV Map
            </div>
            <canvas
              ref={uvPreviewRef}
              width={128}
              height={128}
              className="rounded border border-white/10 block"
            />
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(920px,96%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#13151B]/95 border border-b-0 border-white/12 text-[11px] font-medium text-[#C4C9D4] hover:text-white"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="w-full max-h-[48vh] overflow-y-auto legacy-scroll-touch rounded-xl bg-[#13151B]/95 border border-white/12 p-2.5 sm:p-3 shadow-2xl flex flex-col gap-2.5">
            {/* Row 1: Garment, Paint/Orbit Mode, Brush, Export */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0C0D10] border border-white/8">
                {GARMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeGarment(opt.id)}
                    className={`min-h-[36px] px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      garment === opt.id
                        ? 'bg-[#E58E26] text-[#0C0D10] font-semibold'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0D10] border border-white/8">
                  <button
                    type="button"
                    onClick={() => setInteractionMode('paint')}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      interactionMode === 'paint'
                        ? 'bg-[#3B82F6] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <Brush className="w-3.5 h-3.5" />
                    <span>Paint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInteractionMode('orbit')}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      interactionMode === 'orbit'
                        ? 'bg-[#222632] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    <span>Orbit</span>
                  </button>
                </div>

                <input
                  type="color"
                  aria-label="3D Paint Color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent border border-white/15"
                />
                <input
                  type="range"
                  aria-label="3D Brush Size"
                  min={6}
                  max={72}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-16 sm:w-20 accent-[#E58E26]"
                />

                <button
                  type="button"
                  title="Reset 3D Texture"
                  aria-label="Reset 3D Texture"
                  onClick={() => sceneApiRef.current.resetGarmentTexture()}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-[#1C2029] hover:bg-[#252A36] border border-white/10 text-[#C4C9D4] hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => sceneApiRef.current.exportOBJ()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export OBJ + Maps</span>
                </button>
              </div>
            </div>

            {/* Row 2: PBR Fabric Presets & Sliders */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2 border-t border-white/8 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#9CA3AF] shrink-0">Material:</span>
                {FABRIC_PRESETS.map((fp) => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() =>
                      onChangePbr({
                        ...pbr,
                        fabricPreset: fp.id,
                        roughness: fp.roughness,
                        metalness: fp.metalness,
                      })
                    }
                    className={`min-h-[32px] px-2 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      pbr.fabricPreset === fp.id
                        ? 'bg-[#222632] border-[#E58E26] text-white'
                        : 'bg-[#181B22] border-white/6 text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 xl:justify-end">
                <label className="flex items-center gap-1.5 text-[#C4C9D4] shrink-0">
                  <span>Roughness</span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(pbr.roughness * 100)}
                    onChange={(e) =>
                      onChangePbr({ ...pbr, roughness: Number(e.target.value) / 100 })
                    }
                    className="w-16 accent-[#E58E26]"
                  />
                  <span className="font-mono w-8 text-right">{pbr.roughness.toFixed(2)}</span>
                </label>

                <label className="flex items-center gap-1.5 text-[#C4C9D4] shrink-0">
                  <span>Metallic</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(pbr.metalness * 100)}
                    onChange={(e) =>
                      onChangePbr({ ...pbr, metalness: Number(e.target.value) / 100 })
                    }
                    className="w-16 accent-[#E58E26]"
                  />
                  <span className="font-mono w-8 text-right">{pbr.metalness.toFixed(2)}</span>
                </label>

                <label className="flex items-center gap-1.5 text-[#C4C9D4] shrink-0">
                  <span>Normal</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(pbr.normalStrength * 100)}
                    onChange={(e) =>
                      onChangePbr({ ...pbr, normalStrength: Number(e.target.value) / 100 })
                    }
                    className="w-16 accent-[#E58E26]"
                  />
                  <span className="font-mono w-8 text-right">{pbr.normalStrength.toFixed(2)}</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
  }
);
Studio3DViewport.displayName = 'Studio3DViewport';
