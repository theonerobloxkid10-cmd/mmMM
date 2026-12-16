import test from 'node:test';
import assert from 'node:assert/strict';
import { McpBridgeManager, type McpStudioSocketLike } from './mcpBridge';

function createMockStudioSocket() {
  const sent: Array<Record<string, unknown>> = [];
  const ws: McpStudioSocketLike = {
    readyState: 1,
    send: (raw: string) => {
      sent.push(JSON.parse(raw) as Record<string, unknown>);
    },
  };
  return { ws, sent };
}

test('McpBridgeManager registers pairing session and serves initialize + tools/list', async () => {
  const bridge = new McpBridgeManager(500);
  const { ws } = createMockStudioSocket();
  const session = bridge.registerStudio(ws);

  assert.match(session.pairingCode, /^\d{6}$/);
  assert.ok(session.sessionToken.startsWith('mcp_tok_'));

  const initRes = await bridge.handleJsonRpc(
    { jsonrpc: '2.0', id: 1, method: 'initialize' },
    { pairingCode: '', sessionToken: '' }
  );
  assert.equal(initRes.status, 200);
  assert.equal((initRes.body.result as { protocolVersion: string }).protocolVersion, '2024-11-05');

  const listRes = await bridge.handleJsonRpc(
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { pairingCode: '', sessionToken: '' }
  );
  assert.equal(listRes.status, 200);
  const tools = (listRes.body.result as { tools: Array<{ name: string }> }).tools;
  assert.equal(tools.length, 6);
  assert.ok(tools.some((t) => t.name === 'canvas_create_layer'));
  assert.ok(tools.some((t) => t.name === 'studio_set_3d_material'));
});

test('McpBridgeManager enforces pairing code + token and relays two-way tools/call to browser', async () => {
  const bridge = new McpBridgeManager(500);
  const { ws, sent } = createMockStudioSocket();
  const session = bridge.registerStudio(ws);

  // Wrong token must fail with 401
  const badAuth = await bridge.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: { name: 'canvas_create_layer', arguments: { name: 'Base', type: 'shirt' } },
    },
    { pairingCode: session.pairingCode, sessionToken: 'wrong-token' }
  );
  assert.equal(badAuth.status, 401);

  // Valid token dispatches to browser and resolves when browser returns mcp:tool_result
  const rpcPromise = bridge.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'canvas_create_layer', arguments: { name: 'Hoodie Base', type: 'shirt' } },
    },
    {
      pairingCode: session.pairingCode,
      sessionToken: session.sessionToken,
      agentName: 'Claude Desktop',
    }
  );

  const toolCallMsg = sent.find((m) => m.type === 'mcp:tool_call');
  assert.ok(toolCallMsg);
  assert.equal(toolCallMsg.tool, 'canvas_create_layer');
  assert.equal(toolCallMsg.agentName, 'Claude Desktop');

  const resolved = bridge.resolveToolResult(ws, String(toolCallMsg.callId), {
    ok: true,
    summary: 'Created layer "Hoodie Base"',
    bodyPart: 'Torso',
  });
  assert.equal(resolved, true);

  const rpcResponse = await rpcPromise;
  assert.equal(rpcResponse.status, 200);
  const result = rpcResponse.body.result as { isError: boolean; content: Array<{ text: string }> };
  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /Hoodie Base/);
});

test('McpBridgeManager blocks external calls when user triggers Take Over Control (pausedByUser)', async () => {
  const bridge = new McpBridgeManager(500);
  const { ws } = createMockStudioSocket();
  const session = bridge.registerStudio(ws);

  bridge.setUserPaused(ws, true);
  const res = await bridge.handleJsonRpc(
    {
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: { name: 'studio_preview_pose', arguments: { animationName: 'turntable' } },
    },
    { pairingCode: session.pairingCode, sessionToken: session.sessionToken }
  );
  assert.equal(res.status, 409);
  assert.match(String((res.body.error as { message: string }).message), /Take Over Control/);
});
