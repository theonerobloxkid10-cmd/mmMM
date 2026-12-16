import crypto from 'node:crypto';
import type { McpToolName } from '../src/types/mcp';
import { MCP_STUDIO_TOOLS } from '../src/utils/mcpStudioEngine';

export interface McpStudioSocketLike {
  readyState: number;
  send: (data: string) => void;
}

interface PendingRpcCall {
  resolve: (result: {
    ok: boolean;
    summary: string;
    bodyPart?: string;
    details?: Record<string, unknown>;
    error?: string;
  }) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface McpStudioSession {
  pairingCode: string;
  sessionToken: string;
  studioWs: McpStudioSocketLike;
  externalConnected: boolean;
  externalAgentName: string | null;
  pausedByUser: boolean;
  lastAgentActivityAt: number | null;
}

function timingSafeEqualsStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

export class McpBridgeManager {
  private sessionsByCode = new Map<string, McpStudioSession>();
  private codeBySocket = new Map<McpStudioSocketLike, string>();
  private pendingCalls = new Map<string, PendingRpcCall>();
  private readonly callTimeoutMs: number;

  constructor(callTimeoutMs = 12000) {
    this.callTimeoutMs = callTimeoutMs;
  }

  private generatePairingCode(): string {
    for (let i = 0; i < 20; i++) {
      const code = String(crypto.randomInt(100000, 999999));
      if (!this.sessionsByCode.has(code)) return code;
    }
    return String(crypto.randomInt(100000, 999999));
  }

  private generateSessionToken(): string {
    return `mcp_tok_${crypto.randomBytes(24).toString('base64url')}`;
  }

  registerStudio(
    ws: McpStudioSocketLike,
    desiredCode?: string,
    desiredToken?: string
  ): McpStudioSession {
    const existingCode = this.codeBySocket.get(ws);
    if (existingCode) {
      const existing = this.sessionsByCode.get(existingCode);
      if (existing) return existing;
    }

    const cleanDesiredCode =
      desiredCode && /^\d{6}$/.test(desiredCode) ? desiredCode : undefined;
    if (cleanDesiredCode && desiredToken) {
      const prev = this.sessionsByCode.get(cleanDesiredCode);
      if (prev && timingSafeEqualsStr(prev.sessionToken, desiredToken)) {
        this.codeBySocket.delete(prev.studioWs);
        prev.studioWs = ws;
        this.codeBySocket.set(ws, cleanDesiredCode);
        return prev;
      }
    }

    const pairingCode =
      cleanDesiredCode && !this.sessionsByCode.has(cleanDesiredCode)
        ? cleanDesiredCode
        : this.generatePairingCode();
    const sessionToken = this.generateSessionToken();

    const session: McpStudioSession = {
      pairingCode,
      sessionToken,
      studioWs: ws,
      externalConnected: false,
      externalAgentName: null,
      pausedByUser: false,
      lastAgentActivityAt: null,
    };
    this.sessionsByCode.set(pairingCode, session);
    this.codeBySocket.set(ws, pairingCode);
    return session;
  }

  regenerateCredentials(ws: McpStudioSocketLike): McpStudioSession | null {
    const oldCode = this.codeBySocket.get(ws);
    if (oldCode) {
      this.sessionsByCode.delete(oldCode);
      this.codeBySocket.delete(ws);
    }
    return this.registerStudio(ws);
  }

  setUserPaused(ws: McpStudioSocketLike, paused: boolean): McpStudioSession | null {
    const code = this.codeBySocket.get(ws);
    if (!code) return null;
    const session = this.sessionsByCode.get(code);
    if (!session) return null;
    session.pausedByUser = paused;
    if (paused) {
      session.externalConnected = false;
      session.externalAgentName = null;
    }
    return session;
  }

  detachStudio(ws: McpStudioSocketLike) {
    const code = this.codeBySocket.get(ws);
    if (!code) return;
    this.codeBySocket.delete(ws);
    this.sessionsByCode.delete(code);
  }

