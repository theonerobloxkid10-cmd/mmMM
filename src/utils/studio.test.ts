import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  classifyDeviceTier,
  pushBoundedHistory,
  sha256PureJs,
  bytesToHex,
  bytesToBase64Url,
} from './compat.ts';
import {
  ROBLOX_TSHIRT_SIZE,
  TSHIRT_UV_REGIONS,
  computeBoxedTemplateDrawRect,
  getTemplateDimensions,
} from './robloxUV.ts';

test('pure-JS SHA-256 fallback matches Node native crypto SHA-256 hex & base64url', () => {
  const samples = [
    '',
    'atelierblox-pkce-verifier-sample-123456',
    'Roblox 2D/3D Studio · UTF-8 ✓',
  ];

  for (const s of samples) {
    const pureBytes = sha256PureJs(s);
    const expectedHex = crypto.createHash('sha256').update(s, 'utf8').digest('hex');
    const expectedB64Url = crypto.createHash('sha256').update(s, 'utf8').digest('base64url');
    assert.equal(bytesToHex(pureBytes), expectedHex);
    assert.equal(bytesToBase64Url(pureBytes), expectedB64Url);
  }
});

test('classifyDeviceTier auto-enables Lite Mode for <= 2GB RAM, <= 4 cores, <= 2048px GPU, or legacy WebGL', () => {
  // Low RAM (1GB Android 8.1 / 2GB phone)
  assert.equal(
    classifyDeviceTier({
      deviceMemoryGB: 2,
      hardwareConcurrency: 8,
      maxTextureSize: 4096,
      webglVersion: 2,
      isMobile: true,
    }),
    true
  );

  // Older Windows 7 dual/quad core PC
  assert.equal(
    classifyDeviceTier({
      deviceMemoryGB: 4,
      hardwareConcurrency: 4,
      maxTextureSize: 4096,
      webglVersion: 2,
      isMobile: false,
    }),
    true
  );

  // Legacy WebGL 1.0 GPU
  assert.equal(
    classifyDeviceTier({
      deviceMemoryGB: 4,
      hardwareConcurrency: 8,
      maxTextureSize: 4096,
      webglVersion: 1,
      isMobile: false,
    }),
    true
  );

  // Small max texture size
  assert.equal(
    classifyDeviceTier({
      deviceMemoryGB: 8,
      hardwareConcurrency: 8,
      maxTextureSize: 2048,
      webglVersion: 2,
      isMobile: false,
    }),
    true
  );

  // High-tier desktop
  assert.equal(
    classifyDeviceTier({
      deviceMemoryGB: 8,
      hardwareConcurrency: 8,
      maxTextureSize: 8192,
      webglVersion: 2,
      isMobile: false,
    }),
    false
  );
});

test('pushBoundedHistory strictly caps undo stack to 15 actions in Lite Mode', () => {
  let stack: number[] = [];
  for (let i = 1; i <= 24; i++) {
    stack = pushBoundedHistory(stack, i, 15);
  }
  assert.equal(stack.length, 15);
  assert.equal(stack[0], 10);
  assert.equal(stack[14], 24);
});

test('T-shirt template defines 512x512 boxed canvas with centered chest print safe box', () => {
  const dims = getTemplateDimensions('tshirt');
  assert.deepEqual(dims, { width: ROBLOX_TSHIRT_SIZE, height: ROBLOX_TSHIRT_SIZE });

  assert.equal(TSHIRT_UV_REGIONS.length, 2);
  assert.deepEqual(
    {
      x: TSHIRT_UV_REGIONS[0].x,
      y: TSHIRT_UV_REGIONS[0].y,
      w: TSHIRT_UV_REGIONS[0].w,
      h: TSHIRT_UV_REGIONS[0].h,
    },
    { x: 0, y: 0, w: 512, h: 512 }
  );
  assert.deepEqual(
    {
      x: TSHIRT_UV_REGIONS[1].x,
      y: TSHIRT_UV_REGIONS[1].y,
      w: TSHIRT_UV_REGIONS[1].w,
      h: TSHIRT_UV_REGIONS[1].h,
    },
    { x: 64, y: 64, w: 384, h: 384 }
  );
});

test('computeBoxedTemplateDrawRect centers square, landscape, and portrait imports cleanly in 512x512 box', () => {
  assert.deepEqual(computeBoxedTemplateDrawRect(512, 512, 512, 'contain'), {
    dx: 0,
    dy: 0,
    dw: 512,
    dh: 512,
  });
  assert.deepEqual(computeBoxedTemplateDrawRect(1200, 600, 512, 'contain'), {
    dx: 0,
    dy: 128,
    dw: 512,
    dh: 256,
  });
  assert.deepEqual(computeBoxedTemplateDrawRect(400, 800, 512, 'contain'), {
    dx: 128,
    dy: 0,
    dw: 256,
    dh: 512,
  });
});
