import React, { useState } from 'react';
import {
  Sparkles,
  Search,
  Users,
  Send,
  ThumbsUp,
  ImagePlus,
  ExternalLink,
  Pin,
  SlidersHorizontal,
  Layers,
  MessageSquare,
  UserCheck,
  Trophy,
  Cpu,
} from 'lucide-react';
import type {
  AIChatMessage,
  AICitation,
  AIProviderConfig,
  AIProviderId,
  AIWorkflowRole,
  Collaborator,
  CompetitionChatChannel,
  CompetitionMatch,
  CompetitionTeamId,
  MoodboardItem,
  RoomChatMessage,
  SharedAIPrompt,
  SocialStateSnapshot,
  SocialUserSummary,
  StudioMode,
  UserProfile,
  VoicePeerState,
} from '../types/studio';
import { VerifiedCreatorBadge } from './BrandIcons';
import { FriendsTabPanel } from './FriendsTabPanel';
import { MatchSidebarPanel } from './MatchSidebarPanel';
import { VoiceChatBar } from './VoiceChatBar';
import { McpExecutionFeedPanel } from './McpExecutionFeedPanel';
import type { McpFeedEntry } from '../types/mcp';
import { getCreatorStatus } from '../utils/robloxUV';
import { compressImageUrlThumbnail } from '../utils/compat';

interface AICopilotSidebarProps {
  currentUser: UserProfile;
  studioMode: StudioMode;
  providers: AIProviderConfig[];
  roleAssignments: Record<AIWorkflowRole, AIProviderId>;
  onAssignRole: (role: AIWorkflowRole, providerId: AIProviderId) => void;
  onOpenModelManager: () => void;
  onApplyImageToCanvas: (imageUrl: string) => void;
  // Multiplayer Room Co-op Props
  roomCode: string | null;
  roomName: string | null;
  collaborators: Collaborator[];
  roomChat: RoomChatMessage[];
  moodboard: MoodboardItem[];
  sharedPrompts: SharedAIPrompt[];
  onSendRoomChat: (text: string) => void;
  onAddMoodboardItem: (item: MoodboardItem) => void;
  onRemoveMoodboardItem: (itemId: string) => void;
  onShareAIPrompt: (entry: SharedAIPrompt) => void;
  onUpvoteAIPrompt: (promptId: string) => void;
  onOpenMultiplayerLobby: () => void;
  liteMode?: boolean;
  // Friends & Friends Chat Props
  socialState: SocialStateSnapshot;
  socialSearchResults: SocialUserSummary[];
  friendFeedback: { ok: boolean; message: string } | null;
  onClearFriendFeedback: () => void;
  onSearchUsers: (query: string) => void;
  onSendFriendRequest: (targetHandleOrId: string) => void;
  onAcceptFriendRequest: (requestId: string) => void;
  onDeclineFriendRequest: (requestId: string) => void;
  onRemoveFriend: (friendId: string) => void;
  onSendDirectMessage: (recipientId: string, text: string, roomInviteCode?: string) => void;
  onMarkThreadRead: (friendId: string) => void;
  onJoinRoomCode: (code: string) => void;
  // Competitions & Voice Chat Props
  activeMatch: CompetitionMatch | null;
  spectatingArena: boolean;
  onToggleSpectatingArena: () => void;
  onOpenCompetitionLobby: () => void;
  onSwitchMatchTeam: (team: CompetitionTeamId) => void;
  onToggleMatchReady: () => void;
  onStartMatch: () => void;
  onSubmitMatchDesign: () => void;
  onAdvanceMatchPhase: () => void;
  onCastMatchVote: (team: 'alpha' | 'bravo') => void;
  onLeaveMatch: () => void;
  onSendMatchChat: (channel: CompetitionChatChannel, text: string) => void;
  voiceScope: 'room' | 'match' | null;
  voiceConnected: boolean;
  voiceMuted: boolean;
  voiceDeafened: boolean;
  voiceListenOnly: boolean;
  voiceWarning: string | null;
  roomVoicePeers: VoicePeerState[];
  onJoinVoice: (scope: 'room' | 'match', code: string) => void;
  onLeaveVoice: () => void;
  onToggleVoiceMute: () => void;
  onToggleVoiceDeafen: () => void;
  // MCP Agent Bridge & Tool Execution Feed Props
  mcpExternalConnected: boolean;
  mcpAgentControlling: boolean;
  mcpAgentName: string | null;
  mcpAgentPaused: boolean;
  mcpFeed: McpFeedEntry[];
  onUndoMcpStep: () => void;
  onTakeOverMcpControl: () => void;
  onResumeMcpControl: () => void;
  onClearMcpFeed: () => void;
  onOpenMcpBridgeModal: () => void;
}

