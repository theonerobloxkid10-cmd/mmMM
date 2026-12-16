import type {
  ClothingTemplateType,
  CompetitionChatChannel,
  CompetitionChatMessage,
  CompetitionFormat,
  CompetitionMatch,
  CompetitionParticipant,
  CompetitionSummary,
  CompetitionTeamId,
  CreatorPlatformId,
  Garment3DType,
  StudioMode,
  VoicePeerState,
} from '../src/types/studio.ts';

export function getFormatTeamSize(format: CompetitionFormat, customSize?: number): number {
  switch (format) {
    case '1v1':
      return 1;
    case '2v2':
      return 2;
    case '3v3':
      return 3;
    case '4v4':
      return 4;
    case '5v5':
      return 5;
    case '6v6':
      return 6;
    case 'custom': {
      const n = Number(customSize || 2);
      if (!Number.isFinite(n)) return 2;
      return Math.max(1, Math.min(12, Math.floor(n)));
    }
  }
}

export interface CompetitionUserInput {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  verifiedCreator: boolean;
  creatorPlatform?: CreatorPlatformId;
  activeMode?: StudioMode;
  templateType?: ClothingTemplateType;
  garment3D?: Garment3DType;
}

const MAX_MATCH_CHAT = 150;

export class CompetitionStore {
  private matchesByCode = new Map<string, CompetitionMatch>();

  constructor(seedStarterMatches = true) {
    if (seedStarterMatches) {
      this.seedStarterMatches();
    }
  }

  private seedStarterMatches() {
    const starters: Array<{
      code: string;
      title: string;
      theme: string;
      format: CompetitionFormat;
      durationSec: number;
    }> = [
      {
        code: 'DUEL11',
        title: 'Streetwear 1v1 Showdown',
        theme: 'Cyber Tokyo Obsidian Hoodie',
        format: '1v1',
        durationSec: 180,
      },
      {
        code: 'SQUAD3',
        title: 'Creator Squad 3v3 Clash',
        theme: 'Retro Varsity Racing Jacket',
        format: '3v3',
        durationSec: 300,
      },
    ];

    for (const s of starters) {
      this.matchesByCode.set(s.code, {
        id: `match-${s.code.toLowerCase()}`,
        code: s.code,
        title: s.title,
        theme: s.theme,
        format: s.format,
        teamSize: getFormatTeamSize(s.format),
        allowSpectators: true,
        durationSec: s.durationSec,
        startedAt: null,
        endsAt: null,
        votingEndsAt: null,
        status: 'lobby',
        hostId: 'system-host',
        participants: [],
        votes: {},
        winnerTeam: null,
        chat: [
          {
            id: `sys-${s.code}`,
            matchId: `match-${s.code.toLowerCase()}`,
            senderId: 'system',
            senderName: 'Atelier Arena',
            senderVerified: false,
            team: 'spectator',
            channel: 'all',
            text: `Lobby open for ${s.format.toUpperCase()} · Theme: ${s.theme}`,
            createdAt: Date.now(),
          },
        ],
        voicePeers: [],
      });
    }
  }

  listSummaries(): CompetitionSummary[] {
    return Array.from(this.matchesByCode.values())
      .map((m) => {
        const players = m.participants.filter((p) => p.team === 'alpha' || p.team === 'bravo');
        const spectators = m.participants.filter((p) => p.team === 'spectator');
        return {
          id: m.id,
          code: m.code,
          title: m.title,
          theme: m.theme,
          format: m.format,
          teamSize: m.teamSize,
          status: m.status,
          playerCount: players.length,
          spectatorCount: spectators.length,
          maxPlayers: m.teamSize * 2,
        };
      })
      .sort((a, b) => b.playerCount + b.spectatorCount - (a.playerCount + a.spectatorCount));
  }

  getMatch(codeOrId: string): CompetitionMatch | null {
    const upper = codeOrId.trim().toUpperCase();
    const direct = this.matchesByCode.get(upper);
    if (direct) return direct;
    for (const m of this.matchesByCode.values()) {
      if (m.id === codeOrId) return m;
    }
    return null;
  }

