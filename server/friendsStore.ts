import type {
  DirectMessageEntry,
  FriendRequestEntry,
  SocialStateSnapshot,
  SocialUserSummary,
  StudioMode,
} from '../src/types/studio.ts';

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function getDmThreadId(userA: string, userB: string): string {
  return [userA, userB].sort().join('__');
}

interface StoredFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAt: number;
}

export interface FriendRequestActionResult {
  ok: boolean;
  status: 'requested' | 'auto_accepted' | 'already_pending' | 'already_friends' | 'not_found' | 'invalid';
  message: string;
  affectedUserIds: string[];
}

export interface DirectMessageSendResult {
  ok: boolean;
  duplicate: boolean;
  error?: string;
  message?: DirectMessageEntry;
}

const MAX_THREAD_MESSAGES = 200;

export class FriendsStore {
  private users = new Map<string, SocialUserSummary>();
  private friendships = new Map<string, Set<string>>();
  private requests = new Map<string, StoredFriendRequest>();
  private threads = new Map<string, DirectMessageEntry[]>();
  private unreadByUser = new Map<string, Map<string, number>>();

  constructor(seedDirectory = true) {
    if (seedDirectory) {
      this.seedCreatorDirectory();
    }
  }

  private seedCreatorDirectory() {
    const seeds: SocialUserSummary[] = [
      {
        id: 'dir-loomweaver',
        displayName: 'LoomWeaver',
        handle: 'loomweaver',
        avatarUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
        verifiedCreator: true,
        creatorPlatform: 'roblox',
        online: false,
        activeMode: '3d',
        roomCode: null,
      },
      {
        id: 'dir-seamcraft',
        displayName: 'SeamCraft Studio',
        handle: 'seamcraft',
        avatarUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
        verifiedCreator: true,
        creatorPlatform: 'tiktok',
        online: false,
        activeMode: '2d',
        roomCode: null,
      },
    ];

    for (const user of seeds) {
      this.users.set(user.id, user);
    }
  }

  private ensureFriendshipSet(userId: string): Set<string> {
    let set = this.friendships.get(userId);
    if (!set) {
      set = new Set<string>();
      this.friendships.set(userId, set);
    }
    return set;
  }

  private ensureUnreadMap(userId: string): Map<string, number> {
    let map = this.unreadByUser.get(userId);
    if (!map) {
      map = new Map<string, number>();
      this.unreadByUser.set(userId, map);
    }
    return map;
  }

  registerOrUpdateUser(
    profile: Omit<SocialUserSummary, 'online' | 'activeMode' | 'roomCode'> & {
      online?: boolean;
      activeMode?: StudioMode;
      roomCode?: string | null;
    }
  ): SocialUserSummary {
    const existing = this.users.get(profile.id);
    const cleanHandle = normalizeHandle(profile.handle) || profile.id.toLowerCase();

    // If a seeded offline directory entry uses the same handle with a different ID, remove the placeholder
    for (const [otherId, otherUser] of this.users.entries()) {
      if (otherId !== profile.id && otherId.startsWith('dir-') && otherUser.handle === cleanHandle) {
        this.users.delete(otherId);
      }
    }

    const updated: SocialUserSummary = {
      id: profile.id,
      displayName: profile.displayName.trim() || existing?.displayName || 'Creator',
      handle: cleanHandle,
      avatarUrl: profile.avatarUrl || existing?.avatarUrl || '',
      bannerUrl: profile.bannerUrl ?? existing?.bannerUrl,
      verifiedCreator: profile.verifiedCreator,
      creatorPlatform: profile.creatorPlatform,
      online: profile.online ?? existing?.online ?? false,
      activeMode: profile.activeMode ?? existing?.activeMode ?? '2d',
      roomCode: profile.roomCode !== undefined ? profile.roomCode : existing?.roomCode ?? null,
    };

    this.users.set(updated.id, updated);
    return updated;
  }

  setUserOnline(userId: string, online: boolean): string[] {
    const user = this.users.get(userId);
    if (!user) return [];
    this.users.set(userId, {
      ...user,
      online,
      roomCode: online ? user.roomCode : null,
    });
    return Array.from(this.ensureFriendshipSet(userId));
  }

  setUserModeAndRoom(
    userId: string,
    patch: { activeMode?: StudioMode; roomCode?: string | null }
  ): string[] {
    const user = this.users.get(userId);
    if (!user) return [];
    this.users.set(userId, {
      ...user,
      activeMode: patch.activeMode ?? user.activeMode,
      roomCode: patch.roomCode !== undefined ? patch.roomCode : user.roomCode,
    });
    return Array.from(this.ensureFriendshipSet(userId));
  }

