import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { FabricPreset } from '../types/studio';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (!gl) return true;
    const glCtx = gl as WebGLRenderingContext;
    const ext = glCtx.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER;
    const gpu = String(glCtx.getParameter(param) || '');
    const lose = glCtx.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createStudioRenderer(
  container: HTMLElement,
  liteMode = false
): {
  renderer: THREE.WebGLRenderer | null;
  isSoftwareGl: boolean;
  webglVersion: 2 | 1 | 0;
} {
  const isSoftwareGl = detectSoftwareWebGL();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const useLite = liteMode || isSoftwareGl;

  const canvas = document.createElement('canvas');
  const attrs: WebGLContextAttributes = {
    antialias: !useLite,
    powerPreference: useLite ? 'low-power' : 'high-performance',
    preserveDrawingBuffer: true,
    alpha: false,
  };

  let context: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  let webglVersion: 2 | 1 | 0 = 0;

  try {
    const gl2 = canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null;
    if (gl2) {
      context = gl2;
      webglVersion = 2;
    } else {
      const gl1 =
        (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null);
      if (gl1) {
        context = gl1;
        webglVersion = 1;
      }
    }
  } catch {
    context = null;
    webglVersion = 0;
  }

  if (!context) {
    return { renderer: null, isSoftwareGl: true, webglVersion: 0 };
  }

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      antialias: !useLite,
      powerPreference: useLite ? 'low-power' : 'high-performance',
      preserveDrawingBuffer: true,
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const maxDpr = isSoftwareGl ? 1 : liteMode || isMobile ? 1.25 : 2;
    renderer.setPixelRatio(Math.min(rawDpr, maxDpr));

    renderer.shadowMap.enabled = !useLite;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 100);
    const height = Math.max(container.clientHeight, 100);
    renderer.setSize(width, height);
    renderer.domElement.className = 'block w-full h-full touch-none-canvas';
    container.appendChild(renderer.domElement);

    return { renderer, isSoftwareGl, webglVersion };
  } catch {
    return { renderer: null, isSoftwareGl: true, webglVersion: 0 };
  }
}

export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture | null {
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();
    return envTexture;
  } catch {
    return null;
  }
}

export function createOnDemandLoop(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  isSoftwareGl: boolean,
  onBeforeRender?: () => void
) {
  let frameId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let disposed = false;

  const afterDraw = (cb: () => void) => {
    if (disposed) return;
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback timeout if fenceSync unavailable
    }
    frameId = window.setTimeout(cb, 80);
  };

  const requestRender = () => {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    frameId = requestAnimationFrame(() => {
      if (disposed) return;
      renderDirty = false;
      controls.update();
      if (onBeforeRender) onBeforeRender();
      renderer.render(scene, camera);
      const done = () => {
        renderBusy = false;
        if (renderDirty && !disposed) requestRender();
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  };

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  };

  return { requestRender, dispose };
}

/**
 * Generates procedural tileable normal/bump and roughness CanvasTextures
 * for realistic fabric surface relief without external image requests.
 * Scales down to 128x128 in Lite Mode to conserve mobile GPU texture memory.
 */
export function createProceduralFabricTextures(
  preset: FabricPreset,
  maxAnisotropy: number,
  size = 256
): {
  bumpCanvas: HTMLCanvasElement;
  bumpTexture: THREE.CanvasTexture;
  roughnessTexture: THREE.CanvasTexture;
} {
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = preset === 'patent_leather' ? '#383838' : '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  if (preset === 'ripstop_nylon') {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const grid = x % 16 === 0 || y % 16 === 0;
        const val = grid ? 195 : (x + y) % 4 === 0 ? 140 : 112;
        bCtx.fillStyle = `rgb(${val},${val},${val})`;
        bCtx.fillRect(x, y, 2, 2);
      }
    }
  } else if (preset === 'brushed_denim') {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const twill = (x + y) % 8 < 4 ? 165 : 100;
        const jitter = ((x * 13 + y * 7) % 24) - 12;
        const v = Math.max(0, Math.min(255, twill + jitter));
        bCtx.fillStyle = `rgb(${v},${v},${v})`;
        bCtx.fillRect(x, y, 2, 2);
      }
    }
  } else if (preset === 'cotton_fleece') {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const grain = 110 + ((x * 31 + y * 17) % 48);
        bCtx.fillStyle = `rgb(${grain},${grain},${grain})`;
        bCtx.fillRect(x, y, 2, 2);
      }
    }
  } else {
    // patent_leather
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const pebble = 122 + ((x * 19 + y * 23) % 18);
        bCtx.fillStyle = `rgb(${pebble},${pebble},${pebble})`;
        bCtx.fillRect(x, y, 4, 4);
      }
    }
  }

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;
  bumpTexture.repeat.set(6, 6);
  bumpTexture.anisotropy = maxAnisotropy;

  const roughnessTexture = new THREE.CanvasTexture(roughCanvas);
  roughnessTexture.wrapS = THREE.RepeatWrapping;
  roughnessTexture.wrapT = THREE.RepeatWrapping;
  roughnessTexture.repeat.set(6, 6);
  roughnessTexture.anisotropy = maxAnisotropy;

  return { bumpCanvas, bumpTexture, roughnessTexture };
}
