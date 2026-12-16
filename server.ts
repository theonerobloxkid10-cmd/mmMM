import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import type {
  AICitation,
  CanvasLayer,
  Collaborator,
  Garment3DType,
  MoodboardItem,
  OAuthProviderId,
  PBRSettings,
  RoomChatMessage,
  ClothingTemplateType,
  CompetitionChatChannel,
  CompetitionFormat,
  CompetitionMatch,
  CompetitionTeamId,
  RoomFullState,
  RoomSummary,
  SharedAIPrompt,
  SocialUserSummary,
  StudioMode,
  VoicePeerState,
} from './src/types/studio.ts';
import { FriendsStore } from './server/friendsStore.ts';
import { CompetitionStore } from './server/competitionStore.ts';
import { McpBridgeManager } from './server/mcpBridge.ts';
import { MCP_STUDIO_TOOLS, generateBridgeScript } from './src/utils/mcpStudioEngine.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteOAuthSession,
  getOAuthSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveOAuthSession,
} from './server/oauthHelpers.ts';
import {
  OAUTH_PROVIDER_SPECS,
  buildAuthorizationUrl,
  buildUserProfileFromOAuth,
  exchangeAuthorizationCode,
  fetchVerifiedUserProfile,
  getAllProviderSetupInfo,
  getProviderCredentials,
} from './server/oauthProviders.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface ServerRoom extends RoomFullState {
  clients: Map<WebSocket, string>; // ws -> userId
}

const roomsByCode = new Map<string, ServerRoom>();

function createDefaultLayers(): CanvasLayer[] {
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

function createDefaultPBR(): PBRSettings {
  return {
    roughness: 0.72,
    metalness: 0.08,
    normalStrength: 0.65,
    fabricPreset: 'ripstop_nylon',
    baseColor: '#1E222B',
  };
}

function seedRooms() {
  const starterRooms: Array<{
    code: string;
    name: string;
    isPrivate: boolean;
    garment3D: Garment3DType;
  }> = [
    {
      code: 'DROP26',
      name: 'Streetwear Drop Lab',
      isPrivate: false,
      garment3D: 'hoodie',
    },
    {
      code: 'TECH99',
      name: 'Cyber Techwear Atelier',
      isPrivate: false,
      garment3D: 'jacket',
    },
  ];

  for (const seed of starterRooms) {
    roomsByCode.set(seed.code, {
      id: `room-${seed.code.toLowerCase()}`,
      name: seed.name,
      code: seed.code,
      isPrivate: seed.isPrivate,
      templateType: 'shirt',
      garment3D: seed.garment3D,
      pbr: createDefaultPBR(),
      layers: createDefaultLayers(),
      collaborators: [],
      chat: [
        {
          id: `msg-welcome-${seed.code}`,
          userId: 'system',
          displayName: 'AtelierBlox Room',
          verifiedCreator: false,
          color: '#E58E26',
          text: `Room ${seed.code} is live. Share invite code ${seed.code} to collaborate in real time.`,
          timestamp: Date.now(),
        },
      ],
      moodboard: [
        {
          id: `mb-1-${seed.code}`,
          title: 'Ripstop Carbon Weave',
          source: 'Atelier Library',
          imageUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
          addedBy: 'Studio Curated',
          tags: ['fabric', 'ripstop', 'dark'],
        },
        {
          id: `mb-2-${seed.code}`,
          title: 'Avionics Supply Crest',
          source: 'Atelier Library',
          imageUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
          addedBy: 'Studio Curated',
          tags: ['emblem', 'streetwear', 'decal'],
        },
      ],
      sharedPrompts: [
        {
          id: `sp-1-${seed.code}`,
          authorId: 'studio-seed',
          authorName: 'KairoTailor',
          authorVerified: true,
          prompt: 'Matte obsidian ripstop nylon with subtle tactical grid weave',
          modelName: 'Gemini 4 Hydrogen',
          imageUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
          textSummary: 'Seamless dark ripstop fabric tile ready for torso or hoodie base layers.',
          upvotes: 4,
          upvotedBy: [],
          createdAt: Date.now() - 120000,
        },
      ],
      clients: new Map(),
    });
  }
}

seedRooms();

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return roomsByCode.has(code) ? generateInviteCode() : code;
}

function toRoomSummary(room: ServerRoom): RoomSummary {
  return {
    id: room.id,
    name: room.name,
    code: room.code,
    isPrivate: room.isPrivate,
    memberCount: room.collaborators.length,
    templateType: room.templateType,
    garment3D: room.garment3D,
  };
}

function toPublicRoomState(room: ServerRoom): RoomFullState {
  const { clients: _clients, ...rest } = room;
  return rest;
}

function broadcastToRoom(room: ServerRoom, payload: unknown, excludeWs?: WebSocket) {
  const raw = JSON.stringify(payload);
  for (const [clientWs] of room.clients) {
    if (clientWs !== excludeWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(raw);
    }
  }
}

const friendsStore = new FriendsStore(true);
const socketsByUserId = new Map<string, Set<WebSocket>>();

function sendToUser(userId: string, payload: unknown) {
  const sockets = socketsByUserId.get(userId);
  if (!sockets || sockets.size === 0) return;
  const raw = JSON.stringify(payload);
  for (const clientWs of sockets) {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(raw);
    }
  }
}

function pushSocialSnapshot(userId: string) {
  sendToUser(userId, {
    type: 'social:state',
    social: friendsStore.getSocialSnapshot(userId),
  });
}

function notifyFriendsSnapshot(userId: string) {
  for (const friendId of friendsStore.getFriendIds(userId)) {
    pushSocialSnapshot(friendId);
  }
}

const competitionStore = new CompetitionStore(true);
const mcpBridge = new McpBridgeManager(12000);
const matchClientsByCode = new Map<string, Map<WebSocket, string>>();
const roomVoiceByCode = new Map<string, VoicePeerState[]>();

function broadcastMatchState(match: CompetitionMatch) {
  const clients = matchClientsByCode.get(match.code);
  if (!clients) return;
  for (const [clientWs, uid] of clients) {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(
        JSON.stringify({
          type: 'comp:state',
          match: competitionStore.toMatchSnapshotForUser(match, uid),
        })
      );
    }
  }
}

function broadcastToMatchClients(
  code: string,
  payload: unknown,
  filterUserFn?: (userId: string) => boolean
) {
  const clients = matchClientsByCode.get(code);
  if (!clients) return;
  const raw = JSON.stringify(payload);
  for (const [clientWs, uid] of clients) {
    if (clientWs.readyState === WebSocket.OPEN && (!filterUserFn || filterUserFn(uid))) {
      clientWs.send(raw);
    }
  }
}

