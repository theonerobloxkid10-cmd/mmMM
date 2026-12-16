import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ClothingTemplateType, MannequinRig } from '../types/studio';
import type { McpAgentCursorState, McpPoseAnimation } from '../types/mcp';
import {
  ROBLOX_CLASSIC_HEIGHT,
  ROBLOX_CLASSIC_WIDTH,
  ROBLOX_TSHIRT_SIZE,
  getUVRegions,
  type UVFaceRect,
} from '../utils/robloxUV';
import {
  applyStudioEnvironment,
  createOnDemandLoop,
  createStudioRenderer,
} from '../utils/threeSetup';

interface MannequinPreview3DProps {
  rig: MannequinRig;
  templateType: ClothingTemplateType;
  compositeCanvas: HTMLCanvasElement | null;
  revision: number;
  autoTurn: boolean;
  liteMode?: boolean;
  mcpPose?: { name: McpPoseAnimation; nonce: number } | null;
  mcpAgentCursor?: McpAgentCursorState | null;
}

/**
 * Remaps BoxGeometry UVs so its 6 faces (+x, -x, +y, -y, +z, -z) sample the exact
 * Roblox 585x559 UV regions on a single shared CanvasTexture.
 */
function mapBoxToRobloxUVs(
  geometry: THREE.BoxGeometry,
  faces: {
    right: UVFaceRect;
    left: UVFaceRect;
    up: UVFaceRect;
    down: UVFaceRect;
    front: UVFaceRect;
    back: UVFaceRect;
  },
  texW: number,
  texH: number,
  vSlice: [number, number] = [0, 1]
) {
  const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute;
  const faceOrder: UVFaceRect[] = [
    faces.left,
    faces.right,
    faces.up,
    faces.down,
    faces.front,
    faces.back,
  ];

  for (let f = 0; f < 6; f++) {
    const r = faceOrder[f];
    const u0 = r.x / texW;
    const u1 = (r.x + r.w) / texW;
    const fullV1 = 1 - r.y / texH;
    const fullV0 = 1 - (r.y + r.h) / texH;
    const isVerticalSide = f === 0 || f === 1 || f === 4 || f === 5;
    const v0 = isVerticalSide ? fullV0 + (fullV1 - fullV0) * vSlice[0] : fullV0;
    const v1 = isVerticalSide ? fullV0 + (fullV1 - fullV0) * vSlice[1] : fullV1;

    const base = f * 4;
    uvAttr.setXY(base + 0, u0, v1);
    uvAttr.setXY(base + 1, u1, v1);
    uvAttr.setXY(base + 2, u0, v0);
    uvAttr.setXY(base + 3, u1, v0);
  }
  uvAttr.needsUpdate = true;
}

/**
 * Maps ONLY the front chest face (+Z, f === 4) of a torso BoxGeometry to the 512x512 T-shirt graphic.
 */
function mapFrontFaceTShirtUVs(
  geometry: THREE.BoxGeometry,
  vSlice: [number, number] = [0, 1]
) {
  const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute;
  const frontFaceIdx = 4;
  const base = frontFaceIdx * 4;
  const v0 = vSlice[0];
  const v1 = vSlice[1];
  uvAttr.setXY(base + 0, 0, v1);
  uvAttr.setXY(base + 1, 1, v1);
  uvAttr.setXY(base + 2, 0, v0);
  uvAttr.setXY(base + 3, 1, v0);
  uvAttr.needsUpdate = true;
}

function findFace(regions: UVFaceRect[], group: UVFaceRect['group'], face: UVFaceRect['face']): UVFaceRect {
  return regions.find((r) => r.group === group && r.face === face) || regions[0];
}