  getFriendIds(userId: string): string[] {
    return Array.from(this.ensureFriendshipSet(userId));
  }

  areFriends(userA: string, userB: string): boolean {
    return this.ensureFriendshipSet(userA).has(userB);
  }

  findUserByHandleOrId(handleOrId: string): SocialUserSummary | null {
    const raw = handleOrId.trim();
    if (!raw) return null;
    const direct = this.users.get(raw);
    if (direct) return direct;

    const clean = normalizeHandle(raw);
    if (!clean) return null;

    // Prefer online users first if handles collide
    let fallback: SocialUserSummary | null = null;
    for (const user of this.users.values()) {
      if (user.handle === clean) {
        if (user.online) return user;
        fallback = user;
      }
    }
    return fallback;
  }

  searchUsers(query: string, excludeUserId: string): SocialUserSummary[] {
    const clean = normalizeHandle(query);
    const friends = this.ensureFriendshipSet(excludeUserId);
    const matches: SocialUserSummary[] = [];

    for (const user of this.users.values()) {
      if (user.id === excludeUserId) continue;
      if (
        !clean ||
        user.handle.includes(clean) ||
        user.displayName.toLowerCase().includes(clean)
      ) {
        matches.push(user);
      }
    }

    return matches
      .sort((a, b) => {
        const aFriend = friends.has(a.id) ? 1 : 0;
        const bFriend = friends.has(b.id) ? 1 : 0;
        if (aFriend !== bFriend) return aFriend - bFriend;
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      })
      .slice(0, 12);
  }