function broadcastCompetitionSummaries() {
  const summaries = competitionStore.listSummaries();
  const raw = JSON.stringify({ type: 'comp:list_result', matches: summaries });
  for (const sockets of socketsByUserId.values()) {
    for (const clientWs of sockets) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }
}

async function startServer() {
  const app = express();
  // Trust reverse proxy (Nginx terminates TLS upstream and forwards X-Forwarded-Proto: https)
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));
  app.use(cookieParser());

  const BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const STATE_COOKIE_BASE = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth/callback',
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(getGeminiClient()) });
  });

  // ---------------------------------------------------------------------------
  // OAuth 2.0 + PKCE Authentication & Creator Verification Routes
  // ---------------------------------------------------------------------------
  app.get('/api/auth/providers', (_req, res) => {
    const redirectUri = getRedirectUri('/auth/callback');
    res.json({
      redirectUri,
      providers: getAllProviderSetupInfo(redirectUri),
    });
  });

  app.get('/api/auth/url', (req, res) => {
    const rawProvider = String(req.query['provider'] || '').trim().toLowerCase() as OAuthProviderId;
    const mode = req.query['mode'] === 'link' ? 'link' : 'login';

    if (!(rawProvider in OAUTH_PROVIDER_SPECS)) {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const spec = OAUTH_PROVIDER_SPECS[rawProvider];
    const { clientId, configured } = getProviderCredentials(rawProvider);
    if (!configured) {
      res.status(400).json({
        error: `${spec.label} OAuth is not configured yet. Add ${spec.clientIdEnv} and ${spec.clientSecretEnv} in Settings > Secrets or .env.`,
        missingVars: [spec.clientIdEnv, spec.clientSecretEnv],
        setupGuideProvider: rawProvider,
      });
      return;
    }

    const currentSessionId = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const { state, nonce, codeChallenge } = createOAuthState(
      rawProvider,
      mode,
      mode === 'link' ? currentSessionId : undefined
    );

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const redirectUri = getRedirectUri('/auth/callback');
    const url = buildAuthorizationUrl(rawProvider, {
      clientId,
      redirectUri,
      state,
      codeChallenge,
    });

    res.json({
      url,
      provider: rawProvider,
      pkce: spec.usesPkce,
      redirectUri,
    });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateEntry = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateEntry) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid or expired OAuth state.'));
      return;
    }

    try {
      const { clientId, clientSecret, configured } = getProviderCredentials(stateEntry.provider);
      if (!configured) {
        throw new Error(`${OAUTH_PROVIDER_SPECS[stateEntry.provider].label} credentials missing on server.`);
      }

      const redirectUri = getRedirectUri('/auth/callback');
      const { accessToken, refreshToken } = await exchangeAuthorizationCode(stateEntry.provider, {
        clientId,
        clientSecret,
        code,
        redirectUri,
        codeVerifier: stateEntry.codeVerifier,
      });

      const identity = await fetchVerifiedUserProfile(stateEntry.provider, accessToken);

      const existingSid =
        stateEntry.linkSessionId || (req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
      const existingSession = stateEntry.mode === 'link' ? getOAuthSession(existingSid) : null;

      if (existingSession && existingSid) {
        const updatedConnections = existingSession.profile.connections.map((conn) =>
          conn.provider === stateEntry.provider
            ? {
                provider: stateEntry.provider,
                connected: true,
                username: `@${identity.handle}`,
                creatorVerified: identity.creatorVerified,
              }
            : conn
        );
        saveOAuthSession(existingSid, {
          profile: {
            ...existingSession.profile,
            connections: updatedConnections,
          },
          tokens: {
            ...existingSession.tokens,
            [stateEntry.provider]: { accessToken, refreshToken, obtainedAt: Date.now() },
          },
        });
        res.cookie(SESSION_COOKIE_NAME, existingSid, {
          ...BASE_COOKIE_OPTIONS,
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });
      } else {
        const newSid = crypto.randomBytes(32).toString('hex');
        const profile = buildUserProfileFromOAuth(stateEntry.provider, identity);
        saveOAuthSession(newSid, {
          profile,
          tokens: {
            [stateEntry.provider]: { accessToken, refreshToken, obtainedAt: Date.now() },
          },
        });
        res.cookie(SESSION_COOKIE_NAME, newSid, {
          ...BASE_COOKIE_OPTIONS,
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });
      }

      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('OAuth callback error:', err);
      const message = err instanceof Error ? err.message : 'OAuth verification failed';
      // Never return 502/503/504 from /auth/callback
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, message));
    }
  });

  app.get('/api/auth/session', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getOAuthSession(sid);
    if (!session) {
      res.json({ authenticated: false, profile: null });
      return;
    }
    res.json({ authenticated: true, profile: session.profile });
  });

  app.patch('/api/auth/profile', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getOAuthSession(sid);
    if (!session || !sid) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const displayName =
      typeof body['displayName'] === 'string' && body['displayName'].trim()
        ? body['displayName'].trim().slice(0, 32)
        : session.profile.displayName;
    const handle =
      typeof body['handle'] === 'string' && body['handle'].trim()
        ? body['handle'].trim().replace(/^@/, '').slice(0, 24)
        : session.profile.handle;
    const bio =
      typeof body['bio'] === 'string' ? body['bio'].slice(0, 220) : session.profile.bio;
    const avatarUrl =
      typeof body['avatarUrl'] === 'string' && body['avatarUrl']
        ? body['avatarUrl']
        : session.profile.avatarUrl;
    const bannerUrl =
      typeof body['bannerUrl'] === 'string' && body['bannerUrl']
        ? body['bannerUrl']
        : session.profile.bannerUrl;

    // Allow unlinking secondary social accounts, while preserving server-verified creator status
    let connections = session.profile.connections;
    if (Array.isArray(body['unlinkProviders'])) {
      const toUnlink = new Set(body['unlinkProviders'].map((v) => String(v)));
      connections = connections.map((c) =>
        toUnlink.has(c.provider) && c.provider !== session.profile.primaryProvider
          ? { provider: c.provider, connected: false, creatorVerified: false }
          : c
      );
    }

    const updatedProfile = {
      ...session.profile,
      displayName,
      handle,
      bio,
      avatarUrl,
      bannerUrl,
      connections,
    };

    saveOAuthSession(sid, {
      profile: updatedProfile,
      tokens: session.tokens,
    });
    const verifiedCreator = updatedProfile.connections.some((c) => c.connected && c.creatorVerified);
    friendsStore.registerOrUpdateUser({
      id: updatedProfile.id,
      displayName: updatedProfile.displayName,
      handle: updatedProfile.handle,
      avatarUrl: updatedProfile.avatarUrl,
      bannerUrl: updatedProfile.bannerUrl,
      verifiedCreator,
    });
    pushSocialSnapshot(updatedProfile.id);
    notifyFriendsSnapshot(updatedProfile.id);
    res.json({ profile: updatedProfile });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteOAuthSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(roomsByCode.values())
      .filter((r) => !r.isPrivate)
      .map(toRoomSummary);
    res.json({ rooms: list });
  });

  app.post('/api/rooms', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const isPrivate = Boolean(req.body?.isPrivate);
    if (!name) {
      res.status(400).json({ error: 'Room name is required.' });
      return;
    }

    const code = generateInviteCode();
    const room: ServerRoom = {
      id: `room-${code.toLowerCase()}`,
      name: name.slice(0, 48),
      code,
      isPrivate,
      templateType: 'shirt',
      garment3D: 'hoodie',
      pbr: createDefaultPBR(),
      layers: createDefaultLayers(),
      collaborators: [],
      chat: [
        {
          id: `msg-created-${Date.now()}`,
          userId: 'system',
          displayName: 'AtelierBlox Room',
          verifiedCreator: false,
          color: '#E58E26',
          text: `Created ${isPrivate ? 'private' : 'public'} room "${name.slice(0, 48)}" (${code}).`,
          timestamp: Date.now(),
        },
      ],
      moodboard: [
        {
          id: `mb-init-${code}`,
          title: 'Ripstop Carbon Weave',
          source: 'Atelier Library',
          imageUrl: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
          addedBy: 'Studio Curated',
          tags: ['fabric', 'starter'],
        },
      ],
      sharedPrompts: [],
      clients: new Map(),
    };

    roomsByCode.set(code, room);
    res.status(201).json({ room: toRoomSummary(room) });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = roomsByCode.get(code);
    if (!room) {
      res.status(404).json({ error: `Room "${code}" not found.` });
      return;
    }
    res.json({ room: toRoomSummary(room) });
  });

  app.get('/api/competitions', (_req, res) => {
    res.json({ matches: competitionStore.listSummaries() });
  });

  // Two-Way MCP (Model Context Protocol) JSON-RPC 2.0 Studio Bridge
  app.get('/api/mcp/tools', (_req, res) => {
    res.json({ tools: MCP_STUDIO_TOOLS });
  });

  app.post('/api/mcp/rpc', async (req, res) => {
    try {
      const authHeader = String(req.headers.authorization || '');
      const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
      const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const pairingCode = String(
        req.headers['x-mcp-pairing-code'] || bodyObj.pairingCode || req.query.code || ''
      ).trim();
      const sessionToken = String(
        bearerToken ||
          req.headers['x-mcp-session-token'] ||
          req.headers['x-mcp-token'] ||
          bodyObj.sessionToken ||
          req.query.token ||
          ''
      ).trim();
      const agentName = String(
        req.headers['x-mcp-client'] || bodyObj.agentName || 'External MCP Agent'
      ).trim();

      const rpcRes = await mcpBridge.handleJsonRpc(req.body, {
        pairingCode,
        sessionToken,
        agentName,
      });
      res.status(rpcRes.status).json(rpcRes.body);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'MCP JSON-RPC failure.';
      res.status(500).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message },
      });
    }
  });

  app.get('/api/mcp/bridge.js', (req, res) => {
    const code = String(req.query.code || '000000').replace(/[^0-9]/g, '').slice(0, 6) || '000000';
    const token = String(req.query.token || '').slice(0, 128);
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
    const script = generateBridgeScript({
      appOrigin: `${proto}://${host}`,
      pairingCode: code,
      sessionToken: token,
    });
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bridge.js"');
    res.send(script);
  });

  // Multi-AI Chat, Prompt Enhancer & Trend Researcher
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const {
        prompt,
        workflowRole = 'copilot',
        provider = 'gemini',
        modelId,
        endpoint,
        apiKey,
        contextSummary,
      } = req.body ?? {};

      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const roleInstructions: Record<string, string> = {
        copilot:
          'You are the AtelierBlox Design Co-Pilot for Roblox 2D classic clothing (585x559 UV templates) and 3D layered UGC garments. Give concise, actionable apparel construction, palette, UV placement, and PBR texture advice.',
        researcher:
          'You are a Roblox UGC and streetwear Trend Researcher. Surface current fashion silhouettes, fabric finishes, colorways, and Roblox marketplace avatar styling trends with clear visual cues.',
        enhancer:
          'You are a Texture Prompt Enhancer. Rewrite the user prompt into a crisp, seamless orthographic textile/decal prompt optimized for 2D/3D clothing texture generation. Output the enhanced prompt cleanly.',
      };

      const systemInstruction = `${roleInstructions[workflowRole] || roleInstructions.copilot}${
        contextSummary ? ` Active workspace context: ${String(contextSummary)}` : ''
      }`;

      if (provider === 'gemini') {
        const ai = getGeminiClient();
        if (!ai) {
          res.status(400).json({
            error:
              'Gemini API key is not configured in environment secrets. Add GEMINI_API_KEY in Settings > Secrets or configure another AI provider in AI Models.',
          });
          return;
        }

        const useSearch = workflowRole === 'researcher';
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: cleanPrompt,
          system_instruction: systemInstruction,
          tools: useSearch ? [{ type: 'google_search' }] : undefined,
          store: false,
        });

        const citations: AICitation[] = [];
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url) {
                    citations.push({ url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }

        res.json({
          text: interaction.output_text?.trim() || 'No response generated.',
          modelLabel: 'Google Gemini (gemini-4-hydrogen)',
          citations,
        });
        return;
      }

      // External BYO AI provider proxy
      const trimmedKey = String(apiKey || '').trim();
      if (!trimmedKey) {
        res.status(400).json({
          error: `No API key configured for ${provider}. Open AI Models & Integrations to add your key, or switch to built-in Google Gemini.`,
        });
        return;
      }

      if (provider === 'anthropic') {
        const targetUrl = endpoint?.trim() || 'https://api.anthropic.com/v1/messages';
        const upstream = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': trimmedKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: modelId || 'claude-3-7-sonnet-latest',
            max_tokens: 800,
            system: systemInstruction,
            messages: [{ role: 'user', content: cleanPrompt }],
          }),
        });
        const data = (await upstream.json()) as {
          content?: Array<{ text?: string }>;
          error?: { message?: string };
        };
        if (!upstream.ok) {
          res.status(upstream.status).json({
            error: data?.error?.message || `Anthropic request failed (${upstream.status})`,
          });
          return;
        }
        res.json({
          text: data.content?.[0]?.text || 'Empty response.',
          modelLabel: `Anthropic (${modelId || 'Claude'})`,
          citations: [],
        });
        return;
      }

      // OpenAI, Moonshot Kimi, Perplexity, Custom OpenAI-Compatible
      const defaultEndpoints: Record<string, string> = {
        openai: 'https://api.openai.com/v1/chat/completions',
        kimi: 'https://api.moonshot.cn/v1/chat/completions',
        perplexity: 'https://api.perplexity.ai/chat/completions',
      };
      const targetUrl = String(endpoint || defaultEndpoints[provider] || '').trim();
      if (!targetUrl) {
        res.status(400).json({ error: 'Endpoint URL is required for custom provider.' });
        return;
      }

      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${trimmedKey}`,
        },
        body: JSON.stringify({
          model: modelId || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: cleanPrompt },
          ],
        }),
      });
      const data = (await upstream.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        citations?: string[];
        error?: { message?: string };
      };
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: data?.error?.message || `${provider} request failed (${upstream.status})`,
        });
        return;
      }
      const citations: AICitation[] = Array.isArray(data.citations)
        ? data.citations.map((u) => ({ url: u }))
        : [];
      res.json({
        text: data.choices?.[0]?.message?.content || 'Empty response.',
        modelLabel: `${provider} (${modelId || 'default'})`,
        citations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI request failed.';
      res.status(500).json({ error: message });
    }
  });

  // AI Texture / Decal Generator via Gemini
  app.post('/api/ai/generate-texture', async (req, res) => {
    try {
      const prompt = String(req.body?.prompt || '').trim();
      const kind = String(req.body?.kind || 'fabric');
      if (!prompt) {
        res.status(400).json({ error: 'Texture prompt is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(400).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
        return;
      }

      const fullPrompt =
        kind === 'decal'
          ? `Flat graphic streetwear decal print on solid dark background, crisp clean edges, centered emblem artwork: ${prompt}`
          : `Flat orthographic top-down seamless tileable apparel fabric texture, even studio lighting, no shadows, no borders: ${prompt}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: fullPrompt,
        response_format: {
          type: 'image',
          aspect_ratio: '1:1',
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error: 'Image generation returned no image bytes. Ensure your Gemini key supports image generation.',
        });
        return;
      }

      const mimeType = img.mime_type || 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${img.data}`,
        modelLabel: 'Gemini Image (gemini-3.1-flash-lite-image)',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Texture generation failed.';
      res.status(500).json({ error: message });
    }
  });

  // Web Reference Search via Gemini Search Grounding
  app.post('/api/search/references', async (req, res) => {
    try {
      const query = String(req.body?.query || '').trim();
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(400).json({
          error: 'GEMINI_API_KEY is not configured for live web reference search.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Find 4 real streetwear / fashion / Roblox UGC design references and color palette ideas for: "${query}". Briefly summarize each reference style and textile detail in bullet points.`,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const citations: AICitation[] = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  citations.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }

      res.json({
        summary: interaction.output_text?.trim() || '',
        citations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Reference search failed.';
      res.status(500).json({ error: message });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const matchTimerInterval = setInterval(() => {
    const changedMatches = competitionStore.tickTimers(Date.now());
    for (const m of changedMatches) {
      broadcastMatchState(m);
    }
    if (changedMatches.length > 0) {
      broadcastCompetitionSummaries();
    }
  }, 1000);

  wss.on('connection', (ws) => {
    let activeRoom: ServerRoom | null = null;
    let activeUserId: string | null = null;
    let socialUserId: string | null = null;
    let activeMatchCode: string | null = null;
    let activeVoiceScope: { scope: 'room' | 'match'; code: string } | null = null;

    const detachVoicePeer = (scope?: 'room' | 'match', code?: string) => {
      const targetScope = scope || activeVoiceScope?.scope;
      const targetCode = code || activeVoiceScope?.code;
      const uid = socialUserId || activeUserId;
      if (!targetScope || !targetCode || !uid) return;

      if (targetScope === 'room') {
        const current = roomVoiceByCode.get(targetCode) || [];
        const next = current.filter((p) => p.userId !== uid);
        roomVoiceByCode.set(targetCode, next);
        const room = roomsByCode.get(targetCode);
        if (room) {
          broadcastToRoom(room, {
            type: 'voice:peers',
            scope: 'room',
            code: targetCode,
            peers: next,
          });
        }
      } else {
        const updatedMatch = competitionStore.leaveVoice(targetCode, uid);
        if (updatedMatch) {
          broadcastToMatchClients(targetCode, {
            type: 'voice:peers',
            scope: 'match',
            code: targetCode,
            peers: updatedMatch.voicePeers,
          });
          broadcastMatchState(updatedMatch);
        }
      }
      if (!scope || (activeVoiceScope?.scope === targetScope && activeVoiceScope?.code === targetCode)) {
        activeVoiceScope = null;
      }
    };

    const leaveCurrentMatch = () => {
      if (!activeMatchCode) return;
      const uid = socialUserId || activeUserId;
      const clients = matchClientsByCode.get(activeMatchCode);
      if (clients) {
        clients.delete(ws);
        if (clients.size === 0) {
          matchClientsByCode.delete(activeMatchCode);
        }
      }
      if (activeVoiceScope?.scope === 'match' && activeVoiceScope.code === activeMatchCode) {
        detachVoicePeer('match', activeMatchCode);
      }
      if (uid) {
        const updated = competitionStore.leaveMatch(activeMatchCode, uid);
        if (updated) {
          broadcastMatchState(updated);
          broadcastCompetitionSummaries();
        }
      }
      activeMatchCode = null;
    };

    const detachSocialSocket = () => {
      if (!socialUserId) return;
      const set = socketsByUserId.get(socialUserId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          socketsByUserId.delete(socialUserId);
          friendsStore.setUserOnline(socialUserId, false);
          notifyFriendsSnapshot(socialUserId);
        }
      }
      socialUserId = null;
    };

    const leaveCurrentRoom = () => {
      if (!activeRoom || !activeUserId) return;
      const leavingUserId = activeUserId;
      const roomCode = activeRoom.code;
      if (activeVoiceScope?.scope === 'room' && activeVoiceScope.code === roomCode) {
        detachVoicePeer('room', roomCode);
      }
      activeRoom.clients.delete(ws);
      activeRoom.collaborators = activeRoom.collaborators.filter((c) => c.id !== leavingUserId);
      // Release any layers locked by the departing user
      let releasedAny = false;
      activeRoom.layers = activeRoom.layers.map((layer) => {
        if (layer.lockedByUserId === leavingUserId) {
          releasedAny = true;
          return { ...layer, lockedByUserId: null, lockedByName: null };
        }
        return layer;
      });

      broadcastToRoom(activeRoom, {
        type: 'user:left',
        userId: leavingUserId,
        collaborators: activeRoom.collaborators,
        layers: releasedAny ? activeRoom.layers : undefined,
      });

      friendsStore.setUserModeAndRoom(leavingUserId, { roomCode: null });
      notifyFriendsSnapshot(leavingUserId);

      activeRoom = null;
      activeUserId = null;
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'social:identify') {
        const user = msg.user as Partial<SocialUserSummary> | undefined;
        if (!user?.id) return;

        if (socialUserId && socialUserId !== user.id) {
          detachSocialSocket();
        }
        socialUserId = user.id;
        let socketSet = socketsByUserId.get(user.id);
        if (!socketSet) {
          socketSet = new Set<WebSocket>();
          socketsByUserId.set(user.id, socketSet);
        }
        socketSet.add(ws);

        friendsStore.registerOrUpdateUser({
          id: user.id,
          displayName: user.displayName || 'Creator',
          handle: user.handle || user.id,
          avatarUrl: user.avatarUrl || '',
          bannerUrl: user.bannerUrl,
          verifiedCreator: Boolean(user.verifiedCreator),
          creatorPlatform: user.creatorPlatform,
          online: true,
          activeMode: user.activeMode === '3d' ? '3d' : '2d',
          roomCode: activeRoom ? activeRoom.code : user.roomCode ?? null,
        });

        pushSocialSnapshot(user.id);
        notifyFriendsSnapshot(user.id);
        return;
      }

      // -----------------------------------------------------------------------
      // Two-Way MCP (Model Context Protocol) Studio Bridge Relay
      // -----------------------------------------------------------------------
      if (type === 'mcp:register_studio') {
        const desiredCode = typeof msg.pairingCode === 'string' ? msg.pairingCode : undefined;
        const desiredToken = typeof msg.sessionToken === 'string' ? msg.sessionToken : undefined;
        const session = mcpBridge.registerStudio(ws, desiredCode, desiredToken);
        ws.send(
          JSON.stringify({
            type: 'mcp:registered',
            pairingCode: session.pairingCode,
            sessionToken: session.sessionToken,
            externalConnected: session.externalConnected,
            externalAgentName: session.externalAgentName,
            pausedByUser: session.pausedByUser,
          })
        );
        return;
      }

      if (type === 'mcp:regenerate') {
        const session = mcpBridge.regenerateCredentials(ws);
        if (session) {
          ws.send(
            JSON.stringify({
              type: 'mcp:registered',
              pairingCode: session.pairingCode,
              sessionToken: session.sessionToken,
              externalConnected: session.externalConnected,
              externalAgentName: session.externalAgentName,
              pausedByUser: session.pausedByUser,
            })
          );
        }
        return;
      }

      if (type === 'mcp:pause') {
        const paused = Boolean(msg.paused);
        const session = mcpBridge.setUserPaused(ws, paused);
        if (session) {
          ws.send(
            JSON.stringify({
              type: 'mcp:status',
              connected: session.externalConnected,
              agentName: session.externalAgentName,
              pausedByUser: session.pausedByUser,
            })
          );
        }
        return;
      }

      if (type === 'mcp:tool_result') {
        const callId = String(msg.callId || '');
        if (!callId) return;
        mcpBridge.resolveToolResult(ws, callId, {
          ok: Boolean(msg.ok),
          summary: String(msg.summary || ''),
          bodyPart: typeof msg.bodyPart === 'string' ? msg.bodyPart : undefined,
          details:
            msg.details && typeof msg.details === 'object'
              ? (msg.details as Record<string, unknown>)
              : undefined,
          error: typeof msg.error === 'string' ? msg.error : undefined,
        });
        return;
      }

      // -----------------------------------------------------------------------
      // Competitions & Live Spectator Events (1v1–6v6 & Custom)
      // -----------------------------------------------------------------------
      if (type === 'comp:list') {
        ws.send(JSON.stringify({ type: 'comp:list_result', matches: competitionStore.listSummaries() }));
        return;
      }

      if (type === 'comp:create') {
        const uid = socialUserId || activeUserId;
        if (!uid) return;
        const host = msg.user as Partial<SocialUserSummary> | undefined;
        const format = (String(msg.format || '1v1') as CompetitionFormat);
        const match = competitionStore.createMatch({
          title: String(msg.title || ''),
          theme: String(msg.theme || ''),
          format,
          customTeamSize: typeof msg.customTeamSize === 'number' ? msg.customTeamSize : undefined,
          durationSec: typeof msg.durationSec === 'number' ? msg.durationSec : 180,
          allowSpectators: msg.allowSpectators !== false,
          requestedTeam: msg.requestedTeam as CompetitionTeamId | undefined,
          hostUser: {
            userId: uid,
            displayName: host?.displayName || 'Creator',
            handle: host?.handle || uid,
            avatarUrl: host?.avatarUrl || '',
            verifiedCreator: Boolean(host?.verifiedCreator),
            creatorPlatform: host?.creatorPlatform,
            activeMode: host?.activeMode || '2d',
            templateType: (msg.templateType as ClothingTemplateType) || 'shirt',
            garment3D: (msg.garment3D as Garment3DType) || 'hoodie',
          },
        });
        if (activeMatchCode && activeMatchCode !== match.code) {
          leaveCurrentMatch();
        }
        activeMatchCode = match.code;
        let clients = matchClientsByCode.get(match.code);
        if (!clients) {
          clients = new Map<WebSocket, string>();
          matchClientsByCode.set(match.code, clients);
        }
        clients.set(ws, uid);
        broadcastMatchState(match);
        broadcastCompetitionSummaries();
        return;
      }

      if (type === 'comp:join') {
        const uid = socialUserId || activeUserId;
        if (!uid) return;
        const code = String(msg.code || '').trim().toUpperCase();
        const user = msg.user as Partial<SocialUserSummary> | undefined;
        const requestedTeam = msg.requestedTeam as CompetitionTeamId | undefined;
        const result = competitionStore.joinMatch({
          code,
          requestedTeam,
          user: {
            userId: uid,
            displayName: user?.displayName || 'Creator',
            handle: user?.handle || uid,
            avatarUrl: user?.avatarUrl || '',
            verifiedCreator: Boolean(user?.verifiedCreator),
            creatorPlatform: user?.creatorPlatform,
            activeMode: user?.activeMode || '2d',
            templateType: (msg.templateType as ClothingTemplateType) || 'shirt',
            garment3D: (msg.garment3D as Garment3DType) || 'hoodie',
          },
        });
        if (!result.ok || !result.match) {
          ws.send(JSON.stringify({ type: 'comp:error', error: result.error || 'Could not join match.' }));
          return;
        }
        if (activeMatchCode && activeMatchCode !== result.match.code) {
          leaveCurrentMatch();
        }
        activeMatchCode = result.match.code;
        let clients = matchClientsByCode.get(result.match.code);
        if (!clients) {
          clients = new Map<WebSocket, string>();
          matchClientsByCode.set(result.match.code, clients);
        }
        clients.set(ws, uid);
        broadcastMatchState(result.match);
        broadcastCompetitionSummaries();
        return;
      }

      if (type === 'comp:leave') {
        leaveCurrentMatch();
        ws.send(JSON.stringify({ type: 'comp:left' }));
        return;
      }

      if (type === 'comp:switch_team') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const res = competitionStore.switchTeam(
          activeMatchCode,
          uid,
          msg.team as CompetitionTeamId
        );
        if (!res.ok || !res.match) {
          ws.send(JSON.stringify({ type: 'comp:error', error: res.error || 'Cannot switch team.' }));
        } else {
          broadcastMatchState(res.match);
          broadcastCompetitionSummaries();
        }
        return;
      }

      if (type === 'comp:ready') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const updated = competitionStore.toggleReady(activeMatchCode, uid);
        if (updated) broadcastMatchState(updated);
        return;
      }

      if (type === 'comp:start') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const res = competitionStore.startMatch(activeMatchCode, uid);
        if (!res.ok || !res.match) {
          ws.send(JSON.stringify({ type: 'comp:error', error: res.error || 'Cannot start match.' }));
        } else {
          broadcastMatchState(res.match);
          broadcastCompetitionSummaries();
        }
        return;
      }

      if (type === 'comp:reset') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const res = competitionStore.resetToLobby(activeMatchCode, uid);
        if (res.ok && res.match) {
          broadcastMatchState(res.match);
          broadcastCompetitionSummaries();
        }
        return;
      }

      if (type === 'comp:advance') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const updated = competitionStore.hostAdvancePhase(activeMatchCode, uid);
        if (updated) {
          broadcastMatchState(updated);
          broadcastCompetitionSummaries();
        }
        return;
      }

      if (type === 'comp:progress') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const updated = competitionStore.updateDesignProgress(activeMatchCode, uid, {
          previewDataUrl: typeof msg.previewDataUrl === 'string' ? msg.previewDataUrl : undefined,
          templateType: msg.templateType as ClothingTemplateType | undefined,
          garment3D: msg.garment3D as Garment3DType | undefined,
          activeMode: msg.activeMode as StudioMode | undefined,
          bumpStroke: Boolean(msg.bumpStroke),
        });
        if (updated) {
          const p = updated.participants.find((item) => item.userId === uid);
          if (p) {
            broadcastToMatchClients(activeMatchCode, {
              type: 'comp:participant_progress',
              participant: p,
            });
          }
        }
        return;
      }

      if (type === 'comp:submit') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const updated = competitionStore.submitDesign(activeMatchCode, uid);
        if (updated) {
          broadcastMatchState(updated);
          broadcastCompetitionSummaries();
        }
        return;
      }

      if (type === 'comp:vote') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const teamChoice = msg.team === 'bravo' ? 'bravo' : 'alpha';
        const res = competitionStore.castVote(activeMatchCode, uid, teamChoice);
        if (!res.ok || !res.match) {
          ws.send(JSON.stringify({ type: 'comp:error', error: res.error || 'Could not record vote.' }));
        } else {
          broadcastMatchState(res.match);
        }
        return;
      }

      if (type === 'comp:chat') {
        const uid = socialUserId || activeUserId;
        if (!uid || !activeMatchCode) return;
        const channel: CompetitionChatChannel = msg.channel === 'team' ? 'team' : 'all';
        const id =
          typeof msg.id === 'string' && msg.id.trim()
            ? msg.id.trim()
            : `mc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const res = competitionStore.addChatMessage({
          code: activeMatchCode,
          id,
          senderId: uid,
          channel,
          text: String(msg.text || ''),
        });
        if (res.ok && !res.duplicate && res.message && res.match) {
          const senderTeam = res.message.team;
          const matchRef = res.match;
          broadcastToMatchClients(
            activeMatchCode,
            { type: 'comp:chat_message', message: res.message },
            channel === 'all'
              ? undefined
              : (targetUid) =>
                  matchRef.participants.find((p) => p.userId === targetUid)?.team === senderTeam
          );
        }
        return;
      }

      // -----------------------------------------------------------------------
      // WebRTC Voice Chat Signaling & Presence (Rooms & Competitions)
      // -----------------------------------------------------------------------
      if (type === 'voice:join') {
        const uid = socialUserId || activeUserId;
        if (!uid) return;
        const scope = msg.scope === 'match' ? 'match' : 'room';
        const code = String(msg.code || '').trim().toUpperCase();
        if (!code) return;

        if (
          activeVoiceScope &&
          (activeVoiceScope.scope !== scope || activeVoiceScope.code !== code)
        ) {
          detachVoicePeer(activeVoiceScope.scope, activeVoiceScope.code);
        }

        const peerInfo = msg.peer as Partial<VoicePeerState> | undefined;
        const entry: VoicePeerState = {
          userId: uid,
          displayName: peerInfo?.displayName || 'Creator',
          handle: peerInfo?.handle || uid,
          avatarUrl: peerInfo?.avatarUrl || '',
          team: peerInfo?.team,
          muted: Boolean(peerInfo?.muted),
          speaking: false,
          listenOnly: Boolean(peerInfo?.listenOnly),
          joinedAt: Date.now(),
        };

        activeVoiceScope = { scope, code };

        if (scope === 'room') {
          const room = roomsByCode.get(code);
          if (!room) return;
          const existing = (roomVoiceByCode.get(code) || []).filter((p) => p.userId !== uid);
          const next = [...existing, entry];
          roomVoiceByCode.set(code, next);
          broadcastToRoom(room, {
            type: 'voice:peers',
            scope: 'room',
            code,
            peers: next,
            newPeerId: uid,
          });
        } else {
          const res = competitionStore.joinVoice(code, entry);
          if (res.ok && res.match) {
            broadcastToMatchClients(code, {
              type: 'voice:peers',
              scope: 'match',
              code,
              peers: res.match.voicePeers,
              newPeerId: uid,
            });
            broadcastMatchState(res.match);
          }
        }
        return;
      }

      if (type === 'voice:leave') {
        const scope = msg.scope === 'match' ? 'match' : msg.scope === 'room' ? 'room' : undefined;
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : undefined;
        detachVoicePeer(scope, code);
        return;
      }

      if (type === 'voice:state') {
        const uid = socialUserId || activeUserId;
        if (!uid) return;
        const scope = msg.scope === 'match' ? 'match' : 'room';
        const code = String(msg.code || '').trim().toUpperCase();
        if (!code) return;

        if (scope === 'room') {
          const room = roomsByCode.get(code);
          if (!room) return;
          const current = roomVoiceByCode.get(code) || [];
          const next = current.map((p) =>
            p.userId === uid
              ? {
                  ...p,
                  muted: typeof msg.muted === 'boolean' ? msg.muted : p.muted,
                  speaking: typeof msg.speaking === 'boolean' ? msg.speaking : p.speaking,
                  listenOnly: typeof msg.listenOnly === 'boolean' ? msg.listenOnly : p.listenOnly,
                }
              : p
          );
          roomVoiceByCode.set(code, next);
          broadcastToRoom(room, { type: 'voice:peers', scope: 'room', code, peers: next });
        } else {
          const updated = competitionStore.updateVoiceState(code, uid, {
            muted: typeof msg.muted === 'boolean' ? msg.muted : undefined,
            speaking: typeof msg.speaking === 'boolean' ? msg.speaking : undefined,
            listenOnly: typeof msg.listenOnly === 'boolean' ? msg.listenOnly : undefined,
          });
          if (updated) {
            broadcastToMatchClients(code, {
              type: 'voice:peers',
              scope: 'match',
              code,
              peers: updated.voicePeers,
            });
          }
        }
        return;
      }

      if (type === 'voice:signal') {
        const uid = socialUserId || activeUserId;
        if (!uid) return;
        const toUserId = String(msg.toUserId || '');
        if (!toUserId || toUserId === uid) return;
        sendToUser(toUserId, {
          type: 'voice:signal',
          scope: msg.scope === 'match' ? 'match' : 'room',
          code: String(msg.code || '').trim().toUpperCase(),
          fromUserId: uid,
          signalType: msg.signalType,
          payload: msg.payload,
        });
        return;
      }

      if (type === 'social:search') {
        if (!socialUserId) return;
        const query = String(msg.query || '');
        const results = friendsStore.searchUsers(query, socialUserId);
        ws.send(JSON.stringify({ type: 'social:search_results', query, results }));
        return;
      }

      if (type === 'friend:request') {
        if (!socialUserId) return;
        const target = String(msg.target || '');
        const result = friendsStore.sendFriendRequest(socialUserId, target);
        ws.send(
          JSON.stringify({
            type: 'friend:feedback',
            ok: result.ok,
            status: result.status,
            message: result.message,
          })
        );
        for (const uid of result.affectedUserIds) {
          pushSocialSnapshot(uid);
        }
        return;
      }

      if (type === 'friend:accept' || type === 'friend:decline') {
        if (!socialUserId) return;
        const requestId = String(msg.requestId || '');
        const result = friendsStore.respondToFriendRequest(
          socialUserId,
          requestId,
          type === 'friend:accept'
        );
        if (result.ok) {
          for (const uid of result.affectedUserIds) {
            pushSocialSnapshot(uid);
          }
        }
        return;
      }

      if (type === 'friend:remove') {
        if (!socialUserId) return;
        const friendId = String(msg.friendId || '');
        if (friendsStore.removeFriend(socialUserId, friendId)) {
          pushSocialSnapshot(socialUserId);
          pushSocialSnapshot(friendId);
        }
        return;
      }

      if (type === 'friend:dm_send') {
        if (!socialUserId) return;
        const recipientId = String(msg.recipientId || '');
        const text = String(msg.text || '');
        const id =
          typeof msg.id === 'string' && msg.id.trim()
            ? msg.id.trim()
            : `dm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const roomInviteCode =
          typeof msg.roomInviteCode === 'string' ? msg.roomInviteCode : undefined;

        const result = friendsStore.sendDirectMessage({
          id,
          senderId: socialUserId,
          recipientId,
          text,
          roomInviteCode,
        });

        if (!result.ok || !result.message) {
          ws.send(
            JSON.stringify({
              type: 'friend:feedback',
              ok: false,
              status: 'invalid',
              message: result.error || 'Could not send direct message.',
            })
          );
          return;
        }

        if (!result.duplicate) {
          sendToUser(socialUserId, { type: 'friend:dm_message', message: result.message });
          sendToUser(recipientId, { type: 'friend:dm_message', message: result.message });
          sendToUser(recipientId, {
            type: 'social:unread',
            unreadByFriendId: friendsStore.getSocialSnapshot(recipientId).unreadByFriendId,
          });
        }
        return;
      }

      if (type === 'friend:dm_read') {
        if (!socialUserId) return;
        const friendId = String(msg.friendId || '');
        if (friendsStore.markThreadRead(socialUserId, friendId)) {
          sendToUser(socialUserId, {
            type: 'social:unread',
            unreadByFriendId: friendsStore.getSocialSnapshot(socialUserId).unreadByFriendId,
          });
        }
        return;
      }

      if (type === 'mode:change') {
        const mode = msg.mode === '3d' ? '3d' : '2d';
        const targetUid = activeUserId || socialUserId;
        if (targetUid) {
          friendsStore.setUserModeAndRoom(targetUid, { activeMode: mode });
          notifyFriendsSnapshot(targetUid);
        }
        if (activeRoom && activeUserId) {
          activeRoom.collaborators = activeRoom.collaborators.map((c) =>
            c.id === activeUserId ? { ...c, activeMode: mode } : c
          );
          broadcastToRoom(activeRoom, {
            type: 'collaborators:update',
            collaborators: activeRoom.collaborators,
          });
        }
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const user = msg.user as Collaborator | undefined;
        const room = roomsByCode.get(code);
        if (!room || !user?.id) {
          ws.send(JSON.stringify({ type: 'room:error', error: `Room "${code}" does not exist.` }));
          return;
        }

        if (activeRoom && activeRoom !== room) {
          leaveCurrentRoom();
        }

        activeRoom = room;
        activeUserId = user.id;
        room.clients.set(ws, user.id);

        if (!socialUserId) {
          socialUserId = user.id;
          let socketSet = socketsByUserId.get(user.id);
          if (!socketSet) {
            socketSet = new Set<WebSocket>();
            socketsByUserId.set(user.id, socketSet);
          }
          socketSet.add(ws);
        }

        friendsStore.registerOrUpdateUser({
          id: user.id,
          displayName: user.displayName,
          handle: user.handle,
          avatarUrl: user.avatarUrl,
          bannerUrl: user.bannerUrl,
          verifiedCreator: user.verifiedCreator,
          creatorPlatform: user.creatorPlatform,
          online: true,
          activeMode: user.activeMode,
          roomCode: room.code,
        });
        notifyFriendsSnapshot(user.id);

        const existingIdx = room.collaborators.findIndex((c) => c.id === user.id);
        if (existingIdx >= 0) {
          room.collaborators[existingIdx] = user;
        } else {
          room.collaborators.push(user);
        }

        ws.send(
          JSON.stringify({
            type: 'room:init',
            room: toPublicRoomState(room),
            voicePeers: roomVoiceByCode.get(room.code) || [],
          })
        );

        broadcastToRoom(
          room,
          {
            type: 'user:joined',
            user,
            collaborators: room.collaborators,
          },
          ws
        );
        return;
      }

      if (!activeRoom || !activeUserId) return;

      switch (type) {
        case 'room:leave': {
          leaveCurrentRoom();
          break;
        }
        case 'cursor:move': {
          broadcastToRoom(
            activeRoom,
            {
              type: 'cursor:moved',
              cursor: msg.cursor,
            },
            ws
          );
          break;
        }
        case 'layer:lock': {
          const layerId = String(msg.layerId || '');
          const userName = String(msg.userName || 'Collaborator');
          activeRoom.layers = activeRoom.layers.map((l) =>
            l.id === layerId && (!l.lockedByUserId || l.lockedByUserId === activeUserId)
              ? { ...l, lockedByUserId: activeUserId, lockedByName: userName }
              : l
          );
          broadcastToRoom(activeRoom, {
            type: 'layers:sync',
            layers: activeRoom.layers,
          });
          break;
        }
        case 'layer:unlock': {
          const layerId = String(msg.layerId || '');
          activeRoom.layers = activeRoom.layers.map((l) =>
            l.id === layerId && l.lockedByUserId === activeUserId
              ? { ...l, lockedByUserId: null, lockedByName: null }
              : l
          );
          broadcastToRoom(activeRoom, {
            type: 'layers:sync',
            layers: activeRoom.layers,
          });
          break;
        }
        case 'layer:sync_all': {
          if (Array.isArray(msg.layers)) {
            activeRoom.layers = msg.layers as CanvasLayer[];
            broadcastToRoom(
              activeRoom,
              { type: 'layers:sync', layers: activeRoom.layers },
              ws
            );
          }
          break;
        }
        case 'layer:data': {
          const layerId = String(msg.layerId || '');
          const dataUrl = String(msg.dataUrl || '');
          activeRoom.layers = activeRoom.layers.map((l) =>
            l.id === layerId ? { ...l, dataUrl } : l
          );
          broadcastToRoom(
            activeRoom,
            { type: 'layer:data', layerId, dataUrl },
            ws
          );
          break;
        }
        case 'template:change': {
          const templateType = msg.templateType as ServerRoom['templateType'];
          if (templateType === 'shirt' || templateType === 'pants' || templateType === 'tshirt') {
            activeRoom.templateType = templateType;
            broadcastToRoom(activeRoom, { type: 'template:change', templateType }, ws);
          }
          break;
        }
        case 'garment3d:change': {
          const garment3D = msg.garment3D as Garment3DType;
          activeRoom.garment3D = garment3D;
          broadcastToRoom(activeRoom, { type: 'garment3d:change', garment3D }, ws);
          break;
        }
        case 'garment3d:pbr': {
          const pbr = msg.pbr as PBRSettings;
          if (pbr) {
            activeRoom.pbr = pbr;
            broadcastToRoom(activeRoom, { type: 'garment3d:pbr', pbr }, ws);
          }
          break;
        }
        case 'garment3d:texture': {
          const textureDataUrl = String(msg.textureDataUrl || '');
          broadcastToRoom(activeRoom, { type: 'garment3d:texture', textureDataUrl }, ws);
          break;
        }
        case 'chat:send': {
          const message = msg.message as RoomChatMessage;
          if (message?.id && message?.text) {
            if (!activeRoom.chat.some((m) => m.id === message.id)) {
              activeRoom.chat.push(message);
              if (activeRoom.chat.length > 100) activeRoom.chat.shift();
              broadcastToRoom(activeRoom, { type: 'chat:message', message });
            }
          }
          break;
        }
        case 'moodboard:add': {
          const item = msg.item as MoodboardItem;
          if (item?.id && !activeRoom.moodboard.some((m) => m.id === item.id)) {
            activeRoom.moodboard.unshift(item);
            broadcastToRoom(activeRoom, { type: 'moodboard:sync', moodboard: activeRoom.moodboard });
          }
          break;
        }
        case 'moodboard:remove': {
          const itemId = String(msg.itemId || '');
          activeRoom.moodboard = activeRoom.moodboard.filter((m) => m.id !== itemId);
          broadcastToRoom(activeRoom, { type: 'moodboard:sync', moodboard: activeRoom.moodboard });
          break;
        }
        case 'ai:share': {
          const promptEntry = msg.entry as SharedAIPrompt;
          if (promptEntry?.id && !activeRoom.sharedPrompts.some((p) => p.id === promptEntry.id)) {
            activeRoom.sharedPrompts.unshift(promptEntry);
            broadcastToRoom(activeRoom, {
              type: 'ai:prompts_sync',
              sharedPrompts: activeRoom.sharedPrompts,
            });
          }
          break;
        }
        case 'ai:upvote': {
          const promptId = String(msg.promptId || '');
          activeRoom.sharedPrompts = activeRoom.sharedPrompts.map((p) => {
            if (p.id !== promptId) return p;
            const already = p.upvotedBy.includes(activeUserId!);
            const upvotedBy = already
              ? p.upvotedBy.filter((id) => id !== activeUserId)
              : [...p.upvotedBy, activeUserId!];
            return { ...p, upvotedBy, upvotes: upvotedBy.length };
          });
          broadcastToRoom(activeRoom, {
            type: 'ai:prompts_sync',
            sharedPrompts: activeRoom.sharedPrompts,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      mcpBridge.detachStudio(ws);
      leaveCurrentMatch();
      leaveCurrentRoom();
      detachVoicePeer();
      detachSocialSocket();
    });
  });

  server.on('close', () => {
    clearInterval(matchTimerInterval);
  });

  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AtelierBlox server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