function draw2DMannequinFallback(
  canvas: HTMLCanvasElement,
  rig: MannequinRig,
  templateType: ClothingTemplateType,
  compositeCanvas: HTMLCanvasElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, w, h);

  // Subtle floor pedestal ellipse
  ctx.fillStyle = '#1D212B';
  ctx.beginPath();
  ctx.ellipse(w / 2, h - 22, 68, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#D8B89A';
  ctx.fillRect(w / 2 - 18, 22, 36, 36);
  ctx.fillStyle = '#14171F';
  ctx.fillRect(w / 2 - 10, 34, 4, 7);
  ctx.fillRect(w / 2 + 6, 34, 4, 7);

  // Torso, Arms, Legs
  const torsoX = w / 2 - 28;
  const torsoY = 62;
  const torsoW = 56;
  const torsoH = 60;

  const regions = getUVRegions(templateType === 'tshirt' ? 'shirt' : templateType);
  const torsoFront = findFace(regions, 'torso', 'front');
  const rArmFront = findFace(regions, 'right_limb', 'front');
  const lArmFront = findFace(regions, 'left_limb', 'front');

  if (compositeCanvas && templateType === 'tshirt') {
    ctx.fillStyle = '#11141C';
    ctx.fillRect(torsoX, torsoY, torsoW, torsoH);
    ctx.drawImage(
      compositeCanvas,
      0,
      0,
      compositeCanvas.width,
      compositeCanvas.height,
      torsoX + 4,
      torsoY + 4,
      torsoW - 8,
      torsoH - 8
    );
  } else if (compositeCanvas && templateType !== 'pants') {
    ctx.drawImage(
      compositeCanvas,
      torsoFront.x,
      torsoFront.y,
      torsoFront.w,
      torsoFront.h,
      torsoX,
      torsoY,
      torsoW,
      torsoH
    );
  } else {
    ctx.fillStyle = '#252A36';
    ctx.fillRect(torsoX, torsoY, torsoW, torsoH);
  }

  // Arms
  if (compositeCanvas && templateType === 'shirt') {
    ctx.drawImage(
      compositeCanvas,
      rArmFront.x,
      rArmFront.y,
      rArmFront.w,
      rArmFront.h,
      torsoX - 30,
      torsoY,
      26,
      58
    );
    ctx.drawImage(
      compositeCanvas,
      lArmFront.x,
      lArmFront.y,
      lArmFront.w,
      lArmFront.h,
      torsoX + torsoW + 4,
      torsoY,
      26,
      58
    );
  } else {
    ctx.fillStyle = '#D8B89A';
    ctx.fillRect(torsoX - 30, torsoY, 26, 58);
    ctx.fillRect(torsoX + torsoW + 4, torsoY, 26, 58);
  }

  // Legs
  if (compositeCanvas && templateType === 'pants') {
    ctx.drawImage(
      compositeCanvas,
      rArmFront.x,
      rArmFront.y,
      rArmFront.w,
      rArmFront.h,
      torsoX,
      torsoY + torsoH + 4,
      26,
      62
    );
    ctx.drawImage(
      compositeCanvas,
      lArmFront.x,
      lArmFront.y,
      lArmFront.w,
      lArmFront.h,
      torsoX + 30,
      torsoY + torsoH + 4,
      26,
      62
    );
  } else {
    ctx.fillStyle = '#1D222C';
    ctx.fillRect(torsoX, torsoY + torsoH + 4, 26, 62);
    ctx.fillRect(torsoX + 30, torsoY + torsoH + 4, 26, 62);
  }

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`2D Fallback (${rig})`, w / 2, h - 6);
}

