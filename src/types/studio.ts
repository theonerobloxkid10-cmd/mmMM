export type OAuthProviderId =
  | 'google'
  | 'microsoft'
  | 'x'
  | 'facebook'
  | 'reddit'
  | 'tiktok'
  | 'roblox'
  | 'discord';

export type CreatorPlatformId = 'x' | 'facebook' | 'tiktok' | 'roblox';

export interface SocialConnection {
  provider: OAuthProviderId;
  connected: boolean;
  username?: string;
  creatorVerified?: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  bannerUrl: string;
  primaryProvider: OAuthProviderId;
  connections: SocialConnection[];
}

export interface OAuthProviderSetupInfo {
  provider: OAuthProviderId;
  label: string;
  portalName: string;
  portalUrl: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  authorizeUrl: string;
  scopes: string;
  usesPkce: boolean;
  supportsCreatorCheck: boolean;
  creatorCheckNote: string;
  configured: boolean;
  redirectUri: string;
}

export type StudioMode = '2d' | '3d';
export type ClothingTemplateType = 'shirt' | 'pants' | 'tshirt';
export type MannequinRig = 'R6' | 'R15';
export type Tool2D =
  | 'brush'
  | 'eraser'
  | 'line'
  | 'rect'
  | 'circle'
  | 'fill'
  | 'text'
  | 'eyedropper';

export interface CanvasLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  lockedByUserId: string | null;
  lockedByName: string | null;
  dataUrl: string;
}

export type Garment3DType = 'hoodie' | 'jacket' | 'sneakers' | 'cap';
export type FabricPreset = 'cotton_fleece' | 'ripstop_nylon' | 'brushed_denim' | 'patent_leather';

export interface PBRSettings {
  roughness: number;
  metalness: number;
  normalStrength: number;
  fabricPreset: FabricPreset;
  baseColor: string;
}

export type AIProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'kimi'
  | 'perplexity'
  | 'custom';

export type AIWorkflowRole = 'copilot' | 'researcher' | 'enhancer';

export interface AIProviderConfig {
  id: AIProviderId;
  name: string;
  modelId: string;
  endpoint: string;
  apiKey: string;
  enabled: boolean;
  isBuiltIn?: boolean;
  description: string;
}

export interface AICitation {
  title?: string;
  url: string;
}

export interface SharedAIPrompt {
  id: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
  prompt: string;
  modelName: string;
  imageUrl?: string;
  textSummary?: string;
  upvotes: number;
  upvotedBy: string[];
  createdAt: number;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  authorName: string;
  authorVerified?: boolean;
  content: string;
  modelLabel?: string;
  imageUrl?: string;
  citations?: AICitation[];
  createdAt: number;
}

export interface MoodboardItem {
  id: string;
  title: string;
  source: string;
  imageUrl: string;
  addedBy: string;
  tags: string[];
}

export interface Collaborator {
  id: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  bannerUrl: string;
  color: string;
  verifiedCreator: boolean;
  creatorPlatform?: CreatorPlatformId;
  activeMode: StudioMode;
}

export interface RemoteCursor {
  userId: string;
  displayName: string;
  verifiedCreator: boolean;
  color: string;
  x: number;
  y: number;
  mode: StudioMode;
}

export interface RoomChatMessage {
  id: string;
  userId: string;
  displayName: string;
  verifiedCreator: boolean;
  color: string;
  text: string;
  timestamp: number;
}

export interface RoomSummary {
  id: string;
  name: string;
  code: string;
  isPrivate: boolean;
  memberCount: number;
  templateType: ClothingTemplateType;
  garment3D: Garment3DType;
}

export interface RoomFullState {
  id: string;
  name: string;
  code: string;
  isPrivate: boolean;
  templateType: ClothingTemplateType;
  garment3D: Garment3DType;
  pbr: PBRSettings;
  layers: CanvasLayer[];
  collaborators: Collaborator[];
  chat: RoomChatMessage[];
  moodboard: MoodboardItem[];
  sharedPrompts: SharedAIPrompt[];
}

export interface SocialUserSummary {
  id: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  bannerUrl?: string;
  verifiedCreator: boolean;
  creatorPlatform?: CreatorPlatformId;
  online: boolean;
  activeMode: StudioMode;
  roomCode: string | null;
}

export interface FriendRequestEntry {
  id: string;
  fromUser: SocialUserSummary;
  toUser: SocialUserSummary;
  createdAt: number;
}

export interface DirectMessageEntry {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderVerified: boolean;
  recipientId: string;
  text: string;
  roomInviteCode?: string;
  createdAt: number;
}

export interface SocialStateSnapshot {
  friends: SocialUserSummary[];
  incomingRequests: FriendRequestEntry[];
  outgoingRequests: FriendRequestEntry[];
  threads: Record<string, DirectMessageEntry[]>;
  unreadByFriendId: Record<string, number>;
  directorySuggestions: SocialUserSummary[];
}

export type CompetitionFormat = '1v1' | '2v2' | '3v3' | '4v4' | '5v5' | '6v6' | 'custom';
export type CompetitionStatus = 'lobby' | 'live' | 'voting' | 'finished';
export type CompetitionTeamId = 'alpha' | 'bravo' | 'spectator';
export type CompetitionChatChannel = 'all' | 'team';

export interface CompetitionParticipant {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  verifiedCreator: boolean;
  creatorPlatform?: CreatorPlatformId;
  team: CompetitionTeamId;
  ready: boolean;
  submitted: boolean;
  activeMode: StudioMode;
  templateType: ClothingTemplateType;
  garment3D: Garment3DType;
  previewDataUrl: string;
  strokeCount: number;
  updatedAt: number;
}

export interface CompetitionChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  senderName: string;
  senderVerified: boolean;
  team: CompetitionTeamId;
  channel: CompetitionChatChannel;
  text: string;
  createdAt: number;
}

export interface VoicePeerState {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  team?: CompetitionTeamId;
  muted: boolean;
  speaking: boolean;
  listenOnly?: boolean;
  joinedAt: number;
}

export interface CompetitionMatch {
  id: string;
  code: string;
  title: string;
  theme: string;
  format: CompetitionFormat;
  teamSize: number;
  allowSpectators: boolean;
  durationSec: number;
  startedAt: number | null;
  endsAt: number | null;
  votingEndsAt: number | null;
  status: CompetitionStatus;
  hostId: string;
  participants: CompetitionParticipant[];
  votes: Record<string, 'alpha' | 'bravo'>;
  winnerTeam: 'alpha' | 'bravo' | 'tie' | null;
  chat: CompetitionChatMessage[];
  voicePeers: VoicePeerState[];
}

export interface CompetitionSummary {
  id: string;
  code: string;
  title: string;
  theme: string;
  format: CompetitionFormat;
  teamSize: number;
  status: CompetitionStatus;
  playerCount: number;
  spectatorCount: number;
  maxPlayers: number;
}


