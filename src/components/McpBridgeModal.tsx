import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  RefreshCw,
  Terminal,
  Play,
  Cpu,
  Eye,
  EyeOff,
  Wrench,
  PauseCircle,
  Loader2,
} from 'lucide-react';
import type { McpBridgeSessionInfo, McpClientPreset, McpFeedEntry } from '../types/mcp';
import {
  MCP_STUDIO_TOOLS,
  generateMcpConfigJson,
  parseMcpCommandInput,
} from '../utils/mcpStudioEngine';

interface McpBridgeModalProps {
  bridgeInfo: McpBridgeSessionInfo;
  agentControlling: boolean;
  agentPaused: boolean;
  simulatorRunning: boolean;
  recentFeed: McpFeedEntry[];
  onRegenerateCredentials: () => void;
  onRunAgentCommand: (input: string) => Promise<{ ok: boolean; message: string }>;
  onTakeOverControl: () => void;
  onResumeAgentControl: () => void;
  onClose: () => void;
}

const QUICK_SIMULATOR_PROMPTS: Array<{ label: string; value: string }> = [
  {
    label: 'Y2K Distressed Zip-Up Hoodie + Silver Chains',
    value: 'Make a distressed black Y2K zip-up hoodie with silver chains on the sleeves',
  },
  {
    label: 'Cobalt Cyber Techwear Hoodie + Pockets',
    value: 'Design a cobalt blue techwear zip-up hoodie with utility pockets and stripes',
  },
  {
    label: 'Washed Black Grungy Cargo Pants',
    value: 'Create distressed dark denim cargo pants with pockets and silver chains',
  },
  {
    label: 'JSON-RPC: Turntable Inspect Pose',
    value: JSON.stringify(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'studio_preview_pose',
          arguments: { animationName: 'turntable' },
        },
      },
      null,
      2
    ),
  },
];

const CLIENT_PRESETS: Array<{ id: McpClientPreset; label: string; pathHint: string }> = [
  { id: 'claude', label: 'Claude Desktop', pathHint: 'claude_desktop_config.json' },
  { id: 'cursor', label: 'Cursor', pathHint: '.cursor/mcp.json' },
  { id: 'windsurf', label: 'Windsurf', pathHint: '.codeium/windsurf/mcp_config.json' },
  { id: 'custom', label: 'Custom MCP', pathHint: 'HTTP JSON-RPC 2.0' },
];

