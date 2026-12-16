import React from 'react';
import {
  Cpu,
  Undo2,
  Hand,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import type { McpFeedEntry } from '../types/mcp';

interface McpExecutionFeedPanelProps {
  externalConnected: boolean;
  agentControlling: boolean;
  agentName: string | null;
  agentPaused: boolean;
  feed: McpFeedEntry[];
  onUndoLastStep: () => void;
  onTakeOverControl: () => void;
  onResumeAgentControl: () => void;
  onClearFeed: () => void;
  onOpenBridgeModal: () => void;
}

export const McpExecutionFeedPanel: React.FC<McpExecutionFeedPanelProps> = ({
  externalConnected,
  agentControlling,
  agentName,
  agentPaused,
  feed,
  onUndoLastStep,
  onTakeOverControl,
  onResumeAgentControl,
  onClearFeed,
  onOpenBridgeModal,
}) => {
  const hasUndoableStep = feed.some((entry) => entry.status === 'success' && Boolean(entry.snapshotBefore));

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Agent Status Header */}
      <div className="p-3 border-b border-white/8 bg-[#151821] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cpu
              className={`w-4 h-4 shrink-0 ${
                agentControlling ? 'text-emerald-400' : 'text-[#9CA3AF]'
              }`}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {agentControlling
                  ? agentName || 'External MCP Agent'
                  : externalConnected
                    ? agentName || 'MCP Client Ready'
                    : 'MCP Tool Execution Feed'}
              </div>
              <div className="text-[11px] font-mono text-[#9CA3AF]">
                {agentControlling
                  ? 'AI Agent Controlling Canvas'
                  : agentPaused
                    ? 'Manual Takeover Active'
                    : 'Agent Disconnected'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenBridgeModal}
            className="min-h-[30px] px-2.5 py-1 rounded bg-[#222632] hover:bg-[#2C3140] text-[11px] font-medium text-white shrink-0"
          >
            Bridge Setup
          </button>
        </div>

        {/* Controls: Undo Agent Step & Take Over Control */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!hasUndoableStep}
            onClick={onUndoLastStep}
            className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#181B22] hover:bg-[#222632] disabled:opacity-40 border border-white/10 text-[11px] font-medium text-[#E5E7EB]"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo Agent Step</span>
          </button>

          {agentPaused ? (
            <button
              type="button"
              onClick={onResumeAgentControl}
              className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[11px] font-semibold text-emerald-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Resume Agent</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTakeOverControl}
              className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E58E26]/15 hover:bg-[#E58E26]/25 border border-[#E58E26]/50 text-[11px] font-semibold text-[#F59E0B]"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Take Over Control</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Execution Log */}
      <div className="flex-1 overflow-y-auto legacy-scroll-touch p-3 space-y-2">
        {feed.length === 0 ? (
          <div className="rounded-xl bg-[#161920] border border-white/6 p-4 text-center space-y-2">
            <Terminal className="w-6 h-6 text-[#6B7280] mx-auto" />
            <p className="text-xs text-[#9CA3AF]">
              No MCP agent tool calls yet. Connect Claude Desktop / Cursor or run a prompt in the{' '}
              <button
                type="button"
                onClick={onOpenBridgeModal}
                className="text-[#F59E0B] hover:underline font-medium"
              >
                MCP Studio Bridge
              </button>
              .
            </p>
          </div>
        ) : (
          feed.map((item) => (
            <div
              key={item.id}
              data-testid="mcp-feed-entry"
              className={`rounded-lg border p-2.5 space-y-1 transition-colors ${
                item.status === 'undone'
                  ? 'bg-[#12141A] border-white/5 opacity-55'
                  : item.status === 'error'
                    ? 'bg-red-950/30 border-red-500/30'
                    : 'bg-[#161920] border-white/8'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-1.5 min-w-0">
                  {item.status === 'running' ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#F59E0B] animate-spin shrink-0 mt-0.5" />
                  ) : item.status === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        item.status === 'undone' ? 'text-[#6B7280]' : 'text-emerald-400'
                      }`}
                    />
                  )}
                  <span className="text-xs font-medium text-white leading-snug">
                    {item.status === 'undone' ? `Undone: ${item.summary}` : item.summary}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#6B7280] shrink-0">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#9CA3AF] pl-5">
                <span className="truncate text-[#F59E0B]/90">{item.tool}</span>
                <span className="shrink-0 text-[#C4C9D4]">{item.bodyPart}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {feed.length > 0 && (
        <div className="px-3 py-2 border-t border-white/8 bg-[#101218] flex items-center justify-between text-[11px] text-[#9CA3AF]">
          <span>{feed.length} recorded step(s)</span>
          <button
            type="button"
            onClick={onClearFeed}
            className="inline-flex items-center gap-1 text-[#9CA3AF] hover:text-white"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear Feed</span>
          </button>
        </div>
      )}
    </div>
  );
};
