import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, Cpu } from 'lucide-react';
import type {
  AIProviderConfig,
  AIProviderId,
  AIWorkflowRole,
  CanvasLayer,
  ClothingTemplateType,
  Collaborator,
  CompetitionChatChannel,
  CompetitionChatMessage,
  CompetitionFormat,
  CompetitionMatch,
  CompetitionParticipant,
  CompetitionSummary,
  CompetitionTeamId,
  DirectMessageEntry,
  Garment3DType,
  MoodboardItem,
  PBRSettings,
  RemoteCursor,
  RoomChatMessage,
  RoomFullState,
  SharedAIPrompt,
  SocialStateSnapshot,
  SocialUserSummary,
  StudioMode,
  UserProfile,
  VoicePeerState,
} from './types/studio';
import type {
  McpAgentCursorState,
  McpBridgeSessionInfo,
  McpCommandResult,
  McpFeedEntry,
  McpPoseAnimation,
  McpShapeKind,
  McpToolName,
  McpUndoSnapshot,
} from './types/mcp';
import { AuthGate, createDemoStudioProfile } from './components/AuthGate';
import { Studio2DCanvas, type Studio2DCanvasHandle } from './components/Studio2DCanvas';
import type { Studio3DViewportHandle } from './components/Studio3DViewport';
import { AICopilotSidebar } from './components/AICopilotSidebar';
import { CompetitionArenaView } from './components/CompetitionArenaView';
import { DEFAULT_AI_PROVIDERS } from './components/ModelManagerModal';
import { VerifiedCreatorBadge } from './components/BrandIcons';
import { getCreatorStatus } from './utils/robloxUV';
import { VoiceMeshClient } from './utils/voiceClient';
import {
  detectBodyPartFromUV,
  mapMcpFabricPreset,
  normalizeExportFormat,
  normalizePoseName,
  parseMcpCommandInput,
} from './utils/mcpStudioEngine';
import {
  detectDeviceCapabilities,
  safeStorageGet,
  safeStorageRemove,
  safeStorageSet,
} from './utils/compat';

const Studio3DViewport = React.lazy(() =>
  import('./components/Studio3DViewport').then((m) => ({ default: m.Studio3DViewport }))
);
const ProfileModal = React.lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const ModelManagerModal = React.lazy(() =>
  import('./components/ModelManagerModal').then((m) => ({ default: m.ModelManagerModal }))
);
const MultiplayerModal = React.lazy(() =>
  import('./components/MultiplayerModal').then((m) => ({ default: m.MultiplayerModal }))
);
const CompetitionModal = React.lazy(() =>
  import('./components/CompetitionModal').then((m) => ({ default: m.CompetitionModal }))
);
const McpBridgeModal = React.lazy(() =>
  import('./components/McpBridgeModal').then((m) => ({ default: m.McpBridgeModal }))
);

const PROFILE_STORAGE_KEY = 'atelierblox_profile_v1';
const AI_CONFIG_STORAGE_KEY = 'atelierblox_ai_providers_v1';
const LITE_MODE_STORAGE_KEY = 'atelierblox_lite_mode_v1';

const CURSOR_PALETTE = ['#E58E26', '#3B82F6', '#10B981', '#F43F5E', '#8B5CF6', '#06B6D4'];

function createInitialLayers(): CanvasLayer[] {
  return [
    {
      id: 'layer-base-fabric',
      name: 'Base Garment Fill',
      visible: true,
      opacity: 1,
      lockedByUserId: null,
      lockedByName: null,
      dataUrl: '',
    },
    {
      id: 'layer-chest-graphic',
      name: 'Chest Emblem & Trim',
      visible: true,
      opacity: 1,
      lockedByUserId: null,
      lockedByName: null,
      dataUrl: '',
    },
  ];
}