  createMatch(input: {
    title: string;
    theme: string;
    format: CompetitionFormat;
    customTeamSize?: number;
    durationSec?: number;
    allowSpectators?: boolean;
    hostUser: CompetitionUserInput;
    requestedTeam?: CompetitionTeamId;
  }): CompetitionMatch {
    const cleanCode = `AR${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const teamSize = getFormatTeamSize(input.format, input.customTeamSize);
    const durationSec = Math.max(60, Math.min(1800, Math.floor(input.durationSec || 180)));
    const matchId = `match-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const initialTeam: CompetitionTeamId =
      input.requestedTeam === 'spectator'
        ? 'spectator'
        : input.requestedTeam === 'bravo'
          ? 'bravo'
          : 'alpha';

    const match: CompetitionMatch = {
      id: matchId,
      code: cleanCode,
      title: input.title.trim().slice(0, 48) || `${input.format.toUpperCase()} Design Match`,
      theme: input.theme.trim().slice(0, 80) || 'Streetwear Capsule Drop',
      format: input.format,
      teamSize,
      allowSpectators: input.allowSpectators !== false,
      durationSec,
      startedAt: null,
      endsAt: null,
      votingEndsAt: null,
      status: 'lobby',
      hostId: input.hostUser.userId,
      participants: [
        {
          userId: input.hostUser.userId,
          displayName: input.hostUser.displayName,
          handle: input.hostUser.handle,
          avatarUrl: input.hostUser.avatarUrl,
          verifiedCreator: input.hostUser.verifiedCreator,
          creatorPlatform: input.hostUser.creatorPlatform,
          team: initialTeam,
          ready: false,
          submitted: false,
          activeMode: input.hostUser.activeMode || '2d',
          templateType: input.hostUser.templateType || 'shirt',
          garment3D: input.hostUser.garment3D || 'hoodie',
          previewDataUrl: '',
          strokeCount: 0,
          updatedAt: Date.now(),
        },
      ],
      votes: {},
      winnerTeam: null,
      chat: [
        {
          id: `sys-${matchId}`,
          matchId,
          senderId: 'system',
          senderName: 'Atelier Arena',
          senderVerified: false,
          team: 'spectator',
          channel: 'all',
          text: `${input.hostUser.displayName} created ${input.format.toUpperCase()} match · Theme: ${input.theme.trim() || 'Streetwear Capsule Drop'}`,
          createdAt: Date.now(),
        },
      ],
      voicePeers: [],
    };

    this.matchesByCode.set(cleanCode, match);
    return match;
  }

  joinMatch(input: {
    code: string;
    user: CompetitionUserInput;
    requestedTeam?: CompetitionTeamId;
  }): { ok: boolean; error?: string; match?: CompetitionMatch; assignedTeam?: CompetitionTeamId } {
    const match = this.getMatch(input.code);
    if (!match) {
      return { ok: false, error: `Competition "${input.code}" not found.` };
    }

    const existing = match.participants.find((p) => p.userId === input.user.userId);
    if (existing) {
      existing.displayName = input.user.displayName;
      existing.handle = input.user.handle;
      existing.avatarUrl = input.user.avatarUrl;
      existing.verifiedCreator = input.user.verifiedCreator;
      existing.creatorPlatform = input.user.creatorPlatform;
      if (input.requestedTeam && match.status === 'lobby') {
        this.switchTeam(match.code, input.user.userId, input.requestedTeam);
      }
      return { ok: true, match, assignedTeam: existing.team };
    }

    const alphaCount = match.participants.filter((p) => p.team === 'alpha').length;
    const bravoCount = match.participants.filter((p) => p.team === 'bravo').length;

    let assignedTeam: CompetitionTeamId = 'spectator';

    if (input.requestedTeam === 'spectator') {
      if (!match.allowSpectators) {
        return { ok: false, error: 'Spectators are disabled in this custom match.' };
      }
      assignedTeam = 'spectator';
    } else if (match.status !== 'lobby') {
      // Late joiners spectate live/voting matches
      if (!match.allowSpectators) {
        return { ok: false, error: 'Match is already in progress and spectators are disabled.' };
      }
      assignedTeam = 'spectator';
    } else if (input.requestedTeam === 'alpha' && alphaCount < match.teamSize) {
      assignedTeam = 'alpha';
    } else if (input.requestedTeam === 'bravo' && bravoCount < match.teamSize) {
      assignedTeam = 'bravo';
    } else if (alphaCount < match.teamSize || bravoCount < match.teamSize) {
      assignedTeam = alphaCount <= bravoCount ? 'alpha' : 'bravo';
    } else if (match.allowSpectators) {
      assignedTeam = 'spectator';
    } else {
      return { ok: false, error: 'Match is full.' };
    }

    // Transfer host if starter match had system-host
    if (match.hostId === 'system-host' && assignedTeam !== 'spectator') {
      match.hostId = input.user.userId;
    }

    const participant: CompetitionParticipant = {
      userId: input.user.userId,
      displayName: input.user.displayName,
      handle: input.user.handle,
      avatarUrl: input.user.avatarUrl,
      verifiedCreator: input.user.verifiedCreator,
      creatorPlatform: input.user.creatorPlatform,
      team: assignedTeam,
      ready: false,
      submitted: false,
      activeMode: input.user.activeMode || '2d',
      templateType: input.user.templateType || 'shirt',
      garment3D: input.user.garment3D || 'hoodie',
      previewDataUrl: '',
      strokeCount: 0,
      updatedAt: Date.now(),
    };

    match.participants.push(participant);
    return { ok: true, match, assignedTeam };
  }