interface CuratedReferenceCard {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  tags: string[];
}

const CURATED_REFERENCES: CuratedReferenceCard[] = [
  {
    id: 'ref-ripstop',
    title: 'Carbon Ripstop Tactical Weave',
    category: 'Fabric Tile',
    imageUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
    tags: ['techwear', 'ripstop', 'dark'],
  },
  {
    id: 'ref-crest',
    title: 'Avionics Supply Graphic Crest',
    category: 'Chest Decal',
    imageUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
    tags: ['streetwear', 'emblem', 'logo'],
  },
  {
    id: 'ref-silk',
    title: 'Obsidian Bronze Folded Silk',
    category: 'Outerwear Finish',
    imageUrl: '/src/assets/images/banner_obsidian_silk_1797350549265.jpg',
    tags: ['luxury', 'silk', 'bronze'],
  },
  {
    id: 'ref-atelier',
    title: 'Technical Jacket Silhouette',
    category: '3D Reference',
    imageUrl: '/src/assets/images/auth_hero_studio_1797350547658.jpg',
    tags: ['jacket', 'hoodie', 'silhouette'],
  },
];

function createProceduralTextileSVG(prompt: string, kind: 'fabric' | 'decal'): string {
  const hash = Array.from(prompt).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const hue1 = (hash * 37) % 360;
  const hue2 = (hue1 + 42) % 360;
  const label = prompt.slice(0, 14).toUpperCase() || 'ATELIER';

  if (kind === 'decal') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
      <rect width="400" height="400" fill="#161922"/>
      <polygon points="200,48 330,122 330,278 200,352 70,278 70,122" fill="none" stroke="hsl(${hue1},78%,58%)" stroke-width="6"/>
      <circle cx="200" cy="200" r="88" fill="none" stroke="hsl(${hue2},70%,62%)" stroke-width="3" stroke-dasharray="10 6"/>
      <text x="200" y="210" font-family="system-ui,sans-serif" font-size="28" font-weight="800" fill="#F8FAFC" text-anchor="middle">${label}</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <pattern id="weave" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="hsl(${hue1},22%,14%)"/>
        <path d="M0 12H24M12 0V24" stroke="hsl(${hue2},45%,32%)" stroke-width="1.5" opacity="0.55"/>
        <rect x="4" y="4" width="6" height="6" fill="hsl(${hue1},30%,22%)" opacity="0.5"/>
      </pattern>
    </defs>
    <rect width="400" height="400" fill="url(#weave)"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const AICopilotSidebar: React.FC<AICopilotSidebarProps> = ({
  currentUser,
  studioMode,
  providers,
  roleAssignments,
  onAssignRole,
  onOpenModelManager,
  onApplyImageToCanvas,
  roomCode,
  roomName,
  collaborators,
  roomChat,
  moodboard,
  sharedPrompts,
  onSendRoomChat,
  onAddMoodboardItem,
  onRemoveMoodboardItem,
  onShareAIPrompt,
  onUpvoteAIPrompt,
  onOpenMultiplayerLobby,
  liteMode = false,
  socialState,
  socialSearchResults,
  friendFeedback,
  onClearFriendFeedback,
  onSearchUsers,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onRemoveFriend,
  onSendDirectMessage,
  onMarkThreadRead,
  onJoinRoomCode,
  activeMatch,
  spectatingArena,
  onToggleSpectatingArena,
  onOpenCompetitionLobby,
  onSwitchMatchTeam,
  onToggleMatchReady,
  onStartMatch,
  onSubmitMatchDesign,
  onAdvanceMatchPhase,
  onCastMatchVote,
  onLeaveMatch,
  onSendMatchChat,
  voiceScope,
  voiceConnected,
  voiceMuted,
  voiceDeafened,
  voiceListenOnly,
  voiceWarning,
  roomVoicePeers,
  onJoinVoice,
  onLeaveVoice,
  onToggleVoiceMute,
  onToggleVoiceDeafen,
  mcpExternalConnected,
  mcpAgentControlling,
  mcpAgentName,
  mcpAgentPaused,
  mcpFeed,
  onUndoMcpStep,
  onTakeOverMcpControl,
  onResumeMcpControl,
  onClearMcpFeed,
  onOpenMcpBridgeModal,
}) => {
  const [activeTab, setActiveTab] = useState<'copilot' | 'search' | 'room' | 'friends' | 'match' | 'mcp'>(
    'copilot'
  );
  const prevMatchCodeRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const code = activeMatch?.code || null;
    if (code && code !== prevMatchCodeRef.current) {
      setActiveTab('match');
    }
    prevMatchCodeRef.current = code;
  }, [activeMatch?.code]);
  const prevMcpControlRef = React.useRef(false);
  React.useEffect(() => {
    if (mcpAgentControlling && !prevMcpControlRef.current) {
      setActiveTab('mcp');
    }
    prevMcpControlRef.current = mcpAgentControlling;
  }, [mcpAgentControlling]);
  const [workflowRole, setWorkflowRole] = useState<AIWorkflowRole>('copilot');
  const [chatInput, setChatInput] = useState('');
  const [textureKind, setTextureKind] = useState<'fabric' | 'decal'>('fabric');
  const [chatLoading, setChatLoading] = useState(false);
  const [texLoading, setTexLoading] = useState(false);

  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      authorName: 'Atelier Co-Pilot',
      content:
        'Ready to assist with 585×559 UV shading, 3D PBR textures, and Roblox streetwear concepts. Ask a question or generate a texture pattern below.',
      modelLabel: 'Google Gemini',
      createdAt: Date.now(),
    },
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchSummary, setSearchSummary] = useState('');
  const [searchCitations, setSearchCitations] = useState<AICitation[]>([]);
  const [searchError, setSearchError] = useState('');
  const [customRefUrl, setCustomRefUrl] = useState('');

  const [roomChatInput, setRoomChatInput] = useState('');
  const [hoveredCollabId, setHoveredCollabId] = useState<string | null>(null);

  const creatorStatus = getCreatorStatus(currentUser.connections);
  const activeProviderId = roleAssignments[workflowRole];
  const activeProvider = providers.find((p) => p.id === activeProviderId) || providers[0];

  const handleSendAIChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean || chatLoading) return;

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      authorName: currentUser.displayName,
      authorVerified: creatorStatus.verified,
      content: clean,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: clean,
          workflowRole,
          provider: activeProvider.id,
          modelId: activeProvider.modelId,
          endpoint: activeProvider.endpoint,
          apiKey: activeProvider.apiKey,
          contextSummary: `Mode: ${studioMode.toUpperCase()}`,
        }),
      });
      const data = (await res.json()) as {
        text?: string;
        modelLabel?: string;
        citations?: AICitation[];
        error?: string;
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            authorName: activeProvider.name,
            content: data.error || 'Could not reach AI provider.',
            createdAt: Date.now(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            authorName: activeProvider.name,
            content: data.text || '',
            modelLabel: data.modelLabel,
            citations: data.citations,
            createdAt: Date.now(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          authorName: activeProvider.name,
          content: 'Network error while contacting AI endpoint.',
          createdAt: Date.now(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateTexture = async () => {
    const prompt = chatInput.trim() || 'Dark tactical ripstop fabric weave with amber stitching';
    if (texLoading) return;
    setTexLoading(true);

    try {
      const res = await fetch('/api/ai/generate-texture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, kind: textureKind }),
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        modelLabel?: string;
        error?: string;
      };

      const rawImageUrl =
        res.ok && data.imageUrl
          ? data.imageUrl
          : createProceduralTextileSVG(prompt, textureKind);

      const thumbUrl = await compressImageUrlThumbnail(rawImageUrl, liteMode ? 224 : 320, liteMode);

      const note =
        res.ok && data.imageUrl
          ? `Generated ${textureKind} texture from "${prompt}".`
          : `Generated procedural ${textureKind} pattern for "${prompt}" (${data.error ? 'Gemini image fallback' : 'local vector weave'}).`;

      setMessages((prev) => [
        ...prev,
        {
          id: `tex-${Date.now()}`,
          role: 'assistant',
          authorName: 'Texture Studio',
          content: note,
          modelLabel: res.ok && data.imageUrl ? data.modelLabel : 'Procedural Textile Synth',
          imageUrl: rawImageUrl,
          createdAt: Date.now(),
        },
      ]);

      // Share compressed WebP/JPEG thumbnail to room co-op feed
      if (roomCode) {
        onShareAIPrompt({
          id: `sp-${Date.now()}`,
          authorId: currentUser.id,
          authorName: currentUser.displayName,
          authorVerified: creatorStatus.verified,
          prompt,
          modelName: res.ok && data.imageUrl ? 'Gemini Image' : 'Textile Synth',
          imageUrl: thumbUrl,
          textSummary: note,
          upvotes: 1,
          upvotedBy: [currentUser.id],
          createdAt: Date.now(),
        });
      }
    } finally {
      setTexLoading(false);
    }
  };

  const handleSearchReferences = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || searchLoading) return;
    setSearchLoading(true);
    setSearchError('');

    try {
      const res = await fetch('/api/search/references', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as {
        summary?: string;
        citations?: AICitation[];
        error?: string;
      };
      if (!res.ok) {
        setSearchError(data.error || 'Web reference search unavailable.');
      } else {
        setSearchSummary(data.summary || '');
        setSearchCitations(data.citations || []);
      }
    } catch {
      setSearchError('Could not complete search request.');
    } finally {
      setSearchLoading(false);
    }
  };

  const filteredCurated = CURATED_REFERENCES.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.tags.some((t) => t.includes(q))
    );
  });

  const handleAddCustomRef = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = customRefUrl.trim();
    if (!url) return;
    const thumb = await compressImageUrlThumbnail(url, 224, liteMode);
    onAddMoodboardItem({
      id: `mb-custom-${Date.now()}`,
      title: 'Custom Reference',
      source: 'URL Pin',
      imageUrl: thumb,
      addedBy: currentUser.displayName,
      tags: ['custom'],
    });
    setCustomRefUrl('');
  };

  const friendsAlertCount =
    socialState.incomingRequests.length +
    Object.values(socialState.unreadByFriendId).reduce((acc, n) => acc + n, 0);

  return (
    <aside className="w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-white/8 bg-[#111319] flex flex-col min-h-[420px] lg:min-h-0">
      {/* Top Tab Bar */}
      <div className="grid grid-cols-6 border-b border-white/8 bg-[#14171F]">
        <button
          type="button"
          onClick={() => setActiveTab('copilot')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'copilot'
              ? 'border-[#E58E26] text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>AI</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'search'
              ? 'border-[#E58E26] text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>Refs</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('room')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'room'
              ? 'border-[#E58E26] text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span className="tabular-nums">Room</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('friends')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'friends'
              ? 'border-[#E58E26] text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Friends</span>
          {friendsAlertCount > 0 && (
            <span className="px-1 rounded bg-[#E58E26] text-[10px] font-mono font-bold tabular-nums text-[#0C0D10]">
              {friendsAlertCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('match')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'match'
              ? 'border-[#E58E26] text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span>Arena</span>
          {activeMatch && (
            <span className="px-1 rounded bg-emerald-500 text-[10px] font-mono font-bold text-[#0C0D10]">
              •
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mcp')}
          className={`flex items-center justify-center gap-1 py-3 px-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'mcp'
              ? 'border-emerald-400 text-white'
              : 'border-transparent text-[#9CA3AF] hover:text-white'
          }`}
        >
          <Cpu className={`w-3.5 h-3.5 shrink-0 ${mcpAgentControlling ? 'text-emerald-400' : ''}`} />
          <span>MCP</span>
          {mcpFeed.length > 0 && (
            <span
              className={`px-1 rounded text-[10px] font-mono font-bold tabular-nums ${
                mcpAgentControlling
                  ? 'bg-emerald-500 text-[#0C0D10]'
                  : 'bg-[#222632] text-[#D1D5DB]'
              }`}
            >
              {mcpFeed.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: AI CO-PILOT & TEXTURE GENERATOR */}
      {activeTab === 'copilot' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Workflow Role & Quick Model Selector */}
          <div className="p-3 border-b border-white/8 bg-[#151821] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex rounded-lg bg-[#0C0D10] p-0.5 border border-white/8 flex-1">
                {(
                  [
                    { id: 'copilot', label: 'Co-Pilot' },
                    { id: 'researcher', label: 'Trends' },
                    { id: 'enhancer', label: 'Enhancer' },
                  ] as Array<{ id: AIWorkflowRole; label: string }>
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setWorkflowRole(r.id)}
                    className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                      workflowRole === r.id
                        ? 'bg-[#222632] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                title="AI Models & Integrations"
                aria-label="Open AI Models & Integrations"
                onClick={onOpenModelManager}
                className="p-1.5 rounded-lg bg-[#1B1F29] hover:bg-[#252A36] border border-white/10 text-[#C4C9D4] hover:text-white"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="quick-ai-model" className="text-[11px] text-[#9CA3AF] shrink-0">
                Model:
              </label>
              <select
                id="quick-ai-model"
                value={activeProviderId}
                onChange={(e) => onAssignRole(workflowRole, e.target.value as AIProviderId)}
                className="flex-1 rounded bg-[#0C0D10] border border-white/10 px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#E58E26]"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.modelId})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Messages & Co-Op Shared Outputs */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl p-3 text-xs space-y-2 border ${
                  msg.role === 'user'
                    ? 'bg-[#1A1F2B] border-white/10 ml-4'
                    : 'bg-[#151820] border-white/6 mr-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-white">
                    <span>{msg.authorName}</span>
                    {msg.authorVerified && <VerifiedCreatorBadge size="xs" />}
                  </span>
                  {msg.modelLabel && (
                    <span className="text-[10px] text-[#9CA3AF] font-mono">{msg.modelLabel}</span>
                  )}
                </div>

                <p className="text-[#D1D5DB] leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                {msg.imageUrl && (
                  <div className="space-y-2 pt-1">
                    <img
                      src={msg.imageUrl}
                      alt="Generated apparel texture"
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover rounded-lg border border-white/10"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApplyImageToCanvas(msg.imageUrl!)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#0C0D10]"
                      >
                        <Layers className="w-3 h-3" />
                        <span>Apply to Canvas</span>
                      </button>
                    </div>
                  </div>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="pt-1 border-t border-white/6 space-y-1">
                    {msg.citations.slice(0, 3).map((cit, i) => (
                      <a
                        key={`${cit.url}-${i}`}
                        href={cit.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-[11px] text-[#60A5FA] hover:underline truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{cit.title || cit.url}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Shared Co-Op Room AI Prompts */}
            {sharedPrompts.length > 0 && (
              <div className="pt-2 border-t border-white/8 space-y-2">
                <div className="text-[11px] font-semibold text-[#9CA3AF]">
                  Shared Room AI Outputs ({sharedPrompts.length})
                </div>
                {sharedPrompts.map((entry) => {
                  const hasUpvoted = entry.upvotedBy.includes(currentUser.id);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#161922] border border-white/8 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 font-medium text-white">
                          <span>{entry.authorName}</span>
                          {entry.authorVerified && <VerifiedCreatorBadge size="xs" />}
                        </span>
                        <span className="text-[10px] font-mono text-[#9CA3AF]">
                          {entry.modelName}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D1D5DB]">{entry.prompt}</p>
                      {entry.imageUrl && (
                        <img
                          src={entry.imageUrl}
                          alt={entry.prompt}
                          referrerPolicy="no-referrer"
                          className="w-full h-24 object-cover rounded-lg border border-white/10"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onUpvoteAIPrompt(entry.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                            hasUpvoted
                              ? 'bg-[#3B82F6]/20 text-[#60A5FA] border border-[#3B82F6]/40'
                              : 'bg-[#1D212B] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{entry.upvotes}</span>
                        </button>
                        {entry.imageUrl && (
                          <button
                            type="button"
                            onClick={() => onApplyImageToCanvas(entry.imageUrl!)}
                            className="px-2.5 py-1 rounded bg-[#E58E26] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#0C0D10]"
                          >
                            Insert on Canvas
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Prompt Input & Texture Generator Bar */}
          <form onSubmit={handleSendAIChat} className="p-3 border-t border-white/8 bg-[#14171F] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <div className="flex items-center gap-1">
                {(['fabric', 'decal'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTextureKind(k)}
                    className={`min-h-[32px] px-2 py-0.5 rounded capitalize ${
                      textureKind === k
                        ? 'bg-[#252A36] text-white font-medium'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {k === 'fabric' ? 'Seamless Fabric' : 'Graphic Decal'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={texLoading}
                onClick={handleGenerateTexture}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#E58E26]/15 hover:bg-[#E58E26]/25 border border-[#E58E26]/40 text-[11px] font-medium text-[#F59E0B] disabled:opacity-50"
              >
                <ImagePlus className="w-3 h-3" />
                <span>{texLoading ? 'Generating...' : 'Gen Texture'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label="AI design prompt"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask Co-Pilot or describe a fabric..."
                className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
              />
              <button
                type="submit"
                disabled={chatLoading}
                aria-label="Send AI prompt"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[#0C0D10] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: WEB REFERENCE SEARCH */}
      {activeTab === 'search' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <form onSubmit={handleSearchReferences} className="p-3 border-b border-white/8 bg-[#151821] space-y-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label="Search clothing references"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search streetwear, denim, Y2K logos..."
                className="flex-1 rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
              />
              <button
                type="submit"
                disabled={searchLoading}
                className="px-3 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] disabled:opacity-50"
              >
                {searchLoading ? '...' : 'Search'}
              </button>
            </div>
            <p className="text-[11px] text-[#9CA3AF]">
              Drag any card onto the 2D canvas or pin it to your room moodboard.
            </p>
          </form>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {searchError && (
              <div className="rounded-lg bg-[#1A1D26] border border-amber-500/30 p-2.5 text-xs text-amber-300">
                {searchError}
              </div>
            )}

            {searchSummary && (
              <div className="rounded-xl bg-[#161922] border border-white/8 p-3 space-y-2 text-xs">
                <div className="font-semibold text-white">Live Web Reference Insights</div>
                <p className="text-[#D1D5DB] whitespace-pre-wrap leading-relaxed">{searchSummary}</p>
                {searchCitations.length > 0 && (
                  <div className="pt-2 border-t border-white/6 space-y-1">
                    {searchCitations.slice(0, 4).map((c, idx) => (
                      <a
                        key={`${c.url}-${idx}`}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-[11px] text-[#60A5FA] hover:underline truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{c.title || c.url}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Visual Reference Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {filteredCurated.map((ref) => (
                <div
                  key={ref.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-atelier-image', ref.imageUrl);
                    e.dataTransfer.setData('text/plain', ref.imageUrl);
                  }}
                  className="group rounded-xl bg-[#161920] border border-white/8 overflow-hidden flex flex-col cursor-grab active:cursor-grabbing hover:border-[#E58E26]/60 transition-colors"
                >
                  <img
                    src={ref.imageUrl}
                    alt={ref.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-24 object-cover"
                  />
                  <div className="p-2 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-white leading-tight">
                        {ref.title}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF] mt-0.5">{ref.category}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onApplyImageToCanvas(ref.imageUrl)}
                        className="flex-1 min-h-[34px] py-1 rounded bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-[10px] font-medium text-white transition-colors"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        title="Pin to Moodboard"
                        aria-label={`Pin ${ref.title} to moodboard`}
                        onClick={() =>
                          onAddMoodboardItem({
                            id: `mb-${ref.id}-${Date.now()}`,
                            title: ref.title,
                            source: 'Reference Search',
                            imageUrl: ref.imageUrl,
                            addedBy: currentUser.displayName,
                            tags: ref.tags,
                          })
                        }
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center p-1 rounded bg-[#222632] hover:bg-[#3B82F6] text-[#C4C9D4] hover:text-white transition-colors"
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Custom Reference Image URL */}
            <form onSubmit={handleAddCustomRef} className="pt-2 border-t border-white/8 space-y-1.5">
              <label htmlFor="custom-ref-url" className="text-[11px] font-medium text-[#9CA3AF]">
                Pin Custom Image URL to Moodboard
              </label>
              <div className="flex gap-1.5">
                <input
                  id="custom-ref-url"
                  type="url"
                  value={customRefUrl}
                  onChange={(e) => setCustomRefUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E58E26]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#222632] hover:bg-[#2E3444] text-xs font-medium text-white"
                >
                  Pin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: COLLABORATIVE ROOM, MOODBOARD & LIVE CHAT */}
      {activeTab === 'room' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Active Room Header */}
          <div className="p-3 border-b border-white/8 bg-[#151821] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {roomName || 'Solo Local Session'}
              </div>
              <div className="text-[11px] font-mono text-[#9CA3AF]">
                {roomCode ? `Code: ${roomCode}` : 'Not connected to a room'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenMultiplayerLobby}
              className="px-2.5 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#0C0D10] whitespace-nowrap"
            >
              {roomCode ? 'Switch Room' : 'Join / Create'}
            </button>
          </div>

          {roomCode && (
            <div className="px-3 pt-2.5">
              <VoiceChatBar
                channelLabel="Room Voice Chat"
                connected={voiceConnected && voiceScope === 'room'}
                muted={voiceMuted}
                deafened={voiceDeafened}
                listenOnly={voiceListenOnly}
                warning={voiceScope === 'room' ? voiceWarning : null}
                peers={roomVoicePeers}
                currentUserId={currentUser.id}
                onJoinVoice={() => onJoinVoice('room', roomCode)}
                onLeaveVoice={onLeaveVoice}
                onToggleMute={onToggleVoiceMute}
                onToggleDeafen={onToggleVoiceDeafen}
              />
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {/* Active Collaborators List (with Banner Hover Card) */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[#9CA3AF]">
                Active Collaborators ({collaborators.length || 1})
              </div>
              <div className="space-y-1.5">
                {(collaborators.length > 0
                  ? collaborators
                  : [
                      {
                        id: currentUser.id,
                        displayName: currentUser.displayName,
                        handle: currentUser.handle,
                        avatarUrl: currentUser.avatarUrl,
                        bannerUrl: currentUser.bannerUrl,
                        color: '#E58E26',
                        verifiedCreator: creatorStatus.verified,
                        creatorPlatform: creatorStatus.platform,
                        activeMode: studioMode,
                      },
                    ]
                ).map((collab) => {
                  const isHovered = hoveredCollabId === collab.id;
                  const isGrad = collab.bannerUrl?.startsWith('linear-gradient');
                  return (
                    <div
                      key={collab.id}
                      onMouseEnter={() => setHoveredCollabId(collab.id)}
                      onMouseLeave={() => setHoveredCollabId(null)}
                      className="relative rounded-xl bg-[#161920] border border-white/8 p-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={collab.avatarUrl}
                          alt={collab.displayName}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-medium text-white truncate">
                            <span className="truncate">{collab.displayName}</span>
                            {collab.verifiedCreator && (
                              <VerifiedCreatorBadge platform={collab.creatorPlatform} size="xs" />
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-[#9CA3AF]">
                            @{collab.handle} · {collab.activeMode.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: collab.color }}
                        title="Cursor color"
                      />

                      {/* Banner Preview on Hover */}
                      {isHovered && collab.bannerUrl && (
                        <div className="absolute left-0 right-0 bottom-full mb-1.5 z-30 rounded-xl overflow-hidden border border-white/15 bg-[#12141A] shadow-2xl pointer-events-none">
                          <div
                            className="h-14 w-full"
                            style={isGrad ? { background: collab.bannerUrl } : undefined}
                          >
                            {!isGrad && (
                              <img
                                src={collab.bannerUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="px-3 py-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-white">{collab.displayName}</span>
                            <span className="font-mono text-[#9CA3AF]">@{collab.handle}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shared Reference Moodboard */}
            <div className="space-y-2 pt-2 border-t border-white/8">
              <div className="text-[11px] font-semibold text-[#9CA3AF]">
                Shared Moodboard ({moodboard.length})
              </div>
              {moodboard.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  Pin textures or search results to share visual inspiration with your room.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {moodboard.map((item) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-atelier-image', item.imageUrl);
                        e.dataTransfer.setData('text/plain', item.imageUrl);
                      }}
                      className="rounded-lg bg-[#161920] border border-white/8 overflow-hidden"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-16 object-cover"
                      />
                      <div className="p-1.5 space-y-1">
                        <div className="text-[10px] font-medium text-white truncate">
                          {item.title}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => onApplyImageToCanvas(item.imageUrl)}
                            className="text-[10px] text-[#E58E26] hover:underline"
                          >
                            Apply
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveMoodboardItem(item.id)}
                            className="text-[10px] text-[#6B7280] hover:text-[#EF4444]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Room Chat */}
            <div className="space-y-2 pt-2 border-t border-white/8">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9CA3AF]">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Room Chat</span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {roomChat.map((m) => (
                  <div key={m.id} className="text-xs space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold" style={{ color: m.color }}>
                        {m.displayName}
                      </span>
                      {m.verifiedCreator && <VerifiedCreatorBadge size="xs" />}
                    </div>
                    <p className="text-[#D1D5DB] leading-snug">{m.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = roomChatInput.trim();
              if (!clean) return;
              onSendRoomChat(clean);
              setRoomChatInput('');
            }}
            className="p-3 border-t border-white/8 bg-[#14171F] flex items-center gap-1.5"
          >
            <input
              type="text"
              aria-label="Room chat message"
              value={roomChatInput}
              onChange={(e) => setRoomChatInput(e.target.value)}
              placeholder={roomCode ? 'Message collaborators...' : 'Chat in local session...'}
              className="flex-1 min-w-0 min-h-[40px] rounded-lg bg-[#0C0D10] border border-white/10 px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
            />
            <button
              type="submit"
              aria-label="Send chat message"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-[#222632] hover:bg-[#E58E26] hover:text-[#0C0D10] text-white transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: FRIENDS & DIRECT CHAT */}
      {activeTab === 'friends' && (
        <FriendsTabPanel
          currentUser={currentUser}
          roomCode={roomCode}
          socialState={socialState}
          searchResults={socialSearchResults}
          feedback={friendFeedback}
          onClearFeedback={onClearFriendFeedback}
          onSearchUsers={onSearchUsers}
          onSendFriendRequest={onSendFriendRequest}
          onAcceptRequest={onAcceptFriendRequest}
          onDeclineRequest={onDeclineFriendRequest}
          onRemoveFriend={onRemoveFriend}
          onSendDirectMessage={onSendDirectMessage}
          onMarkThreadRead={onMarkThreadRead}
          onJoinRoomCode={onJoinRoomCode}
        />
      )}

      {/* TAB 5: COMPETITIONS, SPECTATOR ARENA & VOICE CHAT */}
      {activeTab === 'match' && (
        <MatchSidebarPanel
          match={activeMatch}
          currentUserId={currentUser.id}
          spectatingView={spectatingArena}
          onToggleSpectatingView={onToggleSpectatingArena}
          onOpenCompetitionLobby={onOpenCompetitionLobby}
          onSwitchTeam={onSwitchMatchTeam}
          onToggleReady={onToggleMatchReady}
          onStartMatch={onStartMatch}
          onSubmitDesign={onSubmitMatchDesign}
          onAdvancePhase={onAdvanceMatchPhase}
          onCastVote={onCastMatchVote}
          onLeaveMatch={onLeaveMatch}
          onSendMatchChat={onSendMatchChat}
          voiceConnected={voiceConnected && voiceScope === 'match'}
          voiceMuted={voiceMuted}
          voiceDeafened={voiceDeafened}
          voiceListenOnly={voiceListenOnly}
          voiceWarning={voiceScope === 'match' ? voiceWarning : null}
          voicePeers={activeMatch?.voicePeers || []}
          onJoinVoice={() => activeMatch && onJoinVoice('match', activeMatch.code)}
          onLeaveVoice={onLeaveVoice}
          onToggleVoiceMute={onToggleVoiceMute}
          onToggleVoiceDeafen={onToggleVoiceDeafen}
        />
      )}

      {/* TAB 6: MCP TOOL EXECUTION FEED */}
      {activeTab === 'mcp' && (
        <McpExecutionFeedPanel
          externalConnected={mcpExternalConnected}
          agentControlling={mcpAgentControlling}
          agentName={mcpAgentName}
          agentPaused={mcpAgentPaused}
          feed={mcpFeed}
          onUndoLastStep={onUndoMcpStep}
          onTakeOverControl={onTakeOverMcpControl}
          onResumeAgentControl={onResumeMcpControl}
          onClearFeed={onClearMcpFeed}
          onOpenBridgeModal={onOpenMcpBridgeModal}
        />
      )}
    </aside>
  );
};