  sendFriendRequest(fromUserId: string, targetHandleOrId: string): FriendRequestActionResult {
    const sender = this.users.get(fromUserId);
    if (!sender) {
      return {
        ok: false,
        status: 'invalid',
        message: 'Sign in first before sending friend requests.',
        affectedUserIds: [],
      };
    }

    const target = this.findUserByHandleOrId(targetHandleOrId);
    if (!target) {
      return {
        ok: false,
        status: 'not_found',
        message: `No creator found matching "${targetHandleOrId.trim()}". Ask them to open AtelierBlox first.`,
        affectedUserIds: [fromUserId],
      };
    }

    if (target.id === fromUserId) {
      return {
        ok: false,
        status: 'invalid',
        message: 'You cannot add yourself as a friend.',
        affectedUserIds: [fromUserId],
      };
    }

    if (this.areFriends(fromUserId, target.id)) {
      return {
        ok: false,
        status: 'already_friends',
        message: `You are already friends with @${target.handle}.`,
        affectedUserIds: [fromUserId],
      };
    }

    // Check for reverse pending request (mutual request -> auto-accept)
    for (const req of this.requests.values()) {
      if (req.fromUserId === target.id && req.toUserId === fromUserId) {
        this.requests.delete(req.id);
        this.ensureFriendshipSet(fromUserId).add(target.id);
        this.ensureFriendshipSet(target.id).add(fromUserId);
        return {
          ok: true,
          status: 'auto_accepted',
          message: `You and @${target.handle} are now friends.`,
          affectedUserIds: [fromUserId, target.id],
        };
      }
      if (req.fromUserId === fromUserId && req.toUserId === target.id) {
        return {
          ok: true,
          status: 'already_pending',
          message: `Friend request to @${target.handle} is already pending.`,
          affectedUserIds: [fromUserId],
        };
      }
    }

    const id = `fr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.requests.set(id, {
      id,
      fromUserId,
      toUserId: target.id,
      createdAt: Date.now(),
    });

    return {
      ok: true,
      status: 'requested',
      message: `Friend request sent to @${target.handle}.`,
      affectedUserIds: [fromUserId, target.id],
    };
  }

  respondToFriendRequest(
    userId: string,
    requestId: string,
    accept: boolean
  ): { ok: boolean; affectedUserIds: string[] } {
    const req = this.requests.get(requestId);
    if (!req) return { ok: false, affectedUserIds: [] };

    if (accept) {
      if (req.toUserId !== userId) return { ok: false, affectedUserIds: [] };
      this.requests.delete(requestId);
      this.ensureFriendshipSet(req.fromUserId).add(req.toUserId);
      this.ensureFriendshipSet(req.toUserId).add(req.fromUserId);
      return { ok: true, affectedUserIds: [req.fromUserId, req.toUserId] };
    }

    // Decline (by recipient) or cancel (by sender)
    if (req.toUserId !== userId && req.fromUserId !== userId) {
      return { ok: false, affectedUserIds: [] };
    }
    this.requests.delete(requestId);
    return { ok: true, affectedUserIds: [req.fromUserId, req.toUserId] };
  }

  removeFriend(userId: string, friendId: string): boolean {
    const setA = this.ensureFriendshipSet(userId);
    const setB = this.ensureFriendshipSet(friendId);
    const hadA = setA.delete(friendId);
    const hadB = setB.delete(userId);
    this.ensureUnreadMap(userId).delete(friendId);
    this.ensureUnreadMap(friendId).delete(userId);
    return hadA || hadB;
  }

  sendDirectMessage(input: {
    id: string;
    senderId: string;
    recipientId: string;
    text: string;
    roomInviteCode?: string;
  }): DirectMessageSendResult {
    const sender = this.users.get(input.senderId);
    const recipient = this.users.get(input.recipientId);
    if (!sender || !recipient) {
      return { ok: false, duplicate: false, error: 'Friend user not found.' };
    }
    if (!this.areFriends(input.senderId, input.recipientId)) {
      return {
        ok: false,
        duplicate: false,
        error: 'You can only send direct messages to accepted friends.',
      };
    }

    const cleanInvite = input.roomInviteCode?.trim().toUpperCase() || undefined;
    const rawText = input.text.trim().slice(0, 1000);
    const text = rawText || (cleanInvite ? `Join my design room (${cleanInvite})` : '');
    if (!text) {
      return { ok: false, duplicate: false, error: 'Message cannot be empty.' };
    }

    const threadId = getDmThreadId(input.senderId, input.recipientId);
    const list = this.threads.get(threadId) || [];
    const existing = list.find((m) => m.id === input.id);
    if (existing) {
      return { ok: true, duplicate: true, message: existing };
    }

    const message: DirectMessageEntry = {
      id: input.id,
      threadId,
      senderId: sender.id,
      senderName: sender.displayName,
      senderVerified: sender.verifiedCreator,
      recipientId: recipient.id,
      text,
      roomInviteCode: cleanInvite,
      createdAt: Date.now(),
    };

    const nextList = [...list, message];
    if (nextList.length > MAX_THREAD_MESSAGES) {
      nextList.splice(0, nextList.length - MAX_THREAD_MESSAGES);
    }
    this.threads.set(threadId, nextList);

    const unread = this.ensureUnreadMap(recipient.id);
    unread.set(sender.id, (unread.get(sender.id) || 0) + 1);

    return { ok: true, duplicate: false, message };
  }

  markThreadRead(userId: string, friendId: string): boolean {
    const unread = this.ensureUnreadMap(userId);
    if (!unread.has(friendId) || unread.get(friendId) === 0) {
      return false;
    }
    unread.set(friendId, 0);
    return true;
  }

  getSocialSnapshot(userId: string): SocialStateSnapshot {
    const friendSet = this.ensureFriendshipSet(userId);
    const friends: SocialUserSummary[] = [];

    for (const friendId of friendSet) {
      const friend = this.users.get(friendId);
      if (friend) friends.push(friend);
    }

    friends.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });

    const incomingRequests: FriendRequestEntry[] = [];
    const outgoingRequests: FriendRequestEntry[] = [];
    const pendingUserIds = new Set<string>();

    for (const req of this.requests.values()) {
      const fromUser = this.users.get(req.fromUserId);
      const toUser = this.users.get(req.toUserId);
      if (!fromUser || !toUser) continue;

      if (req.toUserId === userId) {
        incomingRequests.push({ id: req.id, fromUser, toUser, createdAt: req.createdAt });
        pendingUserIds.add(req.fromUserId);
      } else if (req.fromUserId === userId) {
        outgoingRequests.push({ id: req.id, fromUser, toUser, createdAt: req.createdAt });
        pendingUserIds.add(req.toUserId);
      }
    }

    incomingRequests.sort((a, b) => b.createdAt - a.createdAt);
    outgoingRequests.sort((a, b) => b.createdAt - a.createdAt);

    const threads: Record<string, DirectMessageEntry[]> = {};
    for (const friend of friends) {
      const threadId = getDmThreadId(userId, friend.id);
      threads[friend.id] = [...(this.threads.get(threadId) || [])];
    }

    const unreadByFriendId: Record<string, number> = {};
    const unreadMap = this.ensureUnreadMap(userId);
    for (const friend of friends) {
      unreadByFriendId[friend.id] = unreadMap.get(friend.id) || 0;
    }

    const directorySuggestions = Array.from(this.users.values())
      .filter(
        (u) => u.id !== userId && !friendSet.has(u.id) && !pendingUserIds.has(u.id)
      )
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      })
      .slice(0, 6);

    return {
      friends,
      incomingRequests,
      outgoingRequests,
      threads,
      unreadByFriendId,
      directorySuggestions,
    };
  }
}
