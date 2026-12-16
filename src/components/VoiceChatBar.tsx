import React from 'react';
import { HeadphoneOff, Headphones, Mic, MicOff, PhoneCall, PhoneOff, Volume2 } from 'lucide-react';
import type { VoicePeerState } from '../types/studio';

interface VoiceChatBarProps {
  channelLabel: string;
  connected: boolean;
  muted: boolean;
  deafened: boolean;
  listenOnly: boolean;
  warning: string | null;
  peers: VoicePeerState[];
  currentUserId: string;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
}

export const VoiceChatBar: React.FC<VoiceChatBarProps> = ({
  channelLabel,
  connected,
  muted,
  deafened,
  listenOnly,
  warning,
  peers,
  currentUserId,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onToggleDeafen,
}) => {
  return (
    <div className="rounded-xl bg-[#151821] border border-white/10 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Volume2 className={`w-3.5 h-3.5 shrink-0 ${connected ? 'text-emerald-400' : 'text-[#9CA3AF]'}`} />
          <span className="text-[11px] font-semibold text-white truncate">{channelLabel}</span>
          <span className="text-[10px] font-mono tabular-nums text-[#9CA3AF] shrink-0">
            ({peers.length})
          </span>
        </div>

        {!connected ? (
          <button
            type="button"
            onClick={onJoinVoice}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Join Voice</span>
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              disabled={listenOnly}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              title={listenOnly ? 'Listen-only mode (no mic)' : muted ? 'Unmute Mic' : 'Mute Mic'}
              className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                muted || listenOnly
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              } disabled:opacity-60`}
            >
              {muted || listenOnly ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleDeafen}
              aria-label={deafened ? 'Undeafen audio' : 'Deafen audio'}
              title={deafened ? 'Undeafen' : 'Deafen'}
              className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center px-2 rounded-lg border text-[11px] transition-colors ${
                deafened
                  ? 'bg-red-500/15 border-red-500/40 text-red-300'
                  : 'bg-[#1D212B] border-white/10 text-[#C4C9D4] hover:text-white'
              }`}
            >
              {deafened ? <HeadphoneOff className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onLeaveVoice}
              aria-label="Leave voice chat"
              title="Disconnect Voice"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center px-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {warning && (
        <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-md px-2 py-1">
          {warning}
        </div>
      )}

      {peers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {peers.map((peer) => {
            const isMe = peer.userId === currentUserId;
            return (
              <div
                key={peer.userId}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] max-w-full ${
                  peer.speaking && !peer.muted
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-[#0C0D10] border-white/10 text-[#D1D5DB]'
                }`}
              >
                <span className="truncate max-w-[96px] font-medium">
                  {peer.displayName}
                  {isMe ? ' (You)' : ''}
                </span>
                {peer.muted || peer.listenOnly ? (
                  <MicOff className="w-3 h-3 text-amber-400 shrink-0" />
                ) : (
                  <Mic className={`w-3 h-3 shrink-0 ${peer.speaking ? 'text-emerald-400' : 'text-[#9CA3AF]'}`} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
