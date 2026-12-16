import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  MessageSquare,
  Send,
  UserMinus,
  UserPlus,
  Users,
  X,
  DoorOpen,
} from 'lucide-react';
import type {
  DirectMessageEntry,
  SocialStateSnapshot,
  SocialUserSummary,
  UserProfile,
} from '../types/studio';
import { VerifiedCreatorBadge } from './BrandIcons';

interface FriendsTabPanelProps {
  currentUser: UserProfile;
  roomCode: string | null;
  socialState: SocialStateSnapshot;
  searchResults: SocialUserSummary[];
  feedback: { ok: boolean; message: string } | null;
  onClearFeedback: () => void;
  onSearchUsers: (query: string) => void;
  onSendFriendRequest: (targetHandleOrId: string) => void;
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onRemoveFriend: (friendId: string) => void;
  onSendDirectMessage: (recipientId: string, text: string, roomInviteCode?: string) => void;
  onMarkThreadRead: (friendId: string) => void;
  onJoinRoomCode: (code: string) => void;
}

function formatMessageTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const FriendsTabPanel: React.FC<FriendsTabPanelProps> = ({
  currentUser,
  roomCode,
  socialState,
  searchResults,
  feedback,
  onClearFeedback,
  onSearchUsers,
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFriend,
  onSendDirectMessage,
  onMarkThreadRead,
  onJoinRoomCode,
}) => {
  const [handleInput, setHandleInput] = useState('');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [dmInput, setDmInput] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const selectedFriend = useMemo(
    () => socialState.friends.find((f) => f.id === selectedFriendId) || null,
    [socialState.friends, selectedFriendId]
  );

  const activeThread: DirectMessageEntry[] = useMemo(() => {
    if (!selectedFriend) return [];
    return socialState.threads[selectedFriend.id] || [];
  }, [selectedFriend, socialState.threads]);

  // Clear unread counter whenever viewing a friend's chat and new messages arrive
  useEffect(() => {
    if (!selectedFriend) return;
    const unread = socialState.unreadByFriendId[selectedFriend.id] || 0;
    if (unread > 0) {
      onMarkThreadRead(selectedFriend.id);
    }
  }, [selectedFriend, activeThread.length, socialState.unreadByFriendId, onMarkThreadRead]);

  // Scroll DM thread to bottom on open or new message
  useEffect(() => {
    if (selectedFriend && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ block: 'end' });
    }
  }, [selectedFriend, activeThread.length]);

  const handleOpenChat = (friendId: string) => {
    setSelectedFriendId(friendId);
    onMarkThreadRead(friendId);
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handleInput.trim();
    if (!clean) return;
    onSendFriendRequest(clean);
    setHandleInput('');
    onSearchUsers('');
  };

  const handleDmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFriend) return;
    const clean = dmInput.trim();
    if (!clean) return;
    onSendDirectMessage(selectedFriend.id, clean);
    setDmInput('');
  };

  const friendAndPendingIds = useMemo(() => {
    const ids = new Set<string>([currentUser.id]);
    for (const f of socialState.friends) ids.add(f.id);
    for (const r of socialState.incomingRequests) ids.add(r.fromUser.id);
    for (const r of socialState.outgoingRequests) ids.add(r.toUser.id);
    return ids;
  }, [
    currentUser.id,
    socialState.friends,
    socialState.incomingRequests,
    socialState.outgoingRequests,
  ]);

  const filteredSearchMatches = useMemo(() => {
    if (!handleInput.trim()) return [];
    return searchResults.filter((u) => !friendAndPendingIds.has(u.id)).slice(0, 4);
  }, [handleInput, searchResults, friendAndPendingIds]);

  // VIEW 2: ACTIVE 1-ON-1 FRIENDS CHAT THREAD
  if (selectedFriend) {
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Chat Thread Header */}
        <div className="p-3 border-b border-white/8 bg-[#151821] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label="Back to friends list"
              onClick={() => setSelectedFriendId(null)}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#1D212B] hover:bg-[#272C38] text-[#D1D5DB] hover:text-white shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img
              src={selectedFriend.avatarUrl}
              alt={selectedFriend.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-semibold text-white truncate">
                <span className="truncate">{selectedFriend.displayName}</span>
                {selectedFriend.verifiedCreator && (
                  <VerifiedCreatorBadge platform={selectedFriend.creatorPlatform} size="xs" />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono truncate">
                <span className={selectedFriend.online ? 'text-emerald-400' : 'text-[#6B7280]'}>
                  {selectedFriend.online
                    ? `Online · ${selectedFriend.activeMode.toUpperCase()}`
                    : 'Offline'}
                </span>
                {selectedFriend.roomCode && (
                  <span className="text-[#E58E26]">· {selectedFriend.roomCode}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {roomCode && selectedFriend.roomCode !== roomCode && (
              <button
                type="button"
                onClick={() =>
                  onSendDirectMessage(
                    selectedFriend.id,
                    `Join my design room (${roomCode})`,
                    roomCode
                  )
                }
                title={`Invite to room ${roomCode}`}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#E58E26]/15 hover:bg-[#E58E26]/25 border border-[#E58E26]/40 text-[11px] font-semibold text-[#F59E0B] whitespace-nowrap"
              >
                Invite
              </button>
            )}
            {selectedFriend.roomCode && selectedFriend.roomCode !== roomCode && (
              <button
                type="button"
                onClick={() => onJoinRoomCode(selectedFriend.roomCode!)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-[11px] font-semibold text-white whitespace-nowrap"
              >
                Join {selectedFriend.roomCode}
              </button>
            )}
            <button
              type="button"
              aria-label={`Remove ${selectedFriend.displayName} from friends`}
              title="Remove Friend"
              onClick={() => {
                onRemoveFriend(selectedFriend.id);
                setSelectedFriendId(null);
              }}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-[#1D212B] hover:bg-red-500/20 text-[#9CA3AF] hover:text-red-400"
            >
              <UserMinus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Thread Messages */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {activeThread.length === 0 ? (
            <div className="rounded-xl bg-[#151820] border border-white/8 p-4 text-center space-y-1.5 my-4">
              <MessageSquare className="w-5 h-5 text-[#E58E26] mx-auto" />
              <div className="text-xs font-semibold text-white">
                Chat with @{selectedFriend.handle}
              </div>
              <p className="text-[11px] text-[#9CA3AF]">
                Share clothing ideas, feedback, or room invites in real time.
              </p>
            </div>
          ) : (
            activeThread.map((msg) => {
              const isMe = msg.senderId === currentUser.id;
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl p-2.5 text-xs space-y-1.5 border ${
                    isMe
                      ? 'bg-[#1D2230] border-[#E58E26]/25 ml-6'
                      : 'bg-[#161920] border-white/8 mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-white truncate">
                      <span className="truncate">{msg.senderName}</span>
                      {msg.senderVerified && <VerifiedCreatorBadge size="xs" />}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[#6B7280] shrink-0">
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-[#E5E7EB] leading-relaxed break-words whitespace-pre-wrap">
                    {msg.text}
                  </p>
                  {msg.roomInviteCode && (
                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-white/8">
                      <span className="text-[11px] font-mono text-[#F59E0B]">
                        Room {msg.roomInviteCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => onJoinRoomCode(msg.roomInviteCode!)}
                        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E58E26] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#0C0D10]"
                      >
                        <DoorOpen className="w-3 h-3" />
                        <span>{roomCode === msg.roomInviteCode ? 'Joined' : 'Join Room'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Direct Message Composer */}
        <form
          onSubmit={handleDmSubmit}
          className="p-3 border-t border-white/8 bg-[#14171F] flex items-center gap-1.5"
        >
          <input
            type="text"
            aria-label={`Direct message to ${selectedFriend.displayName}`}
            value={dmInput}
            onChange={(e) => setDmInput(e.target.value)}
            placeholder={`Message @${selectedFriend.handle}...`}
            maxLength={1000}
            className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
          />
          <button
            type="submit"
            aria-label="Send direct message"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[#0C0D10]"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  // VIEW 1: FRIENDS DIRECTORY, REQUESTS & ADD BY HANDLE
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Add Friend Header */}
      <form
        onSubmit={handleAddFriendSubmit}
        className="p-3 border-b border-white/8 bg-[#151821] space-y-2"
      >
        <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
          <span>Your handle: @{currentUser.handle}</span>
          <span className="font-mono tabular-nums">
            {socialState.friends.filter((f) => f.online).length}/{socialState.friends.length} online
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            aria-label="Add friend by handle"
            value={handleInput}
            onChange={(e) => {
              const val = e.target.value;
              setHandleInput(val);
              onSearchUsers(val);
              if (feedback) onClearFeedback();
            }}
            placeholder="Add friend by @handle..."
            className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
          />
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {/* Live Search Suggestions */}
        {filteredSearchMatches.length > 0 && (
          <div className="rounded-lg bg-[#0C0D10] border border-white/10 divide-y divide-white/6">
            {filteredSearchMatches.map((match) => (
              <div
                key={match.id}
                className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 font-medium text-white truncate">
                    <span className="truncate">{match.displayName}</span>
                    {match.verifiedCreator && (
                      <VerifiedCreatorBadge platform={match.creatorPlatform} size="xs" />
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
                    @{match.handle} · {match.online ? 'Online' : 'Offline'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSendFriendRequest(match.handle);
                    setHandleInput('');
                    onSearchUsers('');
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-[11px] font-semibold text-white shrink-0"
                >
                  Request
                </button>
              </div>
            ))}
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-lg px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 border ${
              feedback.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <span className="break-words">{feedback.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={onClearFeedback}
              className="text-current opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </form>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Incoming Friend Requests */}
        {socialState.incomingRequests.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-[#F59E0B] font-mono tabular-nums">
              Incoming Requests ({socialState.incomingRequests.length})
            </div>
            <div className="space-y-1.5">
              {socialState.incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-[#161920] border border-[#E58E26]/30 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={req.fromUser.avatarUrl}
                      alt={req.fromUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-semibold text-white truncate">
                        <span className="truncate">{req.fromUser.displayName}</span>
                        {req.fromUser.verifiedCreator && (
                          <VerifiedCreatorBadge platform={req.fromUser.creatorPlatform} size="xs" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
                        @{req.fromUser.handle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Accept friend request from ${req.fromUser.displayName}`}
                      onClick={() => onAcceptRequest(req.id)}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#0C0D10]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Decline friend request from ${req.fromUser.displayName}`}
                      onClick={() => onDeclineRequest(req.id)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-[#222632] hover:bg-red-500/20 text-[#9CA3AF] hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Outgoing Requests */}
        {socialState.outgoingRequests.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-[#9CA3AF] font-mono tabular-nums">
              Sent Requests ({socialState.outgoingRequests.length})
            </div>
            <div className="space-y-1.5">
              {socialState.outgoingRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-[#151820] border border-white/8 px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-white">{req.toUser.displayName}</span>{' '}
                    <span className="text-[11px] font-mono text-[#9CA3AF]">
                      @{req.toUser.handle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeclineRequest(req.id)}
                    className="min-h-[32px] px-2 py-1 rounded bg-[#222632] hover:bg-white/10 text-[11px] text-[#9CA3AF] hover:text-white shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Accepted Friends List */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[#9CA3AF] font-mono tabular-nums">
            Friends ({socialState.friends.length})
          </div>

          {socialState.friends.length === 0 ? (
            <div className="rounded-xl bg-[#151820] border border-white/8 p-4 text-center space-y-1.5">
              <Users className="w-5 h-5 text-[#9CA3AF] mx-auto" />
              <div className="text-xs font-semibold text-white">No friends added yet</div>
              <p className="text-[11px] text-[#9CA3AF]">
                Enter a collaborator&apos;s @handle above to add them and open real-time Friends Chat.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {socialState.friends.map((friend) => {
                const unread = socialState.unreadByFriendId[friend.id] || 0;
                const thread = socialState.threads[friend.id] || [];
                const lastMsg = thread[thread.length - 1];
                return (
                  <div
                    key={friend.id}
                    className="rounded-xl bg-[#161920] border border-white/8 hover:border-white/20 p-2.5 space-y-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenChat(friend.id)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <img
                          src={friend.avatarUrl}
                          alt={friend.displayName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-xs font-semibold text-white truncate">
                            <span className="truncate">{friend.displayName}</span>
                            {friend.verifiedCreator && (
                              <VerifiedCreatorBadge
                                platform={friend.creatorPlatform}
                                size="xs"
                              />
                            )}
                          </div>
                          <div className="text-[10px] font-mono truncate">
                            <span className={friend.online ? 'text-emerald-400' : 'text-[#6B7280]'}>
                              {friend.online
                                ? `Online · ${friend.activeMode.toUpperCase()}`
                                : 'Offline'}
                            </span>
                            {friend.roomCode && (
                              <span className="text-[#E58E26]"> · {friend.roomCode}</span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E58E26] text-[10px] font-mono font-bold tabular-nums text-[#0C0D10]">
                            {unread}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={`Open chat with ${friend.displayName}`}
                          onClick={() => handleOpenChat(friend.id)}
                          className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-[11px] font-semibold text-white transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>
                      </div>
                    </div>

                    {lastMsg && (
                      <div className="text-[11px] text-[#9CA3AF] truncate pl-10">
                        {lastMsg.senderId === currentUser.id ? 'You: ' : ''}
                        {lastMsg.text}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Discoverable Creators Directory */}
        {socialState.directorySuggestions.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/8">
            <div className="text-[11px] font-semibold text-[#9CA3AF]">
              Studio Creators Directory
            </div>
            <div className="space-y-1.5">
              {socialState.directorySuggestions.map((creator) => (
                <div
                  key={creator.id}
                  className="rounded-xl bg-[#151820] border border-white/8 p-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={creator.avatarUrl}
                      alt={creator.displayName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-medium text-white truncate">
                        <span className="truncate">{creator.displayName}</span>
                        {creator.verifiedCreator && (
                          <VerifiedCreatorBadge platform={creator.creatorPlatform} size="xs" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
                        @{creator.handle} ·{' '}
                        <span className={creator.online ? 'text-emerald-400' : 'text-[#6B7280]'}>
                          {creator.online ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSendFriendRequest(creator.handle)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-[11px] font-semibold text-white shrink-0"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
