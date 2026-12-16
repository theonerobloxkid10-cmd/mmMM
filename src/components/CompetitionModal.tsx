import React, { useEffect, useState } from 'react';
import { Eye, Plus, Swords, Trophy, Users, X } from 'lucide-react';
import type { CompetitionFormat, CompetitionSummary, CompetitionTeamId } from '../types/studio';

interface CompetitionModalProps {
  matches: CompetitionSummary[];
  activeMatchCode: string | null;
  onRefresh: () => void;
  onCreateMatch: (config: {
    title: string;
    theme: string;
    format: CompetitionFormat;
    customTeamSize?: number;
    durationSec: number;
    allowSpectators: boolean;
    requestedTeam: CompetitionTeamId;
  }) => void;
  onJoinMatch: (code: string, requestedTeam?: CompetitionTeamId) => void;
  onLeaveMatch: () => void;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: CompetitionFormat; label: string }> = [
  { id: '1v1', label: '1v1' },
  { id: '2v2', label: '2v2' },
  { id: '3v3', label: '3v3' },
  { id: '4v4', label: '4v4' },
  { id: '5v5', label: '5v5' },
  { id: '6v6', label: '6v6' },
  { id: 'custom', label: 'Custom' },
];

const DURATION_OPTIONS = [
  { sec: 60, label: '1 min' },
  { sec: 180, label: '3 min' },
  { sec: 300, label: '5 min' },
  { sec: 600, label: '10 min' },
];