  leaveMatch(code: string, userId: string): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match) return null;

    match.participants = match.participants.filter((p) => p.userId !== userId);
    match.voicePeers = match.voicePeers.filter((v) => v.userId !== userId);
    delete match.votes[userId];

    if (match.hostId === userId) {
      const nextHost =
        match.participants.find((p) => p.team !== 'spectator') || match.participants[0];
      match.hostId = nextHost ? nextHost.userId : 'system-host';
    }

    return match;
  }

  switchTeam(
    code: string,
    userId: string,
    targetTeam: CompetitionTeamId
  ): { ok: boolean; error?: string; match?: CompetitionMatch } {
    const match = this.getMatch(code);
    if (!match) return { ok: false, error: 'Match not found.' };
    const participant = match.participants.find((p) => p.userId === userId);
    if (!participant) return { ok: false, error: 'Not in match.' };
    if (participant.team === targetTeam) return { ok: true, match };

    if (targetTeam === 'spectator') {
      if (!match.allowSpectators) {
        return { ok: false, error: 'Spectators are disabled in this match.' };
      }
      participant.team = 'spectator';
      participant.ready = false;
      return { ok: true, match };
    }

    if (match.status !== 'lobby') {
      return { ok: false, error: 'Cannot switch onto a competing team after match start.' };
    }

    const currentCount = match.participants.filter((p) => p.team === targetTeam).length;
    if (currentCount >= match.teamSize) {
      return {
        ok: false,
        error: `Team ${targetTeam === 'alpha' ? 'Alpha' : 'Bravo'} is full (${match.teamSize}/${match.teamSize}).`,
      };
    }

    participant.team = targetTeam;
    participant.ready = false;
    if (match.hostId === 'system-host') {
      match.hostId = userId;
    }
    return { ok: true, match };
  }

  toggleReady(code: string, userId: string): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match || match.status !== 'lobby') return null;
    const p = match.participants.find((item) => item.userId === userId);
    if (!p || p.team === 'spectator') return null;
    p.ready = !p.ready;
    return match;
  }

  startMatch(
    code: string,
    actorId: string,
    now = Date.now()
  ): { ok: boolean; error?: string; match?: CompetitionMatch } {
    const match = this.getMatch(code);
    if (!match) return { ok: false, error: 'Match not found.' };
    if (match.hostId !== actorId && match.hostId !== 'system-host') {
      return { ok: false, error: 'Only the match host can start the competition.' };
    }

    const activePlayers = match.participants.filter(
      (p) => p.team === 'alpha' || p.team === 'bravo'
    );
    if (activePlayers.length === 0) {
      return { ok: false, error: 'At least one designer must join Team Alpha or Bravo.' };
    }

    match.status = 'live';
    match.startedAt = now;
    match.endsAt = now + match.durationSec * 1000;
    match.votingEndsAt = null;
    match.winnerTeam = null;
    match.votes = {};

    for (const p of match.participants) {
      p.submitted = false;
      p.ready = false;
    }

    this.appendSystemMessage(
      match,
      `Competition started! Design "${match.theme}" (${Math.round(match.durationSec / 60)}m).`
    );

    return { ok: true, match };
  }

  resetToLobby(code: string, actorId: string): { ok: boolean; error?: string; match?: CompetitionMatch } {
    const match = this.getMatch(code);
    if (!match) return { ok: false, error: 'Match not found.' };
    if (match.hostId !== actorId && match.hostId !== 'system-host') {
      return { ok: false, error: 'Only the host can reset the match.' };
    }

    match.status = 'lobby';
    match.startedAt = null;
    match.endsAt = null;
    match.votingEndsAt = null;
    match.winnerTeam = null;
    match.votes = {};
    for (const p of match.participants) {
      p.ready = false;
      p.submitted = false;
      p.previewDataUrl = '';
      p.strokeCount = 0;
    }
    this.appendSystemMessage(match, 'Match reset to lobby for another round.');
    return { ok: true, match };
  }

  updateDesignProgress(
    code: string,
    userId: string,
    patch: {
      previewDataUrl?: string;
      templateType?: ClothingTemplateType;
      garment3D?: Garment3DType;
      activeMode?: StudioMode;
      bumpStroke?: boolean;
    },
    now = Date.now()
  ): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match) return null;
    const p = match.participants.find((item) => item.userId === userId);
    if (!p || p.team === 'spectator') return null;

    if (typeof patch.previewDataUrl === 'string' && patch.previewDataUrl.length <= 280_000) {
      p.previewDataUrl = patch.previewDataUrl;
    }
    if (patch.templateType) p.templateType = patch.templateType;
    if (patch.garment3D) p.garment3D = patch.garment3D;
    if (patch.activeMode) p.activeMode = patch.activeMode;
    if (patch.bumpStroke) p.strokeCount += 1;
    p.updatedAt = now;
    return match;
  }

  submitDesign(code: string, userId: string, now = Date.now()): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match || match.status !== 'live') return null;
    const p = match.participants.find((item) => item.userId === userId);
    if (!p || p.team === 'spectator') return null;

    p.submitted = true;
    p.updatedAt = now;

    const competitors = match.participants.filter(
      (item) => item.team === 'alpha' || item.team === 'bravo'
    );
    if (competitors.length > 0 && competitors.every((c) => c.submitted)) {
      this.enterVotingPhase(match, now);
    }
    return match;
  }

  enterVotingPhase(match: CompetitionMatch, now = Date.now()) {
    if (match.status !== 'live') return;
    match.status = 'voting';
    match.votingEndsAt = now + 45_000;
    this.appendSystemMessage(match, 'Design phase complete! Voting is now open.');
  }

  finalizeMatch(match: CompetitionMatch) {
    if (match.status === 'finished') return;
    let alphaVotes = 0;
    let bravoVotes = 0;
    for (const v of Object.values(match.votes)) {
      if (v === 'alpha') alphaVotes += 1;
      else if (v === 'bravo') bravoVotes += 1;
    }
    if (alphaVotes > bravoVotes) match.winnerTeam = 'alpha';
    else if (bravoVotes > alphaVotes) match.winnerTeam = 'bravo';
    else match.winnerTeam = 'tie';

    match.status = 'finished';
    const winLabel =
      match.winnerTeam === 'alpha'
        ? `Team Alpha wins (${alphaVotes}–${bravoVotes})!`
        : match.winnerTeam === 'bravo'
          ? `Team Bravo wins (${bravoVotes}–${alphaVotes})!`
          : `Match ended in a ${alphaVotes}–${bravoVotes} tie!`;
    this.appendSystemMessage(match, winLabel);
  }

  castVote(
    code: string,
    voterId: string,
    teamChoice: 'alpha' | 'bravo'
  ): { ok: boolean; error?: string; match?: CompetitionMatch } {
    const match = this.getMatch(code);
    if (!match) return { ok: false, error: 'Match not found.' };
    if (match.status !== 'voting') {
      return { ok: false, error: 'Voting is only open after the design timer finishes.' };
    }
    if (!match.participants.some((p) => p.userId === voterId)) {
      return { ok: false, error: 'Join or spectate the match to vote.' };
    }
    match.votes[voterId] = teamChoice;
    return { ok: true, match };
  }

  hostAdvancePhase(code: string, actorId: string, now = Date.now()): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match) return null;
    if (match.hostId !== actorId && match.hostId !== 'system-host') return null;

    if (match.status === 'live') {
      this.enterVotingPhase(match, now);
      return match;
    }
    if (match.status === 'voting') {
      this.finalizeMatch(match);
      return match;
    }
    return null;
  }

  tickTimers(now = Date.now()): CompetitionMatch[] {
    const changed: CompetitionMatch[] = [];
    for (const match of this.matchesByCode.values()) {
      if (match.status === 'live' && match.endsAt !== null && now >= match.endsAt) {
        this.enterVotingPhase(match, now);
        changed.push(match);
      } else if (
        match.status === 'voting' &&
        match.votingEndsAt !== null &&
        now >= match.votingEndsAt
      ) {
        this.finalizeMatch(match);
        changed.push(match);
      }
    }
    return changed;
  }

  addChatMessage(input: {
    code: string;
    id: string;
    senderId: string;
    channel: CompetitionChatChannel;
    text: string;
    now?: number;
  }): { ok: boolean; duplicate: boolean; message?: CompetitionChatMessage; match?: CompetitionMatch } {
    const match = this.getMatch(input.code);
    if (!match) return { ok: false, duplicate: false };
    const sender = match.participants.find((p) => p.userId === input.senderId);
    if (!sender) return { ok: false, duplicate: false };

    const cleanText = input.text.trim().slice(0, 600);
    if (!cleanText) return { ok: false, duplicate: false };

    const existing = match.chat.find((m) => m.id === input.id);
    if (existing) return { ok: true, duplicate: true, message: existing, match };

    const msg: CompetitionChatMessage = {
      id: input.id,
      matchId: match.id,
      senderId: sender.userId,
      senderName: sender.displayName,
      senderVerified: sender.verifiedCreator,
      team: sender.team,
      channel: input.channel === 'team' ? 'team' : 'all',
      text: cleanText,
      createdAt: input.now ?? Date.now(),
    };

    match.chat.push(msg);
    if (match.chat.length > MAX_MATCH_CHAT) {
      match.chat.splice(0, match.chat.length - MAX_MATCH_CHAT);
    }

    return { ok: true, duplicate: false, message: msg, match };
  }

  getVisibleChatForUser(match: CompetitionMatch, userId: string): CompetitionChatMessage[] {
    const viewer = match.participants.find((p) => p.userId === userId);
    const viewerTeam = viewer?.team || 'spectator';
    return match.chat.filter(
      (m) => m.channel === 'all' || m.senderId === 'system' || m.team === viewerTeam
    );
  }

  toMatchSnapshotForUser(match: CompetitionMatch, userId: string): CompetitionMatch {
    return {
      ...match,
      chat: this.getVisibleChatForUser(match, userId),
    };
  }

  joinVoice(
    code: string,
    peer: Omit<VoicePeerState, 'joinedAt'>
  ): { ok: boolean; match?: CompetitionMatch } {
    const match = this.getMatch(code);
    if (!match) return { ok: false };
    const participant = match.participants.find((p) => p.userId === peer.userId);
    const entry: VoicePeerState = {
      ...peer,
      team: participant?.team ?? peer.team ?? 'spectator',
      joinedAt: Date.now(),
    };
    const idx = match.voicePeers.findIndex((v) => v.userId === peer.userId);
    if (idx >= 0) match.voicePeers[idx] = entry;
    else match.voicePeers.push(entry);
    return { ok: true, match };
  }

  updateVoiceState(
    code: string,
    userId: string,
    patch: { muted?: boolean; speaking?: boolean; listenOnly?: boolean }
  ): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match) return null;
    const peer = match.voicePeers.find((v) => v.userId === userId);
    if (!peer) return null;
    if (typeof patch.muted === 'boolean') peer.muted = patch.muted;
    if (typeof patch.speaking === 'boolean') peer.speaking = patch.speaking;
    if (typeof patch.listenOnly === 'boolean') peer.listenOnly = patch.listenOnly;
    return match;
  }

  leaveVoice(code: string, userId: string): CompetitionMatch | null {
    const match = this.getMatch(code);
    if (!match) return null;
    const prevLen = match.voicePeers.length;
    match.voicePeers = match.voicePeers.filter((v) => v.userId !== userId);
    return match.voicePeers.length !== prevLen ? match : null;
  }

  private appendSystemMessage(match: CompetitionMatch, text: string) {
    match.chat.push({
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchId: match.id,
      senderId: 'system',
      senderName: 'Atelier Arena',
      senderVerified: false,
      team: 'spectator',
      channel: 'all',
      text,
      createdAt: Date.now(),
    });
    if (match.chat.length > MAX_MATCH_CHAT) {
      match.chat.splice(0, match.chat.length - MAX_MATCH_CHAT);
    }
  }
}