export const McpBridgeModal: React.FC<McpBridgeModalProps> = ({
  bridgeInfo,
  agentControlling,
  agentPaused,
  simulatorRunning,
  recentFeed,
  onRegenerateCredentials,
  onRunAgentCommand,
  onTakeOverControl,
  onResumeAgentControl,
  onClose,
}) => {
  const [clientPreset, setClientPreset] = useState<McpClientPreset>('claude');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [showToolsSchema, setShowToolsSchema] = useState(true);
  const [commandInput, setCommandInput] = useState(
    'Make a distressed black Y2K zip-up hoodie with silver chains on the sleeves'
  );
  const [simFeedback, setSimFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const configJson = useMemo(
    () =>
      generateMcpConfigJson(clientPreset, {
        appOrigin,
        pairingCode: bridgeInfo.pairingCode,
        sessionToken: bridgeInfo.sessionToken,
      }),
    [clientPreset, appOrigin, bridgeInfo.pairingCode, bridgeInfo.sessionToken]
  );

  const npxCommand = `npx -y roblox-clothing-mcp-bridge --server ${appOrigin} --code ${bridgeInfo.pairingCode} --token ${bridgeInfo.sessionToken}`;
  const bridgeDownloadUrl = `/api/mcp/bridge.js?code=${encodeURIComponent(
    bridgeInfo.pairingCode
  )}&token=${encodeURIComponent(bridgeInfo.sessionToken)}`;

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRunCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseMcpCommandInput(commandInput);
    if (parsed.kind === 'error') {
      setSimFeedback({ ok: false, message: parsed.error });
      return;
    }
    setSimFeedback(null);
    const res = await onRunAgentCommand(commandInput);
    setSimFeedback(res);
  };

  const activePresetMeta = CLIENT_PRESETS.find((p) => p.id === clientPreset)!;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MCP Studio Bridge"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[#13151B] border border-white/12 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3 bg-[#101218]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#E58E26]/15 border border-[#E58E26]/40 flex items-center justify-center text-[#F59E0B] shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  MCP Studio Bridge
                </h2>
                <span
                  data-testid="mcp-modal-status-label"
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    agentControlling
                      ? 'text-emerald-300'
                      : agentPaused
                        ? 'text-amber-300'
                        : 'text-[#9CA3AF]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      agentControlling
                        ? 'bg-emerald-400 animate-pulse'
                        : agentPaused
                          ? 'bg-amber-400'
                          : 'bg-[#6B7280]'
                    }`}
                  />
                  <span>
                    {agentControlling
                      ? 'AI Agent Controlling Canvas'
                      : agentPaused
                        ? 'Agent Paused (Manual Control)'
                        : 'Agent Disconnected'}
                  </span>
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] truncate">
                Two-way JSON-RPC 2.0 Model Context Protocol bridge for Claude Desktop, Cursor, Windsurf, or local agents
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close MCP Studio Bridge"
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/6 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto legacy-scroll-touch p-4 sm:p-5 space-y-5">
          {/* Row 1: Pairing Code, Token, & 3-Step Guide */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Pairing Credentials */}
            <div className="lg:col-span-5 rounded-xl bg-[#0D0F14] border border-white/8 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Studio Pairing Credentials</span>
                <button
                  type="button"
                  onClick={onRegenerateCredentials}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#181B22] hover:bg-[#222632] border border-white/10 text-[11px] text-[#C4C9D4] hover:text-white"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Rotate</span>
                </button>
              </div>

              <div className="p-3 rounded-lg bg-[#141720] border border-white/8 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">6-Digit Studio Pairing Code</div>
                  <div
                    data-testid="mcp-pairing-code"
                    className="font-mono text-2xl font-bold tracking-[0.22em] text-[#F59E0B]"
                  >
                    {bridgeInfo.pairingCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('code', bridgeInfo.pairingCode)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E222D] hover:bg-[#272C3A] text-xs font-medium text-white"
                >
                  {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-[#141720] border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Session Pairing Token</span>
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="inline-flex items-center gap-1 text-[#C4C9D4] hover:text-white"
                  >
                    {showToken ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showToken ? 'Hide' : 'Reveal'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate font-mono text-[11px] text-[#D1D5DB] bg-[#0B0D11] px-2 py-1.5 rounded border border-white/6">
                    {showToken
                      ? bridgeInfo.sessionToken
                      : `${bridgeInfo.sessionToken.slice(0, 12)}••••••••••••`}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText('token', bridgeInfo.sessionToken)}
                    aria-label="Copy session pairing token"
                    className="p-1.5 rounded bg-[#1E222D] hover:bg-[#272C3A] text-white"
                  >
                    {copiedKey === 'token' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {agentPaused ? (
                  <button
                    type="button"
                    onClick={onResumeAgentControl}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-200"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Allow External AI Access</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onTakeOverControl}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C2029] hover:bg-[#252A36] border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-white"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Take Over Control</span>
                  </button>
                )}
              </div>
            </div>

            {/* 3-Step ForgeGUI-Style Guide */}
            <div className="lg:col-span-7 rounded-xl bg-[#0D0F14] border border-white/8 p-4 space-y-3">
              <div className="text-xs font-semibold text-white">3-Step External AI Connection Guide</div>
              <ol className="space-y-2.5 text-xs text-[#C4C9D4]">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#E58E26]/20 border border-[#E58E26]/50 text-[#F59E0B] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Copy the generated <code className="text-white font-mono">mcp_config.json</code> below into{' '}
                    <strong className="text-white">Claude Desktop</strong>, <strong className="text-white">Cursor</strong>,{' '}
                    <strong className="text-white">Windsurf</strong>, or download <code className="text-white font-mono">bridge.js</code>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#E58E26]/20 border border-[#E58E26]/50 text-[#F59E0B] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Confirm the 6-digit <strong className="text-white">Room/Studio Pairing Code</strong> ({' '}
                    <span className="font-mono text-[#F59E0B] font-semibold">{bridgeInfo.pairingCode}</span>) is paired in your config so MCP tool calls route directly to this open canvas.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#E58E26]/20 border border-[#E58E26]/50 text-[#F59E0B] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Tell your external AI what outfit to make (e.g.,{' '}
                    <em className="text-white">
                      “Make a distressed black Y2K zip-up hoodie with silver chains on the sleeves”
                    </em>
                    ) and watch live MCP tool calls paint layers, shading, and 3D materials step-by-step.
                  </span>
                </li>
              </ol>

              {/* Quick CLI + Download Row */}
              <div className="pt-2 border-t border-white/8 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText('npx', npxCommand)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/10 text-xs font-mono text-[#D1D5DB] hover:text-white"
                >
                  {copiedKey === 'npx' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Terminal className="w-3.5 h-3.5 text-[#F59E0B]" />}
                  <span>{copiedKey === 'npx' ? 'Copied CLI Command' : 'Copy npx bridge command'}</span>
                </button>
                <a
                  href={bridgeDownloadUrl}
                  download="bridge.js"
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-white"
                >
                  <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>Download bridge.js</span>
                </a>
              </div>
            </div>
          </div>

          {/* Row 2: 1-Click MCP Config Generator */}
          <div className="rounded-xl bg-[#0D0F14] border border-white/8 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#141720] border border-white/8">
                {CLIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setClientPreset(preset.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      clientPreset === preset.id
                        ? 'bg-[#E58E26] text-[#0C0D10] font-semibold'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-mono text-[#6B7280]">
                  {activePresetMeta.pathHint}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('config', configJson)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] transition-colors"
                >
                  {copiedKey === 'config' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'config' ? 'Copied mcp_config.json' : 'Copy mcp_config.json'}</span>
                </button>
              </div>
            </div>

            <pre
              data-testid="mcp-config-json"
              className="p-3 rounded-lg bg-[#090B0F] border border-white/8 font-mono text-[11px] leading-relaxed text-[#E5E7EB] overflow-x-auto max-h-48"
            >
              {configJson}
            </pre>
          </div>

          {/* Row 3: Interactive Built-In MCP Simulator ("Test MCP Agent Command") */}
          <div className="rounded-xl bg-[#0D0F14] border border-[#E58E26]/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-[#F59E0B]" />
                  <span>Test MCP Agent Command (Local Simulator Mode)</span>
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Type natural language or raw JSON-RPC 2.0 MCP tool calls to watch the AI Agent build layers, graphics, and 3D materials live on your canvas right now.
                </p>
              </div>
              {simulatorRunning && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Executing MCP Steps...</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_SIMULATOR_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setCommandInput(q.value)}
                  className="px-2.5 py-1 rounded-md bg-[#181B22] hover:bg-[#222632] border border-white/10 text-[11px] text-[#C4C9D4] hover:text-white transition-colors"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleRunCommand} className="space-y-2.5">
              <textarea
                aria-label="Test MCP Agent Command"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                rows={3}
                placeholder='Make a distressed black Y2K zip-up hoodie with silver chains on the sleeves — or paste {"jsonrpc":"2.0","id":1,"method":"tools/call",...}'
                className="w-full rounded-lg bg-[#090B0F] border border-white/12 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#E58E26] resize-y"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#9CA3AF]">
                  {simFeedback ? (
                    <span className={simFeedback.ok ? 'text-emerald-300' : 'text-red-300'}>
                      {simFeedback.message}
                    </span>
                  ) : (
                    `${recentFeed.length} MCP step(s) recorded in studio feed`
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={simulatorRunning}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] disabled:opacity-50 text-xs font-semibold text-[#0C0D10] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{simulatorRunning ? 'Running Agent...' : 'Run MCP Agent'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Row 4: Exposed Studio MCP Tools Reference */}
          <div className="rounded-xl bg-[#0D0F14] border border-white/8 p-4 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowToolsSchema((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-white"
            >
              <span className="flex items-center gap-2">
                <Wrench className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Exposed Studio MCP Tools ({MCP_STUDIO_TOOLS.length})</span>
              </span>
              <span className="text-[#9CA3AF] font-normal">
                {showToolsSchema ? 'Hide Schema' : 'Show Schema'}
              </span>
            </button>

            {showToolsSchema && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {MCP_STUDIO_TOOLS.map((t) => (
                  <div
                    key={t.name}
                    className="p-2.5 rounded-lg bg-[#141720] border border-white/6 space-y-1"
                  >
                    <div className="font-mono text-[11px] font-semibold text-[#F59E0B] truncate">
                      {t.name}({t.inputSchema.required.join(', ')})
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-snug">{t.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
