import React, { useEffect, useState } from 'react';
import { X, Users, Lock, Globe, Plus, ArrowRight, Copy, Check } from 'lucide-react';
import type { RoomSummary } from '../types/studio';

interface MultiplayerModalProps {
  activeRoomCode: string | null;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  activeRoomCode,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}) => {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/rooms');
      const data = (await res.json()) as { rooms?: RoomSummary[] };
      if (Array.isArray(data.rooms)) {
        setRooms(data.rooms);
      }
    } catch {
      setError('Could not load public rooms.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomName.trim();
    if (!clean) {
      setError('Enter a room name.');
      return;
    }
    setError('');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean, isPrivate }),
      });
      const data = (await res.json()) as { room?: RoomSummary; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || 'Failed to create room.');
        return;
      }
      onJoinRoom(data.room.code);
      onClose();
    } catch {
      setError('Failed to create room.');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) {
      setError('Enter an invite code.');
      return;
    }
    setError('');
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}`);
      const data = (await res.json()) as { room?: RoomSummary; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || `Room "${clean}" not found.`);
        return;
      }
      onJoinRoom(data.room.code);
      onClose();
    } catch {
      setError('Failed to verify invite code.');
    }
  };

  const copyInviteLink = () => {
    if (!activeRoomCode) return;
    const url = `${window.location.origin}?room=${activeRoomCode}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="multiplayer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#13151B] border border-white/10 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#E58E26]" />
            <h2 id="multiplayer-modal-title" className="font-display text-lg font-bold text-white">
              Multiplayer Design Rooms
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close multiplayer lobby"
            onClick={onClose}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {activeRoomCode && (
            <div className="rounded-xl bg-[#181C26] border border-[#E58E26]/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[#9CA3AF]">Currently Connected</div>
                <div className="font-mono text-sm font-bold text-white">
                  Room Code: {activeRoomCode}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222632] hover:bg-[#2C3140] text-xs font-medium text-white"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLeaveRoom();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs font-medium text-red-400"
                >
                  Leave Room
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          {/* Create & Join Forms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-xl bg-[#181B22] border border-white/8 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-white">Create New Room</div>
              <input
                type="text"
                aria-label="New room name"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Winter Capsule Drop"
                maxLength={40}
                className="w-full rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E58E26]"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsPrivate((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#C4C9D4] hover:text-white"
                >
                  {isPrivate ? <Lock className="w-3.5 h-3.5 text-[#E58E26]" /> : <Globe className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{isPrivate ? 'Private (Invite Code)' : 'Public Lobby'}</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create</span>
                </button>
              </div>
            </form>

            <form
              onSubmit={handleJoinByCode}
              className="rounded-xl bg-[#181B22] border border-white/8 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-white">Join by Invite Code</div>
              <input
                type="text"
                aria-label="Room invite code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. DROP26"
                maxLength={10}
                className="w-full rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs font-mono uppercase text-white focus:outline-none focus:border-[#E58E26]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-semibold text-white"
                >
                  <span>Join Room</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* Public Rooms List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>Public Rooms</span>
              <button type="button" onClick={fetchRooms} className="hover:text-white">
                Refresh
              </button>
            </div>
            {loading ? (
              <div className="text-xs text-[#6B7280] py-4">Loading active rooms...</div>
            ) : rooms.length === 0 ? (
              <div className="text-xs text-[#6B7280] py-4">No public rooms active yet.</div>
            ) : (
              <div className="space-y-2">
                {rooms.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-[#181B22] border border-white/8 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{r.name}</div>
                      <div className="text-xs text-[#9CA3AF] font-mono">
                        Code: {r.code} · {r.memberCount} online · {r.templateType.toUpperCase()} / {r.garment3D}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onJoinRoom(r.code);
                        onClose();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-xs font-semibold text-white transition-colors"
                    >
                      {activeRoomCode === r.code ? 'Connected' : 'Join'}
                    </button>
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
