import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Eye, Paintbrush, RotateCcw, Trophy, Users, X } from 'lucide-react';
import type { CompetitionMatch, CompetitionParticipant } from '../types/studio';
import { VerifiedCreatorBadge } from './BrandIcons';

interface CompetitionArenaViewProps {
  match: CompetitionMatch;
  currentUserId: string;
  timeRemainingSec: number | null;
  onCastVote: (team: 'alpha' | 'bravo') => void;
  onBackToStudio?: () => void;
  onResetMatch: () => void;
}

function formatClock(sec: number | null): string {
  if (sec === null) return '--:--';
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const CompetitionArenaView: React.FC<CompetitionArenaViewProps> = ({
  match,
  currentUserId,
  timeRemainingSec,
  onCastVote,
  onBackToStudio,
  onResetMatch,
}) => {
  const [spotlightParticipant, setSpotlightParticipant] = useState<CompetitionParticipant | null>(
    null
  );

  const alphaPlayers = useMemo(
    () => match.participants.filter((p) => p.team === 'alpha'),
    [match.participants]
  );
  const bravoPlayers = useMemo(
    () => match.participants.filter((p) => p.team === 'bravo'),
    [match.participants]
  );
  const spectators = useMemo(
    () => match.participants.filter((p) => p.team === 'spectator'),
    [match.participants]
  );

  const voteCounts = useMemo(() => {
    let alpha = 0;
    let bravo = 0;
    for (const choice of Object.values(match.votes)) {
      if (choice === 'alpha') alpha += 1;
      else if (choice === 'bravo') bravo += 1;
    }
    return { alpha, bravo, total: alpha + bravo };
  }, [match.votes]);

  const myVote = match.votes[currentUserId];
  const isHost = match.hostId === currentUserId;
  const me = match.participants.find((p) => p.userId === currentUserId);

  const renderTeamColumn = (
    teamId: 'alpha' | 'bravo',
    title: string,
    accentBorder: string,
    accentText: string,
    players: CompetitionParticipant[]
  ) => (
    <div className={`rounded-2xl bg-[#12151C] border ${accentBorder} p-3 sm:p-4 space-y-3`}>
      <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-2.5">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-display font-bold ${accentText}`}>{title}</span>
          <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
            ({players.length}/{match.teamSize})
          </span>
        </div>
        {(match.status === 'voting' || match.status === 'finished') && (
          <span className="text-xs font-mono font-bold tabular-nums text-white">
            {teamId === 'alpha' ? voteCounts.alpha : voteCounts.bravo} votes
          </span>
        )}
      </div>

      {players.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-[#6B7280]">
          Waiting for designers to join {title}...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {players.map((player) => (
            <button
              key={player.userId}
              type="button"
              onClick={() => setSpotlightParticipant(player)}
              className="text-left rounded-xl bg-[#181C26] border border-white/10 hover:border-[#E58E26]/60 overflow-hidden transition-colors flex flex-col"
            >
              <div className="aspect-[585/559] w-full canvas-checkerboard relative flex items-center justify-center overflow-hidden">
                {player.previewDataUrl ? (
                  <img
                    src={player.previewDataUrl}
                    alt={`${player.displayName} Roblox garment progress`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center p-3 space-y-1">
                    <Paintbrush className="w-5 h-5 text-[#6B7280] mx-auto" />
                    <div className="text-[11px] text-[#9CA3AF]">
                      {match.status === 'lobby' ? 'Warming up in lobby' : 'Waiting for first stroke...'}
                    </div>
                  </div>
                )}
                {player.submitted && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/90 text-[10px] font-semibold text-[#0C0D10]">
                    <CheckCircle2 className="w-3 h-3" />
                    Submitted
                  </span>
                )}
              </div>

              <div className="p-2.5 flex items-center justify-between gap-2 bg-[#141720] border-t border-white/8">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={player.avatarUrl}
                    alt={player.displayName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-md object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-white truncate">
                      <span className="truncate">{player.displayName}</span>
                      {player.verifiedCreator && (
                        <VerifiedCreatorBadge platform={player.creatorPlatform} size="xs" />
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
                      {player.activeMode.toUpperCase()} · {player.templateType}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[#9CA3AF] shrink-0">
                  {player.strokeCount} ops
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto legacy-scroll-touch bg-[#0D0F14] p-3 sm:p-5 space-y-4">
      {/* Arena Header Banner */}
      <div className="rounded-2xl bg-[#13161F] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#E58E26] text-[11px] font-mono font-bold text-[#0C0D10]">
              {match.format === 'custom'
                ? `${match.teamSize}v${match.teamSize} CUSTOM`
                : match.format.toUpperCase()}
            </span>
            <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {match.title}
            </h1>
            <span className="text-xs font-mono text-[#9CA3AF]">#{match.code}</span>
          </div>
          <div className="text-xs text-[#D1D5DB]">
            Theme: <span className="font-semibold text-white">{match.theme}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-lg bg-[#0C0D10] border border-white/10 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#E58E26]" />
            <span className="font-mono text-sm font-bold tabular-nums text-white">
              {match.status === 'lobby'
                ? `${Math.round(match.durationSec / 60)}:00`
                : match.status === 'finished'
                  ? 'FINAL'
                  : formatClock(timeRemainingSec)}
            </span>
            <span className="text-[10px] font-mono uppercase text-[#9CA3AF]">{match.status}</span>
          </div>

          {me && me.team !== 'spectator' && onBackToStudio && (
            <button
              type="button"
              onClick={onBackToStudio}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
            >
              Return to My Canvas
            </button>
          )}
        </div>
      </div>

      {/* Winner or Voting Banner */}
      {match.status === 'voting' && (
        <div className="rounded-xl bg-[#171B26] border border-[#E58E26]/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-display font-bold text-white">
              Spectator &amp; Match Voting Open
            </div>
            <div className="text-xs text-[#D1D5DB]">
              Click any garment to inspect details, then vote for the best design on theme.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCastVote('alpha')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                myVote === 'alpha'
                  ? 'bg-[#E58E26] border-[#E58E26] text-[#0C0D10]'
                  : 'bg-[#1D2230] border-[#E58E26]/40 text-[#F59E0B] hover:bg-[#E58E26]/20'
              }`}
            >
              Vote Alpha ({voteCounts.alpha})
            </button>
            <button
              type="button"
              onClick={() => onCastVote('bravo')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                myVote === 'bravo'
                  ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                  : 'bg-[#1D2230] border-[#3B82F6]/40 text-[#60A5FA] hover:bg-[#3B82F6]/20'
              }`}
            >
              Vote Bravo ({voteCounts.bravo})
            </button>
          </div>
        </div>
      )}

      {match.status === 'finished' && (
        <div className="rounded-xl bg-[#171B26] border border-emerald-500/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#F59E0B] shrink-0" />
            <div>
              <div className="text-sm sm:text-base font-display font-bold text-white">
                {match.winnerTeam === 'alpha'
                  ? 'Team Alpha Wins the Match!'
                  : match.winnerTeam === 'bravo'
                    ? 'Team Bravo Wins the Match!'
                    : 'Match Ended in a Draw!'}
              </div>
              <div className="text-xs font-mono tabular-nums text-[#D1D5DB]">
                Final Score · Alpha {voteCounts.alpha} — {voteCounts.bravo} Bravo
              </div>
            </div>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onResetMatch}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Play Again</span>
            </button>
          )}
        </div>
      )}

      {/* Side-by-Side Live Team Canvas Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {renderTeamColumn(
          'alpha',
          'Team Alpha',
          'border-[#E58E26]/35',
          'text-[#F59E0B]',
          alphaPlayers
        )}
        {renderTeamColumn(
          'bravo',
          'Team Bravo',
          'border-[#3B82F6]/35',
          'text-[#60A5FA]',
          bravoPlayers
        )}
      </div>

      {/* Live Spectators Footer */}
      <div className="rounded-xl bg-[#13161F] border border-white/8 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
          <Eye className="w-4 h-4 text-[#9CA3AF]" />
          <span className="font-semibold text-white">Spectators ({spectators.length})</span>
          {spectators.length > 0 && (
            <span className="text-[#9CA3AF]">
              · {spectators.map((s) => s.displayName).join(', ')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#9CA3AF]">
          <Users className="w-3.5 h-3.5" />
          <span>Click any garment card to inspect live canvas</span>
        </div>
      </div>

      {/* Garment Spotlight Modal for Spectators */}
      {spotlightParticipant && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#13161F] border border-white/15 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-white truncate">
                  {spotlightParticipant.displayName}
                </span>
                {spotlightParticipant.verifiedCreator && (
                  <VerifiedCreatorBadge platform={spotlightParticipant.creatorPlatform} size="xs" />
                )}
                <span className="text-xs font-mono text-[#9CA3AF]">
                  ({spotlightParticipant.team.toUpperCase()})
                </span>
              </div>
              <button
                type="button"
                aria-label="Close garment spotlight"
                onClick={() => setSpotlightParticipant(null)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 canvas-checkerboard flex items-center justify-center">
              {spotlightParticipant.previewDataUrl ? (
                <img
                  src={spotlightParticipant.previewDataUrl}
                  alt={spotlightParticipant.displayName}
                  className="max-h-[420px] w-auto object-contain rounded border border-white/10"
                />
              ) : (
                <div className="py-16 text-xs text-[#9CA3AF]">
                  No strokes painted yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