  authenticateSession(
    pairingCode: string,
    sessionToken: string
  ): { ok: true; session: McpStudioSession } | { ok: false; code: number; error: string } {
    const cleanCode = String(pairingCode || '').trim();
    const cleanToken = String(sessionToken || '').trim();
    if (!/^\d{6}$/.test(cleanCode) || !cleanToken) {
      return { ok: false, code: -32001, error: 'Missing valid 6-digit pairingCode or sessionToken.' };
    }
    const session = this.sessionsByCode.get(cleanCode);
    if (!session) {
      return { ok: false, code: -32002, error: `No active browser studio paired with code ${cleanCode}.` };
    }
    if (!timingSafeEqualsStr(session.sessionToken, cleanToken)) {
      return { ok: false, code: -32003, error: 'Invalid MCP session pairing token.' };
    }
    if (session.pausedByUser) {
      return {
        ok: false,
        code: -32004,
        error: 'Creator paused external AI control ("Take Over Control" active). Re-enable in MCP Studio Bridge.',
      };
    }
    if (session.studioWs.readyState !== 1) {
      return { ok: false, code: -32005, error: 'Browser studio WebSocket is currently offline.' };
    }
    return { ok: true, session };
  }

  resolveToolResult(
    ws: McpStudioSocketLike,
    callId: string,
    payload: {
      ok: boolean;
      summary: string;
      bodyPart?: string;
      details?: Record<string, unknown>;
      error?: string;
    }
  ): boolean {
    const expectedCode = this.codeBySocket.get(ws);
    if (!expectedCode) return false;
    const pending = this.pendingCalls.get(callId);
    if (!pending) return false;
    clearTimeout(pending.timer);
    this.pendingCalls.delete(callId);
    pending.resolve(payload);
    return true;
  }

  async invokeBrowserTool(
    session: McpStudioSession,
    agentName: string,
    tool: McpToolName,
    args: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    summary: string;
    bodyPart?: string;
    details?: Record<string, unknown>;
    error?: string;
  }> {
    session.externalConnected = true;
    session.externalAgentName = agentName;
    session.lastAgentActivityAt = Date.now();

    session.studioWs.send(
      JSON.stringify({
        type: 'mcp:status',
        connected: true,
        agentName,
        pausedByUser: session.pausedByUser,
      })
    );

    const callId = `mcp_call_${crypto.randomBytes(8).toString('hex')}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingCalls.delete(callId);
        resolve({
          ok: false,
          summary: `Timed out waiting for browser studio to execute ${tool}.`,
          error: 'Studio execution timeout.',
        });
      }, this.callTimeoutMs);

      this.pendingCalls.set(callId, { resolve, timer });
      session.studioWs.send(
        JSON.stringify({
          type: 'mcp:tool_call',
          callId,
          tool,
          args,
          agentName,
        })
      );
    });
  }

  async handleJsonRpc(
    rpcBody: unknown,
    auth: { pairingCode: string; sessionToken: string; agentName?: string }
  ): Promise<{ status: number; body: Record<string, unknown> }> {
    const req = (rpcBody && typeof rpcBody === 'object' ? rpcBody : {}) as Record<string, unknown>;
    const id = req.id !== undefined ? req.id : null;
    const method = String(req.method || '');

    if (method === 'initialize') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: {
              name: 'atelierblox-roblox-studio-mcp',
              version: '1.0.0',
            },
          },
        },
      };
    }

    if (method === 'notifications/initialized' || method === 'ping') {
      return {
        status: 200,
        body: { jsonrpc: '2.0', id, result: {} },
      };
    }

    if (method === 'tools/list') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            tools: MCP_STUDIO_TOOLS,
          },
        },
      };
    }

    if (method === 'tools/call') {
      const authRes = this.authenticateSession(auth.pairingCode, auth.sessionToken);
      if (!authRes.ok) {
        return {
          status: authRes.code === -32003 || authRes.code === -32001 ? 401 : 409,
          body: {
            jsonrpc: '2.0',
            id,
            error: { code: authRes.code, message: authRes.error },
          },
        };
      }

      const params = (req.params && typeof req.params === 'object' ? req.params : {}) as Record<
        string,
        unknown
      >;
      const toolName = String(params.name || '') as McpToolName;
      const validTool = MCP_STUDIO_TOOLS.find((t) => t.name === toolName);
      if (!validTool) {
        return {
          status: 400,
          body: {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Unknown MCP studio tool "${toolName}".` },
          },
        };
      }

      const args = (params.arguments && typeof params.arguments === 'object'
        ? params.arguments
        : {}) as Record<string, unknown>;
      const agentName = String(auth.agentName || 'External MCP Agent').slice(0, 48);

      const execResult = await this.invokeBrowserTool(authRes.session, agentName, toolName, args);
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(execResult),
              },
            ],
            isError: !execResult.ok,
          },
        },
      };
    }

    return {
      status: 400,
      body: {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unsupported MCP method "${method}".` },
      },
    };
  }
}