export const CompetitionModal: React.FC<CompetitionModalProps> = ({
  matches,
  activeMatchCode,
  onRefresh,
  onCreateMatch,
  onJoinMatch,
  onLeaveMatch,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('Midnight Cyber Streetwear');
  const [format, setFormat] = useState<CompetitionFormat>('1v1');
  const [customTeamSize, setCustomTeamSize] = useState(2);
  const [durationSec, setDurationSec] = useState(180);
  const [allowSpectators, setAllowSpectators] = useState(true);
  const [requestedTeam, setRequestedTeam] = useState<CompetitionTeamId>('alpha');
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateMatch({
      title: title.trim() || `${format.toUpperCase()} Design Match`,
      theme: theme.trim() || 'Midnight Cyber Streetwear',
      format,
      customTeamSize: format === 'custom' ? customTeamSize : undefined,
      durationSec,
      allowSpectators,
      requestedTeam,
    });
    onClose();
  };

  const handleJoinCode = (e: React.FormEvent, asSpectator = false) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onJoinMatch(clean, asSpectator ? 'spectator' : undefined);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="competition-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#13151B] border border-white/10 shadow-2xl">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#E58E26]" />
            <h2 id="competition-modal-title" className="font-display text-lg font-bold text-white">
              Roblox Clothing Competitions &amp; Arena
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close competitions lobby"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {activeMatchCode && (
            <div className="rounded-xl bg-[#181C26] border border-[#E58E26]/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[#9CA3AF]">Active Competition</div>
                <div className="font-mono text-sm font-bold text-white">
                  Match Code: {activeMatchCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLeaveMatch();
                  onClose();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold text-red-300"
              >
                Leave Match
              </button>
            </div>
          )}

          {/* Create Competition Form */}
          <form
            onSubmit={handleCreate}
            className="rounded-xl bg-[#181B22] border border-white/8 p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Swords className="w-4 h-4 text-[#E58E26]" />
                <span>Host a Competition Match</span>
              </div>
              <span className="text-[11px] font-mono text-[#9CA3AF]">
                {format === 'custom' ? `${customTeamSize}v${customTeamSize}` : format.toUpperCase()}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#9CA3AF]">Match Format</div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`min-h-[40px] rounded-lg border text-xs font-semibold transition-colors ${
                      format === opt.id
                        ? 'bg-[#E58E26] border-[#E58E26] text-[#0C0D10]'
                        : 'bg-[#101218] border-white/10 text-[#D1D5DB] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {format === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-[#111319] border border-white/8 p-3">
                <div className="space-y-1">
                  <label htmlFor="custom-team-size" className="text-xs font-medium text-[#D1D5DB]">
                    Designers per Team (1–12)
                  </label>
                  <input
                    id="custom-team-size"
                    type="number"
                    min={1}
                    max={12}
                    value={customTeamSize}
                    onChange={(e) =>
                      setCustomTeamSize(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                    }
                    className="w-full min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setAllowSpectators((v) => !v)}
                    className={`w-full min-h-[40px] rounded-lg border px-3 text-xs font-medium flex items-center justify-between ${
                      allowSpectators
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                        : 'bg-[#0C0D10] border-white/10 text-[#9CA3AF]'
                    }`}
                  >
                    <span>Allow Spectators</span>
                    <span>{allowSpectators ? 'Yes' : 'No'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="comp-title" className="text-xs font-medium text-[#9CA3AF]">
                  Match Title
                </label>
                <input
                  id="comp-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekend Capsule Clash"
                  maxLength={48}
                  className="w-full min-h-[40px] rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E58E26]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="comp-theme" className="text-xs font-medium text-[#9CA3AF]">
                  Clothing Theme Prompt
                </label>
                <input
                  id="comp-theme"
                  type="text"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  placeholder="e.g. Cyber Tokyo Hoodie"
                  maxLength={80}
                  className="w-full min-h-[40px] rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E58E26]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <div className="text-xs font-medium text-[#9CA3AF]">Round Duration</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d.sec}
                      type="button"
                      onClick={() => setDurationSec(d.sec)}
                      className={`min-h-[38px] rounded-lg border text-xs font-mono ${
                        durationSec === d.sec
                          ? 'bg-[#252A36] border-[#E58E26] text-white'
                          : 'bg-[#101218] border-white/10 text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Join match role"
                  value={requestedTeam}
                  onChange={(e) => setRequestedTeam(e.target.value as CompetitionTeamId)}
                  className="min-h-[40px] rounded-lg bg-[#101218] border border-white/10 px-2.5 text-xs text-white"
                >
                  <option value="alpha">Join as Team Alpha</option>
                  <option value="bravo">Join as Team Bravo</option>
                  <option value="spectator">Host as Spectator</option>
                </select>
                <button
                  type="submit"
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Match</span>
                </button>
              </div>
            </div>
          </form>

          {/* Join by Code + Active Competitions List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#9CA3AF]">
                Live &amp; Open Competitions ({matches.length})
              </div>
              <form onSubmit={(e) => handleJoinCode(e, false)} className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Competition match code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Match code..."
                  maxLength={10}
                  className="w-32 min-h-[38px] rounded-lg bg-[#0C0D10] border border-white/10 px-2.5 text-xs font-mono uppercase text-white"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg bg-[#222632] hover:bg-[#3B82F6] text-xs font-semibold text-white"
                >
                  Join
                </button>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#181B22] hover:bg-[#222632] text-xs text-[#9CA3AF] hover:text-white"
                >
                  Refresh
                </button>
              </form>
            </div>

            <div className="space-y-2">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#181B22] border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#E58E26]/15 border border-[#E58E26]/35 text-[11px] font-mono font-bold text-[#F59E0B]">
                        {m.format === 'custom' ? `${m.teamSize}v${m.teamSize} Custom` : m.format.toUpperCase()}
                      </span>
                      <span className="text-sm font-semibold text-white truncate">{m.title}</span>
                      <span className="text-[11px] font-mono text-[#9CA3AF]">#{m.code}</span>
                    </div>
                    <div className="text-xs text-[#D1D5DB] truncate">Theme: {m.theme}</div>
                    <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#9CA3AF]">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {m.playerCount}/{m.maxPlayers} designers
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3 h-3" />
                        {m.spectatorCount} spectating
                      </span>
                      <span className="uppercase text-white/80">{m.status}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onJoinMatch(m.code, 'spectator');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222632] hover:bg-[#2E3444] text-xs font-semibold text-white"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Spectate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onJoinMatch(m.code);
                        onClose();
                      }}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
                    >
                      {activeMatchCode === m.code ? 'Connected' : 'Compete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
