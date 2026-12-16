import test from 'node:test';
import assert from 'node:assert/strict';
import { CompetitionStore, getFormatTeamSize } from './competitionStore.ts';

test('getFormatTeamSize resolves 1v1 through 6v6 and clamps custom matches', () => {
  assert.equal(getFormatTeamSize('1v1'), 1);
  assert.equal(getFormatTeamSize('2v2'), 2);
  assert.equal(getFormatTeamSize('3v3'), 3);
  assert.equal(getFormatTeamSize('4v4'), 4);
  assert.equal(getFormatTeamSize('5v5'), 5);
  assert.equal(getFormatTeamSize('6v6'), 6);
  assert.equal(getFormatTeamSize('custom', 8), 8);
  assert.equal(getFormatTeamSize('custom', 99), 12);
});

test('competition match flow: 2v2 assignment, spectators, team-scoped chat, voting & winner', () => {
  const store = new CompetitionStore(false);
  const match = store.createMatch({
    title: 'Obsidian Capsule',
    theme: 'Techwear Cargo Hoodie',
    format: '2v2',
    durationSec: 120,
    hostUser: {
      userId: 'u1',
      displayName: 'KairoTailor',
      handle: 'kairotailor',
      avatarUrl: '',
      verifiedCreator: true,
    },
  });

  // u1 is on alpha; join u2 -> bravo, u3 -> alpha, u4 -> bravo, u5 -> spectator
  const j2 = store.joinMatch({
    code: match.code,
    user: { userId: 'u2', displayName: 'Nova', handle: 'nova', avatarUrl: '', verifiedCreator: true },
  });
  const j3 = store.joinMatch({
    code: match.code,
    user: { userId: 'u3', displayName: 'Rex', handle: 'rex', avatarUrl: '', verifiedCreator: false },
  });
  const j4 = store.joinMatch({
    code: match.code,
    user: { userId: 'u4', displayName: 'Mina', handle: 'mina', avatarUrl: '', verifiedCreator: false },
  });
  const j5 = store.joinMatch({
    code: match.code,
    user: { userId: 'u5', displayName: 'SpecOne', handle: 'specone', avatarUrl: '', verifiedCreator: false },
  });

  assert.equal(j2.assignedTeam, 'bravo');
  assert.equal(j3.assignedTeam, 'alpha');
  assert.equal(j4.assignedTeam, 'bravo');
  assert.equal(j5.assignedTeam, 'spectator');

  // Start match
  const t0 = 1_000_000;
  const started = store.startMatch(match.code, 'u1', t0);
  assert.equal(started.ok, true);
  assert.equal(match.status, 'live');
  assert.equal(match.endsAt, t0 + 120_000);

  // Team-scoped chat vs All-chat visibility
  store.addChatMessage({
    code: match.code,
    id: 'mc-1',
    senderId: 'u1',
    channel: 'team',
    text: 'Alpha secret sleeve trim plan',
  });
  store.addChatMessage({
    code: match.code,
    id: 'mc-2',
    senderId: 'u2',
    channel: 'all',
    text: 'Good luck Alpha!',
  });

  const alphaFeed = store.getVisibleChatForUser(match, 'u3').map((m) => m.text);
  const bravoFeed = store.getVisibleChatForUser(match, 'u2').map((m) => m.text);
  assert.equal(alphaFeed.includes('Alpha secret sleeve trim plan'), true);
  assert.equal(bravoFeed.includes('Alpha secret sleeve trim plan'), false);
  assert.equal(bravoFeed.includes('Good luck Alpha!'), true);

  // Update design preview for spectator feed
  store.updateDesignProgress(match.code, 'u1', {
    previewDataUrl: 'data:image/png;base64,AAA',
    bumpStroke: true,
  });
  assert.equal(match.participants.find((p) => p.userId === 'u1')?.strokeCount, 1);

  // Timer expires -> enters voting
  const transitioned = store.tickTimers(t0 + 125_000);
  assert.equal(transitioned.length, 1);
  assert.equal(match.status, 'voting');

  // Spectator & players vote
  store.castVote(match.code, 'u5', 'alpha');
  store.castVote(match.code, 'u3', 'alpha');
  store.castVote(match.code, 'u2', 'bravo');

  // Finalize voting
  store.tickTimers(t0 + 200_000);
  assert.equal(match.status, 'finished');
  assert.equal(match.winnerTeam, 'alpha');
});
