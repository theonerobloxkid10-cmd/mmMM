import test from 'node:test';
import assert from 'node:assert/strict';
import { FriendsStore, getDmThreadId, normalizeHandle } from './friendsStore.ts';

test('normalizeHandle and getDmThreadId are deterministic and symmetric', () => {
  assert.equal(normalizeHandle('  @NovaStitch  '), 'novastitch');
  assert.equal(getDmThreadId('user-a', 'user-b'), getDmThreadId('user-b', 'user-a'));
});

test('friend request lifecycle: send, prevent duplicate, accept, message, unread, remove', () => {
  const store = new FriendsStore(false);
  store.registerOrUpdateUser({
    id: 'u-1',
    displayName: 'KairoTailor',
    handle: '@kairotailor',
    avatarUrl: '',
    verifiedCreator: true,
    creatorPlatform: 'roblox',
    online: true,
  });
  store.registerOrUpdateUser({
    id: 'u-2',
    displayName: 'NovaStitch',
    handle: 'novastitch',
    avatarUrl: '',
    verifiedCreator: false,
    online: true,
  });

  // Cannot add self
  const selfReq = store.sendFriendRequest('u-1', '@kairotailor');
  assert.equal(selfReq.ok, false);
  assert.equal(selfReq.status, 'invalid');

  // Send request to @novastitch
  const req1 = store.sendFriendRequest('u-1', '@NovaStitch');
  assert.equal(req1.ok, true);
  assert.equal(req1.status, 'requested');

  // Duplicate request stays idempotent
  const dupReq = store.sendFriendRequest('u-1', 'novastitch');
  assert.equal(dupReq.ok, true);
  assert.equal(dupReq.status, 'already_pending');

  // Non-friends cannot DM
  const blockedDm = store.sendDirectMessage({
    id: 'dm-0',
    senderId: 'u-1',
    recipientId: 'u-2',
    text: 'Hey!',
  });
  assert.equal(blockedDm.ok, false);

  const snapU2Before = store.getSocialSnapshot('u-2');
  assert.equal(snapU2Before.incomingRequests.length, 1);
  const reqId = snapU2Before.incomingRequests[0].id;

  // Accept request
  const accepted = store.respondToFriendRequest('u-2', reqId, true);
  assert.equal(accepted.ok, true);
  assert.equal(store.areFriends('u-1', 'u-2'), true);

  // Send DM + room invite and verify idempotent duplicate handling
  const dm1 = store.sendDirectMessage({
    id: 'dm-1',
    senderId: 'u-1',
    recipientId: 'u-2',
    text: 'Check out this hoodie texture',
    roomInviteCode: 'drop26',
  });
  assert.equal(dm1.ok, true);
  assert.equal(dm1.duplicate, false);
  assert.equal(dm1.message?.roomInviteCode, 'DROP26');

  const dmDup = store.sendDirectMessage({
    id: 'dm-1',
    senderId: 'u-1',
    recipientId: 'u-2',
    text: 'Check out this hoodie texture',
  });
  assert.equal(dmDup.ok, true);
  assert.equal(dmDup.duplicate, true);

  const snapU2After = store.getSocialSnapshot('u-2');
  assert.equal(snapU2After.friends.length, 1);
  assert.equal(snapU2After.threads['u-1']?.length, 1);
  assert.equal(snapU2After.unreadByFriendId['u-1'], 1);

  // Mark read clears unread count
  assert.equal(store.markThreadRead('u-2', 'u-1'), true);
  assert.equal(store.getSocialSnapshot('u-2').unreadByFriendId['u-1'], 0);

  // Remove friend cleans both sides
  assert.equal(store.removeFriend('u-1', 'u-2'), true);
  assert.equal(store.areFriends('u-1', 'u-2'), false);
});

test('mutual pending friend requests auto-accept', () => {
  const store = new FriendsStore(false);
  store.registerOrUpdateUser({
    id: 'u-a',
    displayName: 'Alpha',
    handle: 'alpha',
    avatarUrl: '',
    verifiedCreator: false,
    online: true,
  });
  store.registerOrUpdateUser({
    id: 'u-b',
    displayName: 'Beta',
    handle: 'beta',
    avatarUrl: '',
    verifiedCreator: false,
    online: true,
  });

  store.sendFriendRequest('u-a', 'beta');
  const mutual = store.sendFriendRequest('u-b', 'alpha');
  assert.equal(mutual.ok, true);
  assert.equal(mutual.status, 'auto_accepted');
  assert.equal(store.areFriends('u-a', 'u-b'), true);
});