export default function App() {
  const [liteMode, setLiteMode] = useState<boolean>(() => {
    const saved = safeStorageGet(LITE_MODE_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    return detectDeviceCapabilities().isLowTier;
  });

  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const base = createDemoStudioProfile();
      const customHandle = params.get('handle')?.trim().replace(/^@+/, '').toLowerCase();
      const customName = params.get('name')?.trim();
      if (customHandle || customName) {
        const cleanHandle = customHandle || base.handle;
        return {
          ...base,
          id: `user-demo-${cleanHandle}`,
          handle: cleanHandle,
          displayName: customName || cleanHandle,
        };
      }
      return base;
    }
    return null;
  });
  const [sessionLoading, setSessionLoading] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });

  const [studioMode, setStudioMode] = useState<StudioMode>('2d');
  const [templateType, setTemplateType] = useState<ClothingTemplateType>('shirt');
  const [garment3D, setGarment3D] = useState<Garment3DType>('hoodie');
  const [pbr, setPbr] = useState<PBRSettings>({
    roughness: 0.72,
    metalness: 0.08,
    normalStrength: 0.65,
    fabricPreset: 'ripstop_nylon',
    baseColor: '#1E222B',
  });
  const [layers, setLayers] = useState<CanvasLayer[]>(createInitialLayers);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState(false);
  const [showCompetitionModal, setShowCompetitionModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);

  // Two-Way MCP (Model Context Protocol) Bridge & AI Agent Overlay State
  const [mcpBridgeInfo, setMcpBridgeInfo] = useState<McpBridgeSessionInfo>({
    pairingCode: '------',
    sessionToken: '',
    externalConnected: false,
    externalAgentName: null,
  });
  const [mcpAgentPaused, setMcpAgentPaused] = useState(false);
  const [mcpSimulatorRunning, setMcpSimulatorRunning] = useState(false);
  const [mcpExternalBusy, setMcpExternalBusy] = useState(false);
  const [mcpFeed, setMcpFeed] = useState<McpFeedEntry[]>([]);
  const [mcpAgentCursor, setMcpAgentCursor] = useState<McpAgentCursorState | null>(null);
  const [mcpPose, setMcpPose] = useState<{ name: McpPoseAnimation; nonce: number } | null>(null);

  const [competitionList, setCompetitionList] = useState<CompetitionSummary[]>([]);
  const [activeMatch, setActiveMatch] = useState<CompetitionMatch | null>(null);
  const [spectatingArena, setSpectatingArena] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);
  const [matchCountdownSec, setMatchCountdownSec] = useState<number | null>(null);

  const [voiceScope, setVoiceScope] = useState<'room' | 'match' | null>(null);
  const [voiceCode, setVoiceCode] = useState<string | null>(null);
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceDeafened, setVoiceDeafened] = useState(false);
  const [voiceListenOnly, setVoiceListenOnly] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [roomVoicePeers, setRoomVoicePeers] = useState<VoicePeerState[]>([]);

  const [providers, setProviders] = useState<AIProviderConfig[]>(() => {
    try {
      const saved = safeStorageGet(AI_CONFIG_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as AIProviderConfig[];
    } catch {
      // ignore
    }
    return DEFAULT_AI_PROVIDERS;
  });

  const [roleAssignments, setRoleAssignments] = useState<Record<AIWorkflowRole, AIProviderId>>({
    copilot: 'gemini',
    researcher: 'gemini',
    enhancer: 'gemini',
  });

  const [pendingImageStamp, setPendingImageStamp] = useState<{ url: string; nonce: number } | null>(
    null
  );

  const [roomCode, setRoomCode] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    return code ? code.trim().toUpperCase() : null;
  });
  const [roomName, setRoomName] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([]);
  const [roomChat, setRoomChat] = useState<RoomChatMessage[]>([
    {
      id: 'local-seed',
      userId: 'system',
      displayName: 'AtelierBlox',
      verifiedCreator: false,
      color: '#E58E26',
      text: 'Working in solo local studio. Open Multiplayer to create or join a live collaborative room.',
      timestamp: Date.now(),
    },
  ]);
  const [moodboard, setMoodboard] = useState<MoodboardItem[]>([
    {
      id: 'mb-local-1',
      title: 'Ripstop Carbon Weave',
      source: 'Atelier Library',
      imageUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
      addedBy: 'Studio Curated',
      tags: ['fabric', 'ripstop'],
    },
    {
      id: 'mb-local-2',
      title: 'Avionics Supply Crest',
      source: 'Atelier Library',
      imageUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
      addedBy: 'Studio Curated',
      tags: ['decal', 'crest'],
    },
  ]);
  const [sharedPrompts, setSharedPrompts] = useState<SharedAIPrompt[]>([]);
  const [synced3DTexture, setSynced3DTexture] = useState<string | null>(null);
  const [socialState, setSocialState] = useState<SocialStateSnapshot>({
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    threads: {},
    unreadByFriendId: {},
    directorySuggestions: [],
  });
  const [socialSearchResults, setSocialSearchResults] = useState<SocialUserSummary[]>([]);
  const [friendFeedback, setFriendFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const lastCursorSentRef = useRef(0);
  const myColorRef = useRef(
    CURSOR_PALETTE[Math.floor(Math.random() * CURSOR_PALETTE.length)]
  );
  const latestUserRef = useRef<UserProfile | null>(userProfile);
  const latestRoomCodeRef = useRef<string | null>(roomCode);
  const latestStudioModeRef = useRef<StudioMode>(studioMode);
  const activeMatchRef = useRef<CompetitionMatch | null>(activeMatch);
  const voiceClientRef = useRef<VoiceMeshClient | null>(null);
  const voiceSessionRef = useRef<{
    scope: 'room' | 'match';
    code: string;
    connected: boolean;
  }>({
    scope: 'room',
    code: '',
    connected: false,
  });

  latestUserRef.current = userProfile;
  latestRoomCodeRef.current = roomCode;
  latestStudioModeRef.current = studioMode;

  const studio2DRef = useRef<Studio2DCanvasHandle | null>(null);
  const studio3DRef = useRef<Studio3DViewportHandle | null>(null);
  const latestLayersRef = useRef<CanvasLayer[]>(layers);
  const latestTemplateRef = useRef<ClothingTemplateType>(templateType);
  const latestGarment3DRef = useRef<Garment3DType>(garment3D);
  const latestPbrRef = useRef<PBRSettings>(pbr);
  const latestMcpPoseRef = useRef<McpPoseAnimation>('front');
  const latestMcpBridgeInfoRef = useRef<McpBridgeSessionInfo>(mcpBridgeInfo);
  const mcpAgentPausedRef = useRef<boolean>(mcpAgentPaused);
  const mcpCancelTokenRef = useRef<number>(0);
  const mcpCursorHideTimerRef = useRef<number | null>(null);
  const executeMcpToolStepRef = useRef<
    (
      tool: McpToolName,
      args: Record<string, unknown>,
      source: 'external' | 'simulator',
      agentName: string
    ) => Promise<McpCommandResult>
  >(async () => ({
    ok: false,
    summary: 'Studio initializing',
    bodyPart: 'Studio',
    error: 'Studio not ready yet.',
  }));

  latestLayersRef.current = layers;
  latestTemplateRef.current = templateType;
  latestGarment3DRef.current = garment3D;
  latestPbrRef.current = pbr;
  latestMcpBridgeInfoRef.current = mcpBridgeInfo;
  mcpAgentPausedRef.current = mcpAgentPaused;
  activeMatchRef.current = activeMatch;
  voiceSessionRef.current = {
    scope: voiceScope || 'room',
    code: voiceCode || '',
    connected: voiceConnected,
  };

  const handleToggleLiteMode = () => {
    setLiteMode((prev) => {
      const next = !prev;
      safeStorageSet(LITE_MODE_STORAGE_KEY, String(next));
      return next;
    });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setSessionLoading(false);
      return;
    }

    let active = true;
    fetch('/api/auth/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; profile?: UserProfile | null } | null) => {
        if (!active) return;
        if (data && data.authenticated && data.profile) {
          setUserProfile(data.profile);
        }
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = (profile: UserProfile) => {
    const previous = userProfile;
    setUserProfile(profile);
    safeStorageSet(PROFILE_STORAGE_KEY, JSON.stringify(profile));

    if (previous && !previous.id.startsWith('user-demo-') && !previous.id.startsWith('demo-')) {
      const unlinkProviders = previous.connections
        .filter((prevConn) => {
          const nextConn = profile.connections.find((c) => c.provider === prevConn.provider);
          return prevConn.connected && (!nextConn || !nextConn.connected);
        })
        .map((c) => c.provider);

      fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          displayName: profile.displayName,
          handle: profile.handle,
          bio: profile.bio,
          avatarUrl: profile.avatarUrl,
          bannerUrl: profile.bannerUrl,
          unlinkProviders,
        }),
      }).catch(() => {
        // ignore if local demo session
      });
    }
  };

  const handleSignOut = () => {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {
      // ignore
    });
    if (voiceClientRef.current) {
      voiceClientRef.current.destroy();
      voiceClientRef.current = null;
    }
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setVoiceConnected(false);
    setVoiceScope(null);
    setVoiceCode(null);
    setVoiceMuted(false);
    setVoiceDeafened(false);
    setVoiceListenOnly(false);
    setVoiceWarning(null);
    setRoomVoicePeers([]);
    setActiveMatch(null);
    setSpectatingArena(false);
    setRoomCode(null);
    setRoomName(null);
    setCollaborators([]);
    setSocialState({
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      threads: {},
      unreadByFriendId: {},
      directorySuggestions: [],
    });
    setSocialSearchResults([]);
    setFriendFeedback(null);
    setUserProfile(null);
    setShowProfileModal(false);
    safeStorageRemove(PROFILE_STORAGE_KEY);
  };

  const handleUpdateProvider = (id: AIProviderId, patch: Partial<AIProviderConfig>) => {
    setProviders((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
      safeStorageSet(AI_CONFIG_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const handleRefreshCompetitions = useCallback(() => {
    sendWs({ type: 'comp:list' });
  }, [sendWs]);

  const buildCollaboratorSelf = useCallback(
    (profile: UserProfile, mode: StudioMode): Collaborator => {
      const creator = getCreatorStatus(profile.connections);
      return {
        id: profile.id,
        displayName: profile.displayName,
        handle: profile.handle,
        avatarUrl: profile.avatarUrl,
        bannerUrl: profile.bannerUrl,
        color: myColorRef.current,
        verifiedCreator: creator.verified,
        creatorPlatform: creator.platform,
        activeMode: mode,
      };
    },
    []
  );

  const userId = userProfile?.id || null;

  useEffect(() => {
    if (!userId) {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let disposed = false;
    let attempt = 0;

    const connectSocket = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        const currentUser = latestUserRef.current;
        if (!currentUser) return;
        const selfCollab = buildCollaboratorSelf(currentUser, latestStudioModeRef.current);
        ws.send(
          JSON.stringify({
            type: 'social:identify',
            user: {
              ...selfCollab,
              roomCode: latestRoomCodeRef.current,
            },
          })
        );
        ws.send(JSON.stringify({ type: 'comp:list' }));
        ws.send(
          JSON.stringify({
            type: 'mcp:register_studio',
            pairingCode:
              latestMcpBridgeInfoRef.current.pairingCode !== '------'
                ? latestMcpBridgeInfoRef.current.pairingCode
                : undefined,
            sessionToken: latestMcpBridgeInfoRef.current.sessionToken || undefined,
          })
        );
        if (latestRoomCodeRef.current) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: latestRoomCodeRef.current,
              user: selfCollab,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'mcp:registered': {
            setMcpBridgeInfo({
              pairingCode: String(msg.pairingCode || '------'),
              sessionToken: String(msg.sessionToken || ''),
              externalConnected: Boolean(msg.externalConnected),
              externalAgentName:
                typeof msg.externalAgentName === 'string' ? msg.externalAgentName : null,
            });
            setMcpAgentPaused(Boolean(msg.pausedByUser));
            break;
          }
          case 'mcp:status': {
            setMcpBridgeInfo((prev) => ({
              ...prev,
              externalConnected: Boolean(msg.connected),
              externalAgentName: typeof msg.agentName === 'string' ? msg.agentName : null,
            }));
            setMcpAgentPaused(Boolean(msg.pausedByUser));
            break;
          }
          case 'mcp:tool_call': {
            const callId = String(msg.callId || '');
            const tool = String(msg.tool || '') as McpToolName;
            const args = (msg.args && typeof msg.args === 'object'
              ? msg.args
              : {}) as Record<string, unknown>;
            const agentName = String(msg.agentName || 'External MCP Agent');
            if (!callId) break;
            setMcpExternalBusy(true);
            void executeMcpToolStepRef
              .current(tool, args, 'external', agentName)
              .then((result) => {
                ws.send(
                  JSON.stringify({
                    type: 'mcp:tool_result',
                    callId,
                    ok: result.ok,
                    summary: result.summary,
                    bodyPart: result.bodyPart,
                    details: result.details,
                    error: result.error,
                  })
                );
              })
              .finally(() => {
                setMcpExternalBusy(false);
              });
            break;
          }
          case 'social:state': {
            const snap = msg.social as SocialStateSnapshot | undefined;
            if (snap) setSocialState(snap);
            break;
          }
          case 'social:search_results': {
            if (Array.isArray(msg.results)) {
              setSocialSearchResults(msg.results as SocialUserSummary[]);
            }
            break;
          }
          case 'social:unread': {
            if (msg.unreadByFriendId && typeof msg.unreadByFriendId === 'object') {
              const unreadMap = msg.unreadByFriendId as Record<string, number>;
              setSocialState((prev) => ({
                ...prev,
                unreadByFriendId: unreadMap,
              }));
            }
            break;
          }
          case 'friend:feedback': {
            setFriendFeedback({
              ok: Boolean(msg.ok),
              message: String(msg.message || ''),
            });
            break;
          }
          case 'friend:dm_message': {
            const dm = msg.message as DirectMessageEntry | undefined;
            const currentId = latestUserRef.current?.id;
            if (!dm || !dm.id || !currentId) break;
            const peerId = dm.senderId === currentId ? dm.recipientId : dm.senderId;
            setSocialState((prev) => {
              const existing = prev.threads[peerId] || [];
              if (existing.some((m) => m.id === dm.id)) return prev;
              return {
                ...prev,
                threads: {
                  ...prev.threads,
                  [peerId]: [...existing, dm],
                },
              };
            });
            break;
          }
          case 'room:init': {
            const room = msg.room as RoomFullState;
            if (!room) break;
            setRoomName(room.name);
            setTemplateType(room.templateType);
            setGarment3D(room.garment3D);
            setPbr(room.pbr);
            setLayers(room.layers);
            setCollaborators(room.collaborators);
            setRoomChat(room.chat);
            setMoodboard(room.moodboard);
            setSharedPrompts(room.sharedPrompts);
            if (Array.isArray(msg.voicePeers)) {
              setRoomVoicePeers(msg.voicePeers as VoicePeerState[]);
            }
            break;
          }
          case 'room:error': {
            setRoomCode(null);
            setRoomName(null);
            break;
          }
          case 'comp:list_result': {
            if (Array.isArray(msg.matches)) {
              setCompetitionList(msg.matches as CompetitionSummary[]);
            }
            break;
          }
          case 'comp:state': {
            const nextMatch = msg.match as CompetitionMatch | undefined;
            if (!nextMatch) break;
            const prev = activeMatchRef.current;
            const currentUid = latestUserRef.current?.id;
            setActiveMatch(nextMatch);
            if (currentUid) {
              const me = nextMatch.participants.find((p) => p.userId === currentUid);
              const prevMe = prev?.participants.find((p) => p.userId === currentUid);
              const isNewMatch = !prev || prev.code !== nextMatch.code;
              if (isNewMatch) {
                setSpectatingArena(
                  me?.team === 'spectator' ||
                    nextMatch.status === 'voting' ||
                    nextMatch.status === 'finished'
                );
              } else if (prev?.status === 'lobby' && nextMatch.status === 'live') {
                setSpectatingArena(me?.team === 'spectator');
              } else if (nextMatch.status === 'voting' || nextMatch.status === 'finished') {
                setSpectatingArena(true);
              } else if (prevMe?.team !== me?.team && me?.team === 'spectator') {
                setSpectatingArena(true);
              }
            }
            break;
          }
          case 'comp:participant_progress': {
            const updatedP = msg.participant as CompetitionParticipant | undefined;
            if (!updatedP) break;
            setActiveMatch((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                participants: prev.participants.map((p) =>
                  p.userId === updatedP.userId ? updatedP : p
                ),
              };
            });
            break;
          }
          case 'comp:chat_message': {
            const compChatMsg = msg.message as CompetitionChatMessage | undefined;
            if (!compChatMsg?.id) break;
            setActiveMatch((prev) => {
              if (!prev) return prev;
              if (prev.chat.some((m) => m.id === compChatMsg.id)) return prev;
              return { ...prev, chat: [...prev.chat, compChatMsg] };
            });
            break;
          }
          case 'comp:left': {
            if (voiceSessionRef.current.connected && voiceSessionRef.current.scope === 'match') {
              voiceClientRef.current?.destroy();
              voiceClientRef.current = null;
              setVoiceConnected(false);
              setVoiceScope(null);
              setVoiceCode(null);
              setVoiceMuted(false);
              setVoiceDeafened(false);
              setVoiceListenOnly(false);
              setVoiceWarning(null);
            }
            setActiveMatch(null);
            setSpectatingArena(false);
            break;
          }
          case 'comp:error': {
            setCompError(String(msg.error || 'Competition action failed.'));
            break;
          }
          case 'voice:peers': {
            const peers = Array.isArray(msg.peers) ? (msg.peers as VoicePeerState[]) : [];
            const scope = msg.scope === 'match' ? 'match' : 'room';
            const code = String(msg.code || '');
            if (scope === 'room') {
              setRoomVoicePeers(peers);
            } else {
              setActiveMatch((prev) =>
                prev && prev.code === code ? { ...prev, voicePeers: peers } : prev
              );
            }
            const uid = latestUserRef.current?.id;
            const sess = voiceSessionRef.current;
            if (sess.connected && sess.scope === scope && sess.code === code && uid) {
              const remoteIds = peers.filter((p) => p.userId !== uid).map((p) => p.userId);
              voiceClientRef.current?.syncPeers(remoteIds);
              const newPeerId = typeof msg.newPeerId === 'string' ? msg.newPeerId : null;
              if (newPeerId && newPeerId !== uid) {
                voiceClientRef.current?.initiateCallTo(newPeerId);
              }
            }
            break;
          }
          case 'voice:signal': {
            const sess = voiceSessionRef.current;
            const scope = msg.scope === 'match' ? 'match' : 'room';
            const code = String(msg.code || '');
            if (sess.connected && sess.scope === scope && sess.code === code && msg.fromUserId) {
              voiceClientRef.current?.handleSignal({
                fromUserId: String(msg.fromUserId),
                signalType: msg.signalType as 'offer' | 'answer' | 'ice',
                payload: msg.payload,
              });
            }
            break;
          }
          case 'user:joined':
          case 'user:left':
          case 'collaborators:update': {
            if (Array.isArray(msg.collaborators)) {
              setCollaborators(msg.collaborators as Collaborator[]);
            }
            if (Array.isArray(msg.layers)) {
              setLayers(msg.layers as CanvasLayer[]);
            }
            if (msg.type === 'user:left' && msg.userId) {
              setRemoteCursors((prev) => prev.filter((c) => c.userId !== msg.userId));
            }
            break;
          }
          case 'cursor:moved': {
            const cursor = msg.cursor as RemoteCursor;
            if (!cursor || !cursor.userId || cursor.userId === latestUserRef.current?.id) break;
            setRemoteCursors((prev) => {
              const idx = prev.findIndex((c) => c.userId === cursor.userId);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = cursor;
                return copy;
              }
              return [...prev, cursor];
            });
            break;
          }
          case 'layers:sync': {
            if (Array.isArray(msg.layers)) {
              setLayers(msg.layers as CanvasLayer[]);
            }
            break;
          }
          case 'layer:data': {
            const layerId = String(msg.layerId || '');
            const dataUrl = String(msg.dataUrl || '');
            setLayers((prev) =>
              prev.map((l) => (l.id === layerId ? { ...l, dataUrl } : l))
            );
            break;
          }
          case 'template:change': {
            setTemplateType(msg.templateType as ClothingTemplateType);
            break;
          }
          case 'garment3d:change': {
            setGarment3D(msg.garment3D as Garment3DType);
            break;
          }
          case 'garment3d:pbr': {
            if (msg.pbr) setPbr(msg.pbr as PBRSettings);
            break;
          }
          case 'garment3d:texture': {
            if (msg.textureDataUrl) setSynced3DTexture(String(msg.textureDataUrl));
            break;
          }
          case 'chat:message': {
            const chatMsg = msg.message as RoomChatMessage;
            if (chatMsg && chatMsg.id) {
              setRoomChat((prev) =>
                prev.some((m) => m.id === chatMsg.id) ? prev : [...prev, chatMsg]
              );
            }
            break;
          }
          case 'moodboard:sync': {
            if (Array.isArray(msg.moodboard)) {
              setMoodboard(msg.moodboard as MoodboardItem[]);
            }
            break;
          }
          case 'ai:prompts_sync': {
            if (Array.isArray(msg.sharedPrompts)) {
              setSharedPrompts(msg.sharedPrompts as SharedAIPrompt[]);
            }
            break;
          }
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!disposed && latestUserRef.current) {
          const delay = Math.min(5000, 600 * Math.pow(1.6, attempt));
          attempt += 1;
          reconnectTimerRef.current = window.setTimeout(connectSocket, delay);
        }
      };
    };

    connectSocket();

    return () => {
      disposed = true;
      if (voiceClientRef.current) {
        voiceClientRef.current.destroy();
        voiceClientRef.current = null;
      }
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [userId, buildCollaboratorSelf]);

  // Countdown clock for active live / voting competition phase
  useEffect(() => {
    if (!activeMatch || (activeMatch.status !== 'live' && activeMatch.status !== 'voting')) {
      setMatchCountdownSec(null);
      return;
    }
    const targetEnd =
      activeMatch.status === 'live' ? activeMatch.endsAt : activeMatch.votingEndsAt;
    if (!targetEnd) {
      setMatchCountdownSec(null);
      return;
    }
    const tick = () => {
      setMatchCountdownSec(Math.max(0, Math.ceil((targetEnd - Date.now()) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [activeMatch?.code, activeMatch?.status, activeMatch?.endsAt, activeMatch?.votingEndsAt]);

  // Auto-dismiss transient competition error banner
  useEffect(() => {
    if (!compError) return;
    const t = window.setTimeout(() => setCompError(null), 4000);
    return () => window.clearTimeout(t);
  }, [compError]);

  // Sync profile edits (handle / displayName / avatar) onto live social socket
  useEffect(() => {
    if (!userProfile) return;
    const selfCollab = buildCollaboratorSelf(userProfile, studioMode);
    sendWs({
      type: 'social:identify',
      user: {
        ...selfCollab,
        roomCode,
      },
    });
  }, [userProfile, studioMode, roomCode, buildCollaboratorSelf, sendWs]);

  // Join multiplayer room cleanly over active WebSocket when roomCode changes
  useEffect(() => {
    if (!userProfile || !roomCode) return;
    const selfCollab = buildCollaboratorSelf(userProfile, studioMode);
    sendWs({ type: 'room:join', code: roomCode, user: selfCollab });
  }, [roomCode, userProfile, studioMode, buildCollaboratorSelf, sendWs]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen-safe w-full bg-[#0C0D10] text-[#F1F3F5] flex items-center justify-center">
        <div className="text-sm text-[#9CA3AF]">Verifying studio session...</div>
      </div>
    );
  }

  if (!userProfile) {
    return <AuthGate onAuthenticate={handleSaveProfile} />;
  }

  const creatorStatus = getCreatorStatus(userProfile.connections);

  const handleModeSwitch = (mode: StudioMode) => {
    setSpectatingArena(false);
    setStudioMode(mode);
    sendWs({ type: 'mode:change', mode });
  };

  const stopVoiceSession = (sendLeave = true) => {
    const sess = voiceSessionRef.current;
    if (sendLeave && sess.connected && sess.code) {
      sendWs({ type: 'voice:leave', scope: sess.scope, code: sess.code });
    }
    if (voiceClientRef.current) {
      voiceClientRef.current.destroy();
      voiceClientRef.current = null;
    }
    setVoiceConnected(false);
    setVoiceScope(null);
    setVoiceCode(null);
    setVoiceMuted(false);
    setVoiceDeafened(false);
    setVoiceListenOnly(false);
    setVoiceWarning(null);
  };

  const handleJoinVoice = async (scope: 'room' | 'match', code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;
    if (voiceSessionRef.current.connected) {
      stopVoiceSession(true);
    }

    const client = new VoiceMeshClient({
      onSignalOut: (toUserId, signalType, payload) => {
        sendWs({
          type: 'voice:signal',
          scope,
          code: cleanCode,
          toUserId,
          signalType,
          payload,
        });
      },
      onSpeakingChange: (speaking) => {
        sendWs({
          type: 'voice:state',
          scope,
          code: cleanCode,
          speaking,
        });
      },
    });
    voiceClientRef.current = client;

    const micRes = await client.startMicrophone();
    setVoiceScope(scope);
    setVoiceCode(cleanCode);
    setVoiceConnected(true);
    setVoiceListenOnly(micRes.listenOnly);
    setVoiceMuted(micRes.listenOnly);
    setVoiceDeafened(false);
    setVoiceWarning(micRes.warning || null);

    const matchTeam =
      scope === 'match'
        ? activeMatchRef.current?.participants.find((p) => p.userId === userProfile.id)?.team
        : undefined;

    sendWs({
      type: 'voice:join',
      scope,
      code: cleanCode,
      peer: {
        displayName: userProfile.displayName,
        handle: userProfile.handle,
        avatarUrl: userProfile.avatarUrl,
        team: matchTeam,
        muted: micRes.listenOnly,
        listenOnly: micRes.listenOnly,
      },
    });
  };

  const handleToggleVoiceMute = () => {
    if (voiceListenOnly) return;
    const nextMuted = !voiceMuted;
    setVoiceMuted(nextMuted);
    voiceClientRef.current?.setMuted(nextMuted);
    if (voiceConnected && voiceScope && voiceCode) {
      sendWs({
        type: 'voice:state',
        scope: voiceScope,
        code: voiceCode,
        muted: nextMuted,
        speaking: false,
      });
    }
  };

  const handleToggleVoiceDeafen = () => {
    const nextDeafened = !voiceDeafened;
    setVoiceDeafened(nextDeafened);
    voiceClientRef.current?.setDeafened(nextDeafened);
  };

  const handleCreateMatch = (config: {
    title: string;
    theme: string;
    format: CompetitionFormat;
    customTeamSize?: number;
    durationSec: number;
    allowSpectators: boolean;
    requestedTeam: CompetitionTeamId;
  }) => {
    const selfCollab = buildCollaboratorSelf(userProfile, studioMode);
    sendWs({
      type: 'comp:create',
      ...config,
      templateType,
      garment3D,
      user: selfCollab,
    });
  };

  const handleJoinMatch = (code: string, requestedTeam?: CompetitionTeamId) => {
    const selfCollab = buildCollaboratorSelf(userProfile, studioMode);
    sendWs({
      type: 'comp:join',
      code,
      requestedTeam,
      templateType,
      garment3D,
      user: selfCollab,
    });
  };

  const handleLeaveMatch = () => {
    if (voiceConnected && voiceScope === 'match') {
      stopVoiceSession(true);
    }
    sendWs({ type: 'comp:leave' });
    setActiveMatch(null);
    setSpectatingArena(false);
  };

  const handleTemplateChange = (t: ClothingTemplateType) => {
    setTemplateType(t);
    sendWs({ type: 'template:change', templateType: t });
  };

  const handleLayersChange = (nextLayers: CanvasLayer[]) => {
    setLayers(nextLayers);
    sendWs({ type: 'layer:sync_all', layers: nextLayers });
  };

  const handleLayerDataSync = (layerId: string, dataUrl: string) => {
    sendWs({ type: 'layer:data', layerId, dataUrl });
  };

  const handleToggleLayerLock = (layerId: string) => {
    const target = layers.find((l) => l.id === layerId);
    if (!target) return;
    if (target.lockedByUserId === userProfile.id) {
      setLayers((prev) =>
        prev.map((l) =>
          l.id === layerId ? { ...l, lockedByUserId: null, lockedByName: null } : l
        )
      );
      sendWs({ type: 'layer:unlock', layerId });
    } else if (!target.lockedByUserId) {
      setLayers((prev) =>
        prev.map((l) =>
          l.id === layerId
            ? { ...l, lockedByUserId: userProfile.id, lockedByName: userProfile.displayName }
            : l
        )
      );
      sendWs({ type: 'layer:lock', layerId, userName: userProfile.displayName });
    }
  };

  const handleCursorMove = (x: number, y: number) => {
    if (!roomCode) return;
    const now = Date.now();
    if (now - lastCursorSentRef.current < 50) return;
    lastCursorSentRef.current = now;
    const cursor: RemoteCursor = {
      userId: userProfile.id,
      displayName: userProfile.displayName,
      verifiedCreator: creatorStatus.verified,
      color: myColorRef.current,
      x,
      y,
      mode: studioMode,
    };
    sendWs({ type: 'cursor:move', cursor });
  };

  const handleSendRoomChat = (text: string) => {
    const message: RoomChatMessage = {
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: userProfile.id,
      displayName: userProfile.displayName,
      verifiedCreator: creatorStatus.verified,
      color: myColorRef.current,
      text,
      timestamp: Date.now(),
    };
    if (roomCode) {
      sendWs({ type: 'chat:send', message });
    } else {
      setRoomChat((prev) => [...prev, message]);
    }
  };

  const handleAddMoodboardItem = (item: MoodboardItem) => {
    if (roomCode) {
      sendWs({ type: 'moodboard:add', item });
    } else {
      setMoodboard((prev) => [item, ...prev]);
    }
  };

  const handleRemoveMoodboardItem = (itemId: string) => {
    if (roomCode) {
      sendWs({ type: 'moodboard:remove', itemId });
    } else {
      setMoodboard((prev) => prev.filter((m) => m.id !== itemId));
    }
  };

  const handleShareAIPrompt = (entry: SharedAIPrompt) => {
    if (roomCode) {
      sendWs({ type: 'ai:share', entry });
    } else {
      setSharedPrompts((prev) => [entry, ...prev]);
    }
  };

  const handleUpvoteAIPrompt = (promptId: string) => {
    if (roomCode) {
      sendWs({ type: 'ai:upvote', promptId });
    } else {
      setSharedPrompts((prev) =>
        prev.map((p) => {
          if (p.id !== promptId) return p;
          const already = p.upvotedBy.includes(userProfile.id);
          const upvotedBy = already
            ? p.upvotedBy.filter((id) => id !== userProfile.id)
            : [...p.upvotedBy, userProfile.id];
          return { ...p, upvotedBy, upvotes: upvotedBy.length };
        })
      );
    }
  };

  // ---------------------------------------------------------------------------
  // MCP Tool Executor (Runs both external JSON-RPC tool calls & simulator steps)
  // ---------------------------------------------------------------------------
  const captureMcpSnapshot = (): McpUndoSnapshot => ({
    templateType: latestTemplateRef.current,
    garment3D: latestGarment3DRef.current,
    pbr: { ...latestPbrRef.current },
    layers: latestLayersRef.current.map((l) => ({ ...l })),
    pose: latestMcpPoseRef.current,
  });

  const executeMcpToolStep = async (
    tool: McpToolName,
    args: Record<string, unknown>,
    source: 'external' | 'simulator',
    agentName: string
  ): Promise<McpCommandResult> => {
    if (mcpAgentPausedRef.current) {
      return {
        ok: false,
        summary: `Blocked ${tool} — creator took over manual control.`,
        bodyPart: 'Studio',
        error: 'Agent paused by user ("Take Over Control").',
      };
    }

    const entryId = `mcp-step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const snapshotBefore = captureMcpSnapshot();

    const moveAgentCursor = (x: number, y: number, bodyPart: string, actionLabel: string) => {
      if (mcpCursorHideTimerRef.current !== null) {
        window.clearTimeout(mcpCursorHideTimerRef.current);
      }
      setMcpAgentCursor({
        active: true,
        agentName,
        bodyPart,
        x,
        y,
        actionLabel,
        mode: latestStudioModeRef.current,
        updatedAt: Date.now(),
      });
      mcpCursorHideTimerRef.current = window.setTimeout(() => {
        setMcpAgentCursor((prev) => (prev ? { ...prev, active: false } : null));
      }, 4500);
    };

    const recordFeed = (result: McpCommandResult) => {
      const entry: McpFeedEntry = {
        id: entryId,
        tool,
        summary: result.summary,
        bodyPart: result.bodyPart,
        status: result.ok ? 'success' : 'error',
        source,
        agentName,
        timestamp: Date.now(),
        detail: result.error,
        snapshotBefore,
      };
      setMcpFeed((prev) => [entry, ...prev].slice(0, 80));
    };

    try {
      if (tool === 'canvas_create_layer') {
        const layerName = String(args.name || `MCP Layer ${latestLayersRef.current.length + 1}`).trim();
        const typeRaw = String(args.type || 'shirt').toLowerCase();
        const requestedId =
          typeof args.id === 'string' && args.id.trim()
            ? args.id.trim()
            : `layer-mcp-${Date.now().toString(36)}`;

        if (typeRaw === 'shirt' || typeRaw === 'pants' || typeRaw === 'tshirt') {
          if (latestTemplateRef.current !== typeRaw) {
            latestTemplateRef.current = typeRaw;
            setTemplateType(typeRaw);
            sendWs({ type: 'template:change', templateType: typeRaw });
          }
        }

        const newLayer: CanvasLayer = {
          id: requestedId,
          name: layerName,
          visible: true,
          opacity: 1,
          lockedByUserId: null,
          lockedByName: null,
          dataUrl: '',
        };
        const nextLayers = [...latestLayersRef.current, newLayer];
        latestLayersRef.current = nextLayers;
        setLayers(nextLayers);
        sendWs({ type: 'layer:sync_all', layers: nextLayers });

        moveAgentCursor(295, 138, 'Torso Front', `Created "${layerName}"`);
        const res: McpCommandResult = {
          ok: true,
          summary: `Created layer "${layerName}" (${typeRaw})`,
          bodyPart: typeRaw === 'pants' ? 'Pants UV' : 'Torso',
          details: { layerId: requestedId, type: typeRaw },
        };
        recordFeed(res);
        return res;
      }

      if (tool === 'canvas_draw_shape_or_pattern') {
        const layerId = String(args.layerId || 'active');
        const shape = String(args.shape || 'rect') as McpShapeKind;
        const color = String(args.color || '#E58E26');
        const x = Number(args.x ?? 231);
        const y = Number(args.y ?? 74);
        const width = Number(args.width ?? 128);
        const height = Number(args.height ?? 128);
        const text = typeof args.text === 'string' ? args.text : undefined;

        const bodyPart = detectBodyPartFromUV(
          x + width / 2,
          y + height / 2,
          latestTemplateRef.current
        );
        moveAgentCursor(x + width / 2, y + height / 2, bodyPart, `Drawing ${shape}`);

        if (latestStudioModeRef.current === '3d' && studio3DRef.current) {
          studio3DRef.current.drawPattern({ shape, color, x, y, width, height, text });
          const res: McpCommandResult = {
            ok: true,
            summary: `Painted ${shape} (${color}) onto ${bodyPart} in 3D UV`,
            bodyPart,
            details: { shape, color, x, y, width, height },
          };
          recordFeed(res);
          return res;
        }

        if (studio2DRef.current) {
          const drawn = studio2DRef.current.drawShape({
            layerId,
            shape,
            color,
            x,
            y,
            width,
            height,
            text,
          });
          // Keep latestLayersRef up-to-date sequentially for multi-step commands
          latestLayersRef.current = latestLayersRef.current.map((l) =>
            l.id === drawn.layerId ? { ...l, dataUrl: drawn.dataUrl } : l
          );
          const res: McpCommandResult = {
            ok: drawn.ok,
            summary: `Drew ${shape} (${color}) on ${drawn.bodyPart}`,
            bodyPart: drawn.bodyPart,
            details: { layerId: drawn.layerId, shape, color },
          };
          recordFeed(res);
          return res;
        }

        const errRes: McpCommandResult = {
          ok: false,
          summary: `Canvas editor not mounted for ${shape}`,
          bodyPart,
          error: 'Active 2D/3D canvas handle unavailable.',
        };
        recordFeed(errRes);
        return errRes;
      }

      if (tool === 'canvas_apply_image_url') {
        const layerId = String(args.layerId || 'active');
        const imageUrl = String(args.imageUrl || '');
        const x = Number(args.x ?? 295);
        const y = Number(args.y ?? 138);
        const scale = Number(args.scale ?? 0.8);
        const bodyPart = detectBodyPartFromUV(x, y, latestTemplateRef.current);

        moveAgentCursor(x, y, bodyPart, 'Placing graphic decal');

        if (latestStudioModeRef.current === '3d' && studio3DRef.current) {
          studio3DRef.current.applyImage(imageUrl);
          const res: McpCommandResult = {
            ok: true,
            summary: `Applied graphic onto ${bodyPart} (3D UV)`,
            bodyPart,
            details: { imageUrl, x, y, scale },
          };
          recordFeed(res);
          return res;
        }

        if (studio2DRef.current) {
          const applied = await studio2DRef.current.applyImage({
            layerId,
            imageUrl,
            x,
            y,
            scale,
          });
          const res: McpCommandResult = {
            ok: applied.ok,
            summary: applied.ok
              ? `Placed graphic on ${applied.bodyPart}`
              : `Image placement failed: ${applied.error || 'Unknown error'}`,
            bodyPart: applied.bodyPart,
            error: applied.error,
          };
          recordFeed(res);
          return res;
        }

        const errRes: McpCommandResult = {
          ok: false,
          summary: 'Canvas editor not mounted for image placement',
          bodyPart,
          error: 'Canvas not ready.',
        };
        recordFeed(errRes);
        return errRes;
      }

      if (tool === 'studio_set_3d_material') {
        const meshPart = String(args.meshPart || 'all');
        const colorHex = String(args.colorHex || latestPbrRef.current.baseColor);
        const mapped = mapMcpFabricPreset(args.fabricPreset);
        const roughness = Math.max(
          0.05,
          Math.min(1, Number(args.roughness ?? mapped.roughnessOverride ?? latestPbrRef.current.roughness))
        );
        const metallic = Math.max(
          0,
          Math.min(1, Number(args.metallic ?? mapped.metallicOverride ?? latestPbrRef.current.metalness))
        );

        const nextGarment = String(args.garment3D || '') as Garment3DType;
        if (
          nextGarment === 'hoodie' ||
          nextGarment === 'jacket' ||
          nextGarment === 'sneakers' ||
          nextGarment === 'cap'
        ) {
          latestGarment3DRef.current = nextGarment;
          setGarment3D(nextGarment);
          sendWs({ type: 'garment3d:change', garment3D: nextGarment });
        }

        const nextPbr: PBRSettings = {
          ...latestPbrRef.current,
          fabricPreset: mapped.preset,
          baseColor: colorHex,
          roughness,
          metalness: metallic,
        };
        latestPbrRef.current = nextPbr;
        setPbr(nextPbr);
        sendWs({ type: 'garment3d:pbr', pbr: nextPbr });

        moveAgentCursor(295, 140, `3D · ${meshPart}`, `Material: ${mapped.preset}`);
        const res: McpCommandResult = {
          ok: true,
          summary: `Updated 3D material (${mapped.preset}, R:${roughness.toFixed(2)}, M:${metallic.toFixed(2)}) on ${meshPart}`,
          bodyPart: `3D · ${meshPart}`,
          details: { meshPart, colorHex, roughness, metallic, fabricPreset: mapped.preset },
        };
        recordFeed(res);
        return res;
      }

      if (tool === 'studio_preview_pose') {
        const animationName = normalizePoseName(args.animationName);
        latestMcpPoseRef.current = animationName;
        setMcpPose({ name: animationName, nonce: Date.now() });
        moveAgentCursor(295, 180, '3D Mannequin', `Pose: ${animationName}`);
        const res: McpCommandResult = {
          ok: true,
          summary: `Previewing 3D pose "${animationName}" to inspect garment seams`,
          bodyPart: '3D Mannequin',
          details: { animationName },
        };
        recordFeed(res);
        return res;
      }

      if (tool === 'studio_export_roblox_template') {
        const format = normalizeExportFormat(args.format);
        if (format === 'png' && studio2DRef.current) {
          const exp = studio2DRef.current.exportPng();
          const res: McpCommandResult = {
            ok: exp.ok,
            summary: `Exported ${exp.width}×${exp.height} Roblox PNG (${exp.filename})`,
            bodyPart: 'Export',
            details: exp,
          };
          recordFeed(res);
          return res;
        }
        if (studio3DRef.current) {
          const exp = studio3DRef.current.exportBundle(format);
          const res: McpCommandResult = {
            ok: exp.ok,
            summary: `Exported 3D ${format.toUpperCase()} + PBR texture maps`,
            bodyPart: 'Export',
            details: exp,
          };
          recordFeed(res);
          return res;
        }
        const compositeUrl = studio2DRef.current?.captureCompositeDataUrl() || '';
        const res: McpCommandResult = {
          ok: true,
          summary: `Prepared Roblox ${format.toUpperCase()} export package`,
          bodyPart: 'Export',
          details: { format, hasComposite: Boolean(compositeUrl) },
        };
        recordFeed(res);
        return res;
      }

      const unknownRes: McpCommandResult = {
        ok: false,
        summary: `Unsupported MCP tool "${tool}"`,
        bodyPart: 'Studio',
        error: 'Unsupported tool',
      };
      recordFeed(unknownRes);
      return unknownRes;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'MCP execution failed.';
      const errRes: McpCommandResult = {
        ok: false,
        summary: `${tool} failed: ${msg}`,
        bodyPart: 'Studio',
        error: msg,
      };
      recordFeed(errRes);
      return errRes;
    }
  };

  executeMcpToolStepRef.current = executeMcpToolStep;

  const handleRunMcpSimulatorCommand = async (
    rawInput: string
  ): Promise<{ ok: boolean; message: string }> => {
    const parsed = parseMcpCommandInput(rawInput);
    if (parsed.kind === 'error') {
      return { ok: false, message: parsed.error };
    }

    // Resume control automatically if user explicitly triggers Simulator Run
    if (mcpAgentPausedRef.current) {
      mcpAgentPausedRef.current = false;
      setMcpAgentPaused(false);
      sendWs({ type: 'mcp:pause', paused: false });
    }

    const token = ++mcpCancelTokenRef.current;
    setMcpSimulatorRunning(true);
    const agentLabel = parsed.kind === 'jsonrpc' ? 'JSON-RPC Client' : 'MCP Studio Agent';
    let completed = 0;

    try {
      for (const step of parsed.steps) {
        if (token !== mcpCancelTokenRef.current || mcpAgentPausedRef.current) {
          return {
            ok: false,
            message: `Agent paused after ${completed} step(s) — manual control active.`,
          };
        }
        const res = await executeMcpToolStepRef.current(step.tool, step.args, 'simulator', agentLabel);
        if (res.ok) completed += 1;
        await new Promise((r) => setTimeout(r, 220));
      }
      return {
        ok: true,
        message: `Executed ${completed}/${parsed.steps.length} MCP tool call(s) live on canvas.`,
      };
    } finally {
      if (token === mcpCancelTokenRef.current) {
        setMcpSimulatorRunning(false);
      }
    }
  };

  const handleTakeOverMcpControl = () => {
    mcpCancelTokenRef.current += 1;
    setMcpSimulatorRunning(false);
    setMcpExternalBusy(false);
    setMcpAgentPaused(true);
    mcpAgentPausedRef.current = true;
    setMcpAgentCursor(null);
    sendWs({ type: 'mcp:pause', paused: true });
  };

  const handleResumeMcpControl = () => {
    setMcpAgentPaused(false);
    mcpAgentPausedRef.current = false;
    sendWs({ type: 'mcp:pause', paused: false });
  };

  const handleUndoLastMcpStep = () => {
    const idx = mcpFeed.findIndex((item) => item.status === 'success' && item.snapshotBefore);
    if (idx === -1) return;
    const target = mcpFeed[idx];
    const snap = target.snapshotBefore!;
    setTemplateType(snap.templateType);
    setGarment3D(snap.garment3D);
    setPbr(snap.pbr);
    setLayers(snap.layers);
    latestLayersRef.current = snap.layers;
    setMcpPose({ name: snap.pose, nonce: Date.now() });
    sendWs({ type: 'template:change', templateType: snap.templateType });
    sendWs({ type: 'garment3d:change', garment3D: snap.garment3D });
    sendWs({ type: 'garment3d:pbr', pbr: snap.pbr });
    sendWs({ type: 'layer:sync_all', layers: snap.layers });
    setMcpFeed((prev) =>
      prev.map((entry, i) => (i === idx ? { ...entry, status: 'undone' } : entry))
    );
  };

  const mcpAgentControlling =
    !mcpAgentPaused &&
    (mcpSimulatorRunning || mcpExternalBusy || Boolean(mcpAgentCursor?.active));

  return (
    <div className="min-h-screen-safe lg:h-screen-safe w-full lg:overflow-hidden bg-[#0C0D10] text-[#F1F3F5] flex flex-col">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-white/8 bg-[#111318] flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Single-Line Brand Wordmark */}
        <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          AtelierBlox
        </span>

        {/* Zone 2: Clean Single-Line Nav Links + Performance / Lite Mode Toggle */}
        <nav
          aria-label="Studio workspace navigation"
          className="flex items-center gap-3 sm:gap-5 overflow-x-auto legacy-scroll-touch min-w-0"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('2d')}
            className={`py-4 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              studioMode === '2d'
                ? 'border-[#E58E26] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            2D Classic
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('3d')}
            className={`py-4 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              studioMode === '3d'
                ? 'border-[#E58E26] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            3D Layered
          </button>
          <button
            type="button"
            onClick={() => setShowMultiplayerModal(true)}
            className="py-4 text-xs sm:text-sm font-medium border-b-2 border-transparent text-[#9CA3AF] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {roomCode ? `Room · ${roomCode}` : 'Multiplayer'}
          </button>
          <button
            type="button"
            onClick={() => setShowCompetitionModal(true)}
            className={`py-4 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeMatch
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            {activeMatch
              ? `Arena · ${activeMatch.code}${
                  matchCountdownSec !== null ? ` (${matchCountdownSec}s)` : ''
                }`
              : 'Competitions'}
          </button>
          <button
            type="button"
            onClick={() => setShowModelModal(true)}
            className="py-4 text-xs sm:text-sm font-medium border-b-2 border-transparent text-[#9CA3AF] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            AI Models
          </button>
          <button
            type="button"
            onClick={() => setShowMcpModal(true)}
            data-testid="mcp-bridge-button"
            aria-label={`MCP Studio Bridge — ${
              mcpAgentControlling
                ? 'AI Agent Controlling Canvas'
                : mcpBridgeInfo.externalConnected && !mcpAgentPaused
                  ? 'Agent Connected'
                  : 'Agent Disconnected'
            }`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mcpAgentControlling
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                : mcpBridgeInfo.externalConnected && !mcpAgentPaused
                  ? 'bg-[#E58E26]/15 border-[#E58E26]/50 text-[#F59E0B]'
                  : 'bg-[#181B22] border-white/10 text-[#C4C9D4] hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span>MCP Studio Bridge</span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                mcpAgentControlling
                  ? 'bg-emerald-400 animate-pulse'
                  : mcpBridgeInfo.externalConnected && !mcpAgentPaused
                    ? 'bg-[#E58E26]'
                    : 'bg-[#6B7280]'
              }`}
            />
            <span className="hidden xl:inline text-[11px] font-mono opacity-90">
              {mcpAgentControlling
                ? 'AI Agent Controlling Canvas'
                : 'Agent Disconnected'}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={liteMode}
            title="Toggle Performance / Lite Mode (reduces RAM & GPU memory on low-end devices)"
            onClick={handleToggleLiteMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              liteMode
                ? 'bg-[#E58E26]/15 border-[#E58E26]/60 text-[#F59E0B]'
                : 'bg-[#181B22] border-white/10 text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{liteMode ? 'Lite: On' : 'Lite: Off'}</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Profile Action */}
        <button
          type="button"
          onClick={() => setShowProfileModal(true)}
          aria-label="Open creator profile and settings"
          className="min-h-[38px] inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/10 transition-colors shrink-0"
        >
          <img
            src={userProfile.avatarUrl}
            alt={userProfile.displayName}
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-md object-cover"
          />
          <span className="hidden sm:inline text-xs font-semibold text-white whitespace-nowrap max-w-[120px] truncate">
            {userProfile.displayName}
          </span>
          {creatorStatus.verified && (
            <VerifiedCreatorBadge platform={creatorStatus.platform} size="xs" />
          )}
        </button>
      </header>

      {compError && (
        <div
          role="alert"
          className="px-4 py-2 bg-red-500/15 border-b border-red-500/30 text-xs text-red-200 flex items-center justify-between gap-3 shrink-0"
        >
          <span>{compError}</span>
          <button
            type="button"
            onClick={() => setCompError(null)}
            className="text-[11px] font-semibold text-red-100 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Body */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden legacy-scroll-touch">
        {activeMatch && spectatingArena ? (
          <CompetitionArenaView
            match={activeMatch}
            currentUserId={userProfile.id}
            timeRemainingSec={matchCountdownSec}
            onCastVote={(team) => sendWs({ type: 'comp:vote', team })}
            onBackToStudio={() => setSpectatingArena(false)}
            onResetMatch={() => sendWs({ type: 'comp:reset' })}
          />
        ) : studioMode === '2d' ? (
          <Studio2DCanvas
            ref={studio2DRef}
            currentUserId={userProfile.id}
            currentUserName={userProfile.displayName}
            templateType={templateType}
            onChangeTemplateType={handleTemplateChange}
            layers={layers}
            onLayersChange={handleLayersChange}
            onLayerDataSync={handleLayerDataSync}
            onToggleLayerLock={handleToggleLayerLock}
            remoteCursors={remoteCursors}
            onCursorMove={handleCursorMove}
            pendingImageStamp={pendingImageStamp}
            onConsumePendingStamp={() => setPendingImageStamp(null)}
            liteMode={liteMode}
            mcpAgentCursor={mcpAgentCursor}
            mcpPose={mcpPose}
            onCompositeSnapshot={(dataUrl, bumpStroke) => {
              if (activeMatch) {
                sendWs({
                  type: 'comp:progress',
                  previewDataUrl: dataUrl,
                  templateType,
                  garment3D,
                  activeMode: '2d',
                  bumpStroke,
                });
              }
            }}
          />
        ) : (
          <Suspense
            fallback={
              <div className="flex-1 min-h-[380px] flex items-center justify-center text-sm text-[#9CA3AF] bg-[#0D0F14]">
                Loading 3D studio viewport...
              </div>
            }
          >
            <Studio3DViewport
              ref={studio3DRef}
              garment={garment3D}
              onChangeGarment={(g) => {
                setGarment3D(g);
                sendWs({ type: 'garment3d:change', garment3D: g });
              }}
              pbr={pbr}
              onChangePbr={(next) => {
                setPbr(next);
                sendWs({ type: 'garment3d:pbr', pbr: next });
              }}
              pendingImageStamp={pendingImageStamp}
              onConsumePendingStamp={() => setPendingImageStamp(null)}
              syncedTextureUrl={synced3DTexture}
              mcpAgentCursor={mcpAgentCursor}
              mcpPose={mcpPose}
              onBroadcastTexture={(dataUrl) => {
                sendWs({ type: 'garment3d:texture', textureDataUrl: dataUrl });
                if (activeMatch) {
                  sendWs({
                    type: 'comp:progress',
                    previewDataUrl: dataUrl,
                    templateType,
                    garment3D,
                    activeMode: '3d',
                    bumpStroke: true,
                  });
                }
              }}
              liteMode={liteMode}
            />
          </Suspense>
        )}

        {/* Docked Co-Op AI Assistant, Web Reference Search, Room, Friends & Arena Panel */}
        <AICopilotSidebar
          currentUser={userProfile}
          studioMode={studioMode}
          providers={providers}
          roleAssignments={roleAssignments}
          onAssignRole={(role, providerId) =>
            setRoleAssignments((prev) => ({ ...prev, [role]: providerId }))
          }
          onOpenModelManager={() => setShowModelModal(true)}
          onApplyImageToCanvas={(url) =>
            setPendingImageStamp({ url, nonce: Date.now() })
          }
          roomCode={roomCode}
          roomName={roomName}
          collaborators={collaborators}
          roomChat={roomChat}
          moodboard={moodboard}
          sharedPrompts={sharedPrompts}
          onSendRoomChat={handleSendRoomChat}
          onAddMoodboardItem={handleAddMoodboardItem}
          onRemoveMoodboardItem={handleRemoveMoodboardItem}
          onShareAIPrompt={handleShareAIPrompt}
          onUpvoteAIPrompt={handleUpvoteAIPrompt}
          onOpenMultiplayerLobby={() => setShowMultiplayerModal(true)}
          liteMode={liteMode}
          socialState={socialState}
          socialSearchResults={socialSearchResults}
          friendFeedback={friendFeedback}
          onClearFriendFeedback={() => setFriendFeedback(null)}
          onSearchUsers={(query) => sendWs({ type: 'social:search', query })}
          onSendFriendRequest={(target) => sendWs({ type: 'friend:request', target })}
          onAcceptFriendRequest={(requestId) => sendWs({ type: 'friend:accept', requestId })}
          onDeclineFriendRequest={(requestId) => sendWs({ type: 'friend:decline', requestId })}
          onRemoveFriend={(friendId) => sendWs({ type: 'friend:remove', friendId })}
          onSendDirectMessage={(recipientId, text, roomInviteCode) =>
            sendWs({
              type: 'friend:dm_send',
              id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              recipientId,
              text,
              roomInviteCode,
            })
          }
          onMarkThreadRead={(friendId) => sendWs({ type: 'friend:dm_read', friendId })}
          onJoinRoomCode={(code) => setRoomCode(code.trim().toUpperCase())}
          activeMatch={activeMatch}
          spectatingArena={spectatingArena}
          onToggleSpectatingArena={() => setSpectatingArena((v) => !v)}
          onOpenCompetitionLobby={() => setShowCompetitionModal(true)}
          onSwitchMatchTeam={(team) => sendWs({ type: 'comp:switch_team', team })}
          onToggleMatchReady={() => sendWs({ type: 'comp:ready' })}
          onStartMatch={() => sendWs({ type: 'comp:start' })}
          onSubmitMatchDesign={() => sendWs({ type: 'comp:submit' })}
          onAdvanceMatchPhase={() => sendWs({ type: 'comp:advance' })}
          onCastMatchVote={(team) => sendWs({ type: 'comp:vote', team })}
          onLeaveMatch={handleLeaveMatch}
          onSendMatchChat={(channel: CompetitionChatChannel, text: string) =>
            sendWs({
              type: 'comp:chat',
              id: `mc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              channel,
              text,
            })
          }
          voiceScope={voiceScope}
          voiceConnected={voiceConnected}
          voiceMuted={voiceMuted}
          voiceDeafened={voiceDeafened}
          voiceListenOnly={voiceListenOnly}
          voiceWarning={voiceWarning}
          roomVoicePeers={roomVoicePeers}
          onJoinVoice={handleJoinVoice}
          onLeaveVoice={() => stopVoiceSession(true)}
          onToggleVoiceMute={handleToggleVoiceMute}
          onToggleVoiceDeafen={handleToggleVoiceDeafen}
          mcpExternalConnected={mcpBridgeInfo.externalConnected}
          mcpAgentControlling={mcpAgentControlling}
          mcpAgentName={mcpBridgeInfo.externalAgentName || mcpAgentCursor?.agentName || null}
          mcpAgentPaused={mcpAgentPaused}
          mcpFeed={mcpFeed}
          onUndoMcpStep={handleUndoLastMcpStep}
          onTakeOverMcpControl={handleTakeOverMcpControl}
          onResumeMcpControl={handleResumeMcpControl}
          onClearMcpFeed={() => setMcpFeed([])}
          onOpenMcpBridgeModal={() => setShowMcpModal(true)}
        />
      </main>

      {/* Lazy-Loaded Modals */}
      {showProfileModal && (
        <Suspense fallback={null}>
          <ProfileModal
            profile={userProfile}
            onSave={handleSaveProfile}
            onSignOut={handleSignOut}
            onClose={() => setShowProfileModal(false)}
          />
        </Suspense>
      )}

      {showModelModal && (
        <Suspense fallback={null}>
          <ModelManagerModal
            providers={providers}
            roleAssignments={roleAssignments}
            onUpdateProvider={handleUpdateProvider}
            onAssignRole={(role, providerId) =>
              setRoleAssignments((prev) => ({ ...prev, [role]: providerId }))
            }
            onClose={() => setShowModelModal(false)}
          />
        </Suspense>
      )}

      {showMultiplayerModal && (
        <Suspense fallback={null}>
          <MultiplayerModal
            activeRoomCode={roomCode}
            onJoinRoom={(code) => setRoomCode(code)}
            onLeaveRoom={() => {
              if (voiceConnected && voiceScope === 'room') {
                stopVoiceSession(true);
              }
              sendWs({ type: 'room:leave' });
              setRoomVoicePeers([]);
              setRoomCode(null);
              setRoomName(null);
              setCollaborators([]);
            }}
            onClose={() => setShowMultiplayerModal(false)}
          />
        </Suspense>
      )}

      {showCompetitionModal && (
        <Suspense fallback={null}>
          <CompetitionModal
            matches={competitionList}
            activeMatchCode={activeMatch?.code || null}
            onRefresh={handleRefreshCompetitions}
            onCreateMatch={handleCreateMatch}
            onJoinMatch={handleJoinMatch}
            onLeaveMatch={handleLeaveMatch}
            onClose={() => setShowCompetitionModal(false)}
          />
        </Suspense>
      )}

      {showMcpModal && (
        <Suspense fallback={null}>
          <McpBridgeModal
            bridgeInfo={mcpBridgeInfo}
            agentControlling={mcpAgentControlling}
            agentPaused={mcpAgentPaused}
            simulatorRunning={mcpSimulatorRunning}
            recentFeed={mcpFeed}
            onRegenerateCredentials={() => sendWs({ type: 'mcp:regenerate' })}
            onRunAgentCommand={handleRunMcpSimulatorCommand}
            onTakeOverControl={handleTakeOverMcpControl}
            onResumeAgentControl={handleResumeMcpControl}
            onClose={() => setShowMcpModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