export const MannequinPreview3D: React.FC<MannequinPreview3DProps> = ({
  rig,
  templateType,
  compositeCanvas,
  revision,
  autoTurn,
  liteMode = false,
  mcpPose = null,
  mcpAgentCursor = null,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [mcpTurnActive, setMcpTurnActive] = useState(false);

  const stateRef = useRef({ rig, templateType, autoTurn, compositeCanvas });
  stateRef.current = { rig, templateType, autoTurn, compositeCanvas };

  const sceneRefs = useRef<{
    clothingTex: THREE.CanvasTexture | null;
    clothingMat: THREE.MeshStandardMaterial | null;
    rigGroup: THREE.Group | null;
    rebuildCharacter: () => void;
    requestRender: () => void;
  }>({
    clothingTex: null,
    clothingMat: null,
    rigGroup: null,
    rebuildCharacter: () => {},
    requestRender: () => {},
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl } = createStudioRenderer(container, liteMode);
    if (!renderer) {
      setWebglUnavailable(true);
      return;
    }
    setWebglUnavailable(false);

    const disableShadows = liteMode || isSoftwareGl;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111318);
    scene.fog = new THREE.Fog(0x111318, 12, 24);
    const envMap = liteMode ? null : applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    camera.position.set(3.1, 2.35, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.68, 0);
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 9;
    controls.enableDamping = !disableShadows;
    controls.dampingFactor = 0.08;

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e222b, liteMode ? 1.05 : 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.65);
    keyLight.position.set(4, 7, 5);
    if (!disableShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3;
      keyLight.shadow.camera.right = 3;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -1;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    const floorGeo = new THREE.CylinderGeometry(1.75, 1.85, 0.14, liteMode ? 20 : 32);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.78, metalness: 0.25 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.07;
    floor.receiveShadow = !disableShadows;
    scene.add(floor);

    const rimGeo = new THREE.RingGeometry(1.66, 1.72, liteMode ? 20 : 32);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe58e26,
      roughness: 0.35,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });
    const rimRing = new THREE.Mesh(rimGeo, rimMat);
    rimRing.rotation.x = -Math.PI / 2;
    rimRing.position.y = 0.005;
    scene.add(rimRing);

    const texCanvas = document.createElement('canvas');
    const initialIsTShirt = stateRef.current.templateType === 'tshirt';
    texCanvas.width = initialIsTShirt ? ROBLOX_TSHIRT_SIZE : ROBLOX_CLASSIC_WIDTH;
    texCanvas.height = initialIsTShirt ? ROBLOX_TSHIRT_SIZE : ROBLOX_CLASSIC_HEIGHT;
    const tCtx = texCanvas.getContext('2d')!;
    tCtx.fillStyle = initialIsTShirt ? '#090B0E' : '#252A36';
    tCtx.fillRect(0, 0, texCanvas.width, texCanvas.height);

    if (stateRef.current.compositeCanvas) {
      tCtx.drawImage(
        stateRef.current.compositeCanvas,
        0,
        0,
        texCanvas.width,
        texCanvas.height
      );
    }

    const clothingTex = new THREE.CanvasTexture(texCanvas);
    clothingTex.colorSpace = THREE.SRGBColorSpace;
    clothingTex.anisotropy = liteMode ? 1 : renderer.capabilities.getMaxAnisotropy();

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd8b89a,
      roughness: 0.62,
      metalness: 0.04,
    });
    const baseTrouserMat = new THREE.MeshStandardMaterial({
      color: 0x1d222c,
      roughness: 0.78,
      metalness: 0.06,
    });
    const tshirtBackingMat = new THREE.MeshStandardMaterial({
      color: 0x11141c,
      roughness: 0.78,
      metalness: 0.05,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x14171f,
      roughness: 0.2,
      metalness: 0.2,
    });
    const clothingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothingTex,
      roughness: 0.72,
      metalness: 0.06,
    });
    const tshirtTorsoMaterials = [
      tshirtBackingMat,
      tshirtBackingMat,
      tshirtBackingMat,
      tshirtBackingMat,
      clothingMat,
      tshirtBackingMat,
    ];

    const rigGroup = new THREE.Group();
    scene.add(rigGroup);

    const disposeRigChildren = () => {
      while (rigGroup.children.length > 0) {
        const child = rigGroup.children.pop()!;
        child.traverse((n) => {
          if ((n as THREE.Mesh).isMesh) {
            (n as THREE.Mesh).geometry.dispose();
          }
        });
      }
    };

    const rebuildCharacter = () => {
      disposeRigChildren();

      const { rig: activeRig, templateType: activeTpl } = stateRef.current;
      const regions = getUVRegions(activeTpl === 'tshirt' ? 'shirt' : activeTpl);
      const texW = ROBLOX_CLASSIC_WIDTH;
      const texH = ROBLOX_CLASSIC_HEIGHT;

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), skinMat);
      head.position.set(0, 3.02, 0);
      head.castShadow = !disableShadows;
      rigGroup.add(head);

      const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), eyeMat);
      leftEye.position.set(-0.2, 3.08, 0.48);
      const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), eyeMat);
      rightEye.position.set(0.2, 3.08, 0.48);
      rigGroup.add(leftEye, rightEye);

      const torsoMat =
        activeTpl === 'pants'
          ? baseTrouserMat
          : activeTpl === 'tshirt'
            ? tshirtTorsoMaterials
            : clothingMat;
      if (activeRig === 'R6') {
        const torsoGeo = new THREE.BoxGeometry(1.4, 1.4, 0.7);
        if (activeTpl === 'tshirt') {
          mapFrontFaceTShirtUVs(torsoGeo, [0, 1]);
        } else if (activeTpl !== 'pants') {
          mapBoxToRobloxUVs(
            torsoGeo,
            {
              right: findFace(regions, 'torso', 'right'),
              left: findFace(regions, 'torso', 'left'),
              up: findFace(regions, 'torso', 'up'),
              down: findFace(regions, 'torso', 'down'),
              front: findFace(regions, 'torso', 'front'),
              back: findFace(regions, 'torso', 'back'),
            },
            texW,
            texH
          );
        }
        const torso = new THREE.Mesh(torsoGeo, torsoMat);
        torso.position.set(0, 1.82, 0);
        torso.castShadow = !disableShadows;
        rigGroup.add(torso);
      } else {
        const upperGeo = new THREE.BoxGeometry(1.42, 0.96, 0.72);
        const lowerGeo = new THREE.BoxGeometry(1.36, 0.42, 0.68);
        if (activeTpl === 'tshirt') {
          mapFrontFaceTShirtUVs(upperGeo, [0.32, 1]);
          mapFrontFaceTShirtUVs(lowerGeo, [0, 0.32]);
        } else if (activeTpl !== 'pants') {
          const torsoFaces = {
            right: findFace(regions, 'torso', 'right'),
            left: findFace(regions, 'torso', 'left'),
            up: findFace(regions, 'torso', 'up'),
            down: findFace(regions, 'torso', 'down'),
            front: findFace(regions, 'torso', 'front'),
            back: findFace(regions, 'torso', 'back'),
          };
          mapBoxToRobloxUVs(upperGeo, torsoFaces, texW, texH, [0.32, 1]);
          mapBoxToRobloxUVs(lowerGeo, torsoFaces, texW, texH, [0, 0.32]);
        }
        const upperTorso = new THREE.Mesh(upperGeo, torsoMat);
        upperTorso.position.set(0, 2.04, 0);
        const lowerTorso = new THREE.Mesh(lowerGeo, torsoMat);
        lowerTorso.position.set(0, 1.32, 0);
        rigGroup.add(upperTorso, lowerTorso);
      }

      const armMat = activeTpl === 'shirt' ? clothingMat : skinMat;
      const rightArmFaces = {
        right: findFace(regions, 'right_limb', 'right'),
        left: findFace(regions, 'right_limb', 'left'),
        up: findFace(regions, 'right_limb', 'up'),
        down: findFace(regions, 'right_limb', 'down'),
        front: findFace(regions, 'right_limb', 'front'),
        back: findFace(regions, 'right_limb', 'back'),
      };
      const leftArmFaces = {
        right: findFace(regions, 'left_limb', 'right'),
        left: findFace(regions, 'left_limb', 'left'),
        up: findFace(regions, 'left_limb', 'up'),
        down: findFace(regions, 'left_limb', 'down'),
        front: findFace(regions, 'left_limb', 'front'),
        back: findFace(regions, 'left_limb', 'back'),
      };

      if (activeRig === 'R6') {
        const rArmGeo = new THREE.BoxGeometry(0.68, 1.4, 0.68);
        const lArmGeo = new THREE.BoxGeometry(0.68, 1.4, 0.68);
        if (activeTpl === 'shirt') {
          mapBoxToRobloxUVs(rArmGeo, rightArmFaces, texW, texH);
          mapBoxToRobloxUVs(lArmGeo, leftArmFaces, texW, texH);
        }
        const rArm = new THREE.Mesh(rArmGeo, armMat);
        rArm.position.set(-1.08, 1.82, 0);
        const lArm = new THREE.Mesh(lArmGeo, armMat);
        lArm.position.set(1.08, 1.82, 0);
        rigGroup.add(rArm, lArm);
      } else {
        const rUpper = new THREE.BoxGeometry(0.68, 0.62, 0.68);
        const rLower = new THREE.BoxGeometry(0.66, 0.56, 0.66);
        const lUpper = new THREE.BoxGeometry(0.68, 0.62, 0.68);
        const lLower = new THREE.BoxGeometry(0.66, 0.56, 0.66);
        if (activeTpl === 'shirt') {
          mapBoxToRobloxUVs(rUpper, rightArmFaces, texW, texH, [0.48, 1]);
          mapBoxToRobloxUVs(rLower, rightArmFaces, texW, texH, [0.06, 0.48]);
          mapBoxToRobloxUVs(lUpper, leftArmFaces, texW, texH, [0.48, 1]);
          mapBoxToRobloxUVs(lLower, leftArmFaces, texW, texH, [0.06, 0.48]);
        }
        const mRU = new THREE.Mesh(rUpper, armMat);
        mRU.position.set(-1.1, 2.2, 0);
        mRU.rotation.z = 0.04;
        const mRL = new THREE.Mesh(rLower, armMat);
        mRL.position.set(-1.13, 1.56, 0.05);
        mRL.rotation.x = -0.08;
        const mRH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), skinMat);
        mRH.position.set(-1.13, 1.14, 0.08);

        const mLU = new THREE.Mesh(lUpper, armMat);
        mLU.position.set(1.1, 2.2, 0);
        mLU.rotation.z = -0.04;
        const mLL = new THREE.Mesh(lLower, armMat);
        mLL.position.set(1.13, 1.56, 0.05);
        mLL.rotation.x = -0.08;
        const mLH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), skinMat);
        mLH.position.set(1.13, 1.14, 0.08);

        rigGroup.add(mRU, mRL, mRH, mLU, mLL, mLH);
      }

      const legMat = activeTpl === 'pants' ? clothingMat : baseTrouserMat;
      if (activeRig === 'R6') {
        const rLegGeo = new THREE.BoxGeometry(0.68, 1.1, 0.68);
        const lLegGeo = new THREE.BoxGeometry(0.68, 1.1, 0.68);
        if (activeTpl === 'pants') {
          mapBoxToRobloxUVs(rLegGeo, rightArmFaces, texW, texH);
          mapBoxToRobloxUVs(lLegGeo, leftArmFaces, texW, texH);
        }
        const rLeg = new THREE.Mesh(rLegGeo, legMat);
        rLeg.position.set(-0.36, 0.55, 0);
        const lLeg = new THREE.Mesh(lLegGeo, legMat);
        lLeg.position.set(0.36, 0.55, 0);
        rigGroup.add(rLeg, lLeg);
      } else {
        const rUL = new THREE.BoxGeometry(0.68, 0.52, 0.68);
        const rLL = new THREE.BoxGeometry(0.66, 0.42, 0.66);
        const lUL = new THREE.BoxGeometry(0.68, 0.52, 0.68);
        const lLL = new THREE.BoxGeometry(0.66, 0.42, 0.66);
        if (activeTpl === 'pants') {
          mapBoxToRobloxUVs(rUL, rightArmFaces, texW, texH, [0.5, 1]);
          mapBoxToRobloxUVs(rLL, rightArmFaces, texW, texH, [0.08, 0.5]);
          mapBoxToRobloxUVs(lUL, leftArmFaces, texW, texH, [0.5, 1]);
          mapBoxToRobloxUVs(lLL, leftArmFaces, texW, texH, [0.08, 0.5]);
        }
        const mRUL = new THREE.Mesh(rUL, legMat);
        mRUL.position.set(-0.37, 0.84, 0);
        const mRLL = new THREE.Mesh(rLL, legMat);
        mRLL.position.set(-0.37, 0.34, 0);
        const mRF = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.74), baseTrouserMat);
        mRF.position.set(-0.37, 0.07, 0.03);

        const mLUL = new THREE.Mesh(lUL, legMat);
        mLUL.position.set(0.37, 0.84, 0);
        const mLLL = new THREE.Mesh(lLL, legMat);
        mLLL.position.set(0.37, 0.34, 0);
        const mLF = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.74), baseTrouserMat);
        mLF.position.set(0.37, 0.07, 0.03);

        rigGroup.add(mRUL, mRLL, mRF, mLUL, mLLL, mLF);
      }
    };

    rebuildCharacter();

    const loop = createOnDemandLoop(renderer, scene, camera, controls, disableShadows);

    sceneRefs.current = {
      clothingTex,
      clothingMat,
      rigGroup,
      rebuildCharacter,
      requestRender: loop.requestRender,
    };

    controls.addEventListener('change', loop.requestRender);

    let lastW = Math.max(container.clientWidth, 100);
    let lastH = Math.max(container.clientHeight, 100);
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 100);
      const h = Math.max(container.clientHeight, 100);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
      loop.requestRender();
    });
    resizeObserver.observe(container);

    if (!disableShadows) {
      renderer.compile(scene, camera);
    }
    loop.requestRender();

    return () => {
      resizeObserver.disconnect();
      controls.removeEventListener('change', loop.requestRender);
      loop.dispose();
      controls.dispose();
      disposeRigChildren();
      floorGeo.dispose();
      floorMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      clothingTex.dispose();
      clothingMat.dispose();
      tshirtBackingMat.dispose();
      skinMat.dispose();
      baseTrouserMat.dispose();
      eyeMat.dispose();
      if (envMap) envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [liteMode]);

  useEffect(() => {
    sceneRefs.current.rebuildCharacter();
    sceneRefs.current.requestRender();
  }, [rig, templateType]);

  useEffect(() => {
    if (webglUnavailable && fallbackCanvasRef.current) {
      draw2DMannequinFallback(fallbackCanvasRef.current, rig, templateType, compositeCanvas);
      return;
    }

    const tex = sceneRefs.current.clothingTex;
    if (!tex || !compositeCanvas) return;
    const targetCanvas = tex.image as HTMLCanvasElement;
    const expectedW = templateType === 'tshirt' ? ROBLOX_TSHIRT_SIZE : ROBLOX_CLASSIC_WIDTH;
    const expectedH = templateType === 'tshirt' ? ROBLOX_TSHIRT_SIZE : ROBLOX_CLASSIC_HEIGHT;
    if (targetCanvas.width !== expectedW || targetCanvas.height !== expectedH) {
      tex.dispose();
      targetCanvas.width = expectedW;
      targetCanvas.height = expectedH;
    }
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.fillStyle = templateType === 'tshirt' ? '#090B0E' : '#252A36';
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(compositeCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
    tex.needsUpdate = true;
    sceneRefs.current.requestRender();
  }, [compositeCanvas, revision, templateType, rig, webglUnavailable]);

  useEffect(() => {
    if (!mcpPose) return;
    const rg = sceneRefs.current.rigGroup;
    let stopTimer: number | null = null;
    if (mcpPose.name === 'front') {
      setMcpTurnActive(false);
      if (rg) rg.rotation.y = 0;
    } else if (mcpPose.name === 'back') {
      setMcpTurnActive(false);
      if (rg) rg.rotation.y = Math.PI;
    } else if (mcpPose.name === 'left_profile') {
      setMcpTurnActive(false);
      if (rg) rg.rotation.y = -Math.PI / 2;
    } else if (mcpPose.name === 'right_profile') {
      setMcpTurnActive(false);
      if (rg) rg.rotation.y = Math.PI / 2;
    } else if (mcpPose.name === 'stop') {
      setMcpTurnActive(false);
    } else if (mcpPose.name === 'turntable' || mcpPose.name === 'inspect_seams') {
      if (rg && mcpPose.name === 'inspect_seams') {
        rg.rotation.y = Math.PI * 0.22;
      }
      setMcpTurnActive(true);
      stopTimer = window.setTimeout(() => setMcpTurnActive(false), 3800);
    }
    sceneRefs.current.requestRender();
    return () => {
      if (stopTimer !== null) window.clearTimeout(stopTimer);
    };
  }, [mcpPose]);

  useEffect(() => {
    if ((!autoTurn && !mcpTurnActive) || webglUnavailable) return;
    const timer = window.setInterval(() => {
      if (sceneRefs.current.rigGroup) {
        sceneRefs.current.rigGroup.rotation.y += 0.05;
        sceneRefs.current.requestRender();
      }
    }, liteMode ? 140 : 90);
    return () => clearInterval(timer);
  }, [autoTurn, mcpTurnActive, liteMode, webglUnavailable]);

  const partCoords = (() => {
    const label = (mcpAgentCursor?.bodyPart || '').toLowerCase();
    if (label.includes('r arm') || label.includes('right arm') || label.includes('r leg')) {
      return { left: '34%', top: label.includes('leg') ? '70%' : '48%' };
    }
    if (label.includes('l arm') || label.includes('left arm') || label.includes('l leg')) {
      return { left: '66%', top: label.includes('leg') ? '70%' : '48%' };
    }
    if (label.includes('back')) {
      return { left: '50%', top: '44%' };
    }
    if (label.includes('waist') || label.includes('leg')) {
      return { left: '50%', top: '68%' };
    }
    return { left: '50%', top: '46%' };
  })();

  return (
    <div
      ref={mountRef}
      data-testid="mannequin-3d-viewport"
      className="w-full h-full relative legacy-select-none flex items-center justify-center bg-[#111318]"
    >
      {webglUnavailable && (
        <canvas
          ref={fallbackCanvasRef}
          width={240}
          height={220}
          className="max-w-full max-h-full block"
        />
      )}

      {mcpAgentCursor?.active && (
        <div
          data-testid="mcp-3d-agent-reticle"
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out"
          style={{ left: partCoords.left, top: partCoords.top }}
        >
          <div className="w-7 h-7 rounded-full border-2 border-[#E58E26] bg-[#E58E26]/15 animate-pulse flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-[#E58E26]" />
          </div>
          <div className="mt-1 px-1.5 py-0.5 rounded bg-[#0C0D10]/90 border border-[#E58E26]/60 text-[10px] font-mono text-[#F59E0B] whitespace-nowrap text-center shadow">
            {mcpAgentCursor.bodyPart}
          </div>
        </div>
      )}
    </div>
  );
};
