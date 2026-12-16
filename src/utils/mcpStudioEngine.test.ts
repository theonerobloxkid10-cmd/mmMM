import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MCP_STUDIO_TOOLS,
  detectBodyPartFromUV,
  generateBridgeScript,
  generateMcpConfigJson,
  mapMcpFabricPreset,
  parseMcpCommandInput,
  planMcpOutfitCommands,
  validateSafeImageUrl,
} from './mcpStudioEngine';

test('MCP_STUDIO_TOOLS exposes all 6 required Roblox studio control tools', () => {
  const names = MCP_STUDIO_TOOLS.map((t) => t.name);
  assert.deepEqual(names, [
    'canvas_create_layer',
    'canvas_draw_shape_or_pattern',
    'canvas_apply_image_url',
    'studio_set_3d_material',
    'studio_preview_pose',
    'studio_export_roblox_template',
  ]);
});

test('detectBodyPartFromUV maps coordinates to Torso, Right Arm, Left Arm, and Legs', () => {
  assert.equal(detectBodyPartFromUV(290, 120, 'shirt'), 'Torso Front');
  assert.equal(detectBodyPartFromUV(235, 400, 'shirt'), 'R Arm Front');
  assert.equal(detectBodyPartFromUV(330, 400, 'shirt'), 'L Arm Front');
  assert.equal(detectBodyPartFromUV(330, 400, 'pants'), 'L Leg Front');
});

test('planMcpOutfitCommands plans distressed black Y2K zip-up hoodie with silver chains cleanly', () => {
  const steps = planMcpOutfitCommands(
    'Make a distressed black Y2K zip-up hoodie with silver chains on the sleeves'
  );
  assert.ok(steps.some((s) => s.tool === 'canvas_create_layer'));
  assert.ok(
    steps.some((s) => s.tool === 'canvas_draw_shape_or_pattern' && s.args.shape === 'zipper')
  );
  assert.ok(
    steps.some((s) => s.tool === 'canvas_draw_shape_or_pattern' && s.args.shape === 'chain')
  );
  assert.ok(
    steps.some((s) => s.tool === 'canvas_draw_shape_or_pattern' && s.args.shape === 'distress')
  );
  assert.ok(steps.some((s) => s.tool === 'studio_set_3d_material'));
  assert.ok(steps.some((s) => s.tool === 'studio_preview_pose'));
});

test('parseMcpCommandInput handles JSON-RPC 2.0 tools/call and rejects unknown tools', () => {
  const valid = parseMcpCommandInput(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 42,
      method: 'tools/call',
      params: { name: 'studio_preview_pose', arguments: { animationName: 'turntable' } },
    })
  );
  assert.equal(valid.kind, 'jsonrpc');
  if (valid.kind === 'jsonrpc') {
    assert.equal(valid.rpcId, 42);
    assert.equal(valid.steps[0].tool, 'studio_preview_pose');
  }

  const invalid = parseMcpCommandInput(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 99,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} },
    })
  );
  assert.equal(invalid.kind, 'error');
});

test('validateSafeImageUrl permits studio assets, data images, and https while blocking javascript:', () => {
  assert.equal(validateSafeImageUrl('/src/assets/images/decal_streetwear_crest_1797350549687.jpg').ok, true);
  assert.equal(validateSafeImageUrl('https://example.com/decal.png').ok, true);
  assert.equal(validateSafeImageUrl('javascript:alert(1)').ok, false);
  assert.equal(validateSafeImageUrl('data:image/svg+xml;utf8,<svg><script>alert(1)</script></svg>').ok, false);
});

test('generateMcpConfigJson and generateBridgeScript include pairing code and token', () => {
  const cfg = generateMcpConfigJson('claude', {
    appOrigin: 'http://localhost:3000',
    pairingCode: '482915',
    sessionToken: 'mcp_tok_demo',
  });
  assert.match(cfg, /atelierblox-roblox-studio/);
  assert.match(cfg, /482915/);
  assert.match(cfg, /mcp_tok_demo/);

  const script = generateBridgeScript({
    appOrigin: 'http://localhost:3000',
    pairingCode: '482915',
    sessionToken: 'mcp_tok_demo',
  });
  assert.match(script, /\/api\/mcp\/rpc/);
  assert.match(script, /482915/);

  assert.equal(mapMcpFabricPreset('denim').preset, 'brushed_denim');
  assert.equal(mapMcpFabricPreset('metallic').metallicOverride, 0.85);
});
