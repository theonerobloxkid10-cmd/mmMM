import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  MessageSquare,
  Play,
  Send,
  Swords,
  Trophy,
  LogOut,
} from 'lucide-react';
import type {
  CompetitionChatChannel,
  CompetitionMatch,
  CompetitionTeamId,
  VoicePeerState,
} from '../types/studio';
import { VerifiedCreatorBadge } from './BrandIcons';
import { VoiceChatBar } from './VoiceChatBar';

interface MatchSidebarPanelProps {
  match: CompetitionMatch | null;
  currentUserId: string;
  spectatingView: boolean;
  onToggleSpectatingView: () => void;
  onOpenCompetitionLobby: () => void;
  onSwitchTeam: (team: CompetitionTeamId) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onSubmitDesign: () => void;
  onAdvancePhase: () => void;
  onCastVote: (team: 'alpha' | 'bravo') => void;
  onLeaveMatch: () => void;
  onSendMatchChat: (channel: CompetitionChatChannel, text: string) => void;
  // Voice Chat Props
  voiceConnected: boolean;
  voiceMuted: boolean;
  voiceDeafened: boolean;
  voiceListenOnly: boolean;
  voiceWarning: string | null;
  voicePeers: VoicePeerState[];
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleVoiceDeafen: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const MatchSidebarPanel: React.FC<MatchSidebarPanelProps> = ({
  match,
  currentUserId,
  spectatingView,
  onToggleSpectatingView,
  onOpenCompetitionLobby,
  onSwitchTeam,
  onToggleReady,
  onStartMatch,
  onSubmitDesign,
  onAdvancePhase,
  onCastVote,
  onLeaveMatch,
  onSendMatchChat,
  voiceConnected,
  voiceMuted,
  voiceDeafened,
  voiceListenOnly,
  voiceWarning,
  voicePeers,
  onJoinVoice,
  onLeaveVoice,
  onToggleVoiceMute,
  onToggleVoiceDeafen,
}) => {
  const [channel, setChannel] = useState<CompetitionChatChannel>('all');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'end' });
  }, [match?.chat.length]);

  if (!match) {
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-5 text-center space-y-3">
        <Trophy className="w-8 h-8 text-[#E58E26]" />
        <div className="space-y-1">
          <div className="text-sm font-semibold text-white">No Active Competition</div>
          <p className="text-xs text-[#9CA3AF]">
            Join or host a 1v1, 2v2, 3v3, 4v4, 5v5, 6v6, or Custom Roblox clothing battle with live spectators and voice chat.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCompetitionLobby}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
        >
          <Swords className="w-4 h-4" />
          <span>Browse Matches</span>
        </button>
      </div>
    );
  }

  const me = match.participants.find((p) => p.userId === currentUserId);
  const isHost = match.hostId === currentUserId;
  const visibleChat = match.chat.filter(
    (m) => channel === 'all' || m.channel === 'team' || m.senderId === 'system'
  );

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    onSendMatchChat(channel, clean);
    setChatInput('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Match Summary & Quick Controls */}
      <div className="p-3 border-b border-white/8 bg-[#151821] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-white truncate">{match.title}</span>
              <span className="text-[10px] font-mono text-[#F59E0B]">
                {match.format === 'custom' ? `${match.teamSize}v${match.teamSize}` : match.format.toUpperCase()}
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
              #{match.code} · {me ? `Role: ${me.team.toUpperCase()}` : 'Not seated'}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleSpectatingView}
              className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                spectatingView
                  ? 'bg-[#E58E26] border-[#E58E26] text-[#0C0D10]'
                  : 'bg-[#1D212B] border-white/10 text-white hover:bg-[#272C38]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{spectatingView ? 'Canvas' : 'Arena'}</span>
            </button>
            <button
              type="button"
              aria-label="Leave competition"
              onClick={onLeaveMatch}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-[#1D212B] hover:bg-red-500/20 text-[#9CA3AF] hover:text-red-300"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Voice Chat inside Match */}
        <VoiceChatBar
          channelLabel="Match Voice Chat"
          connected={voiceConnected}
          muted={voiceMuted}
          deafened={voiceDeafened}
          listenOnly={voiceListenOnly}
          warning={voiceWarning}
          peers={voicePeers}
          currentUserId={currentUserId}
          onJoinVoice={onJoinVoice}
          onLeaveVoice={onLeaveVoice}
          onToggleMute={onToggleVoiceMute}
          onToggleDeafen={onToggleVoiceDeafen}
        />

        {/* Phase / Team Actions */}
        {match.status === 'lobby' && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1">
              {(['alpha', 'bravo', 'spectator'] as CompetitionTeamId[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSwitchTeam(t)}
                  className={`min-h-[34px] rounded-md border text-[11px] font-semibold capitalize ${
                    me?.team === t
                      ? t === 'alpha'
                        ? 'bg-[#E58E26]/20 border-[#E58E26] text-[#F59E0B]'
                        : t === 'bravo'
                          ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-[#60A5FA]'
                          : 'bg-white/15 border-white/30 text-white'
                      : 'bg-[#0C0D10] border-white/10 text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {me && me.team !== 'spectator' && (
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg border text-xs font-semibold ${
                    me.ready
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-[#222632] border-white/10 text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{me.ready ? 'Ready' : 'Mark Ready'}</span>
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Match</span>
                </button>
              )}
            </div>
          </div>
        )}

        {match.status === 'live' && (
          <div className="flex items-center gap-1.5">
            {me && me.team !== 'spectator' && (
              <button
                type="button"
                disabled={me.submitted}
                onClick={onSubmitDesign}
                className="flex-1 min-h-[38px] rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 disabled:opacity-60"
              >
                {me.submitted ? 'Submitted!' : 'Submit Design'}
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={onAdvancePhase}
                className="min-h-[38px] px-3 rounded-lg bg-[#222632] hover:bg-[#2E3444] text-xs font-semibold text-white"
              >
                End Round
              </button>
            )}
          </div>
        )}

        {match.status === 'voting' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCastVote('alpha')}
              className={`flex-1 min-h-[36px] rounded-lg border text-xs font-semibold ${
                match.votes[currentUserId] === 'alpha'
                  ? 'bg-[#E58E26] border-[#E58E26] text-[#0C0D10]'
                  : 'bg-[#1D2230] border-[#E58E26]/40 text-[#F59E0B]'
              }`}
            >
              Vote Alpha
            </button>
            <button
              type="button"
              onClick={() => onCastVote('bravo')}
              className={`flex-1 min-h-[36px] rounded-lg border text-xs font-semibold ${
                match.votes[currentUserId] === 'bravo'
                  ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                  : 'bg-[#1D2230] border-[#3B82F6]/40 text-[#60A5FA]'
              }`}
            >
              Vote Bravo
            </button>
            {isHost && (
              <button
                type="button"
                onClick={onAdvancePhase}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#222632] text-xs font-semibold text-white"
              >
                Finish
              </button>
            )}
          </div>
        )}
      </div>

      {/* In-Game Chat Channel Selector */}
      <div className="px-3 py-2 border-b border-white/8 bg-[#12151C] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9CA3AF]">
          <MessageSquare className="w-3.5 h-3.5" />
          <span>In-Game Chat</span>
        </div>
        <div className="flex rounded-md bg-[#0C0D10] p-0.5 border border-white/10">
          <button
            type="button"
            onClick={() => setChannel('all')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
              channel === 'all' ? 'bg-[#222632] text-white' : 'text-[#9CA3AF]'
            }`}
          >
            All Chat
          </button>
          <button
            type="button"
            onClick={() => setChannel('team')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
              channel === 'team' ? 'bg-[#222632] text-white' : 'text-[#9CA3AF]'
            }`}
          >
            Team Only
          </button>
        </div>
      </div>

      {/* Live Match Chat Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {visibleChat.map((m) => {
          const teamColor =
            m.senderId === 'system'
              ? 'text-emerald-400'
              : m.team === 'alpha'
                ? 'text-[#F59E0B]'
                : m.team === 'bravo'
                  ? 'text-[#60A5FA]'
                  : 'text-[#9CA3AF]';
          return (
            <div key={m.id} className="text-xs space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 min-w-0">
                  <span className={`font-semibold truncate ${teamColor}`}>{m.senderName}</span>
                  {m.senderVerified && <VerifiedCreatorBadge size="xs" />}
                  {m.channel === 'team' && (
                    <span className="text-[10px] font-mono text-[#9CA3AF]">[TEAM]</span>
                  )}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-[#6B7280] shrink-0">
                  {formatTime(m.createdAt)}
                </span>
              </div>
              <p className="text-[#D1D5DB] leading-snug break-words">{m.text}</p>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {/* In-Game Chat Composer */}
      <form
        onSubmit={handleSubmitChat}
        className="p-3 border-t border-white/8 bg-[#14171F] flex items-center gap-1.5"
      >
        <input
          type="text"
          aria-label="In-game match chat message"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={channel === 'team' ? `Message ${me?.team || 'team'}...` : 'Message everyone in match...'}
          maxLength={600}
          className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
        />
        <button
          type="submit"
          aria-label="Send in-game chat message"
          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[#0C0D10]"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
