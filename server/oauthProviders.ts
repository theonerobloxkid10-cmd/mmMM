import type { OAuthProviderId, OAuthProviderSetupInfo, SocialConnection, UserProfile } from '../src/types/studio.ts';

export interface ProviderSpec {
  id: OAuthProviderId;
  label: string;
  portalName: string;
  portalUrl: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string;
  usesPkce: boolean;
  supportsCreatorCheck: boolean;
  creatorCheckNote: string;
  usesBasicAuthOnToken?: boolean;
  clientIdParamName?: 'client_id' | 'client_key';
  extraAuthorizeParams?: Record<string, string>;
}

export const OAUTH_PROVIDER_SPECS: Record<OAuthProviderId, ProviderSpec> = {
  google: {
    id: 'google',
    label: 'Google',
    portalName: 'Google Cloud Console',
    portalUrl: 'https://console.cloud.google.com/apis/credentials',
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: 'openid email profile',
    usesPkce: true,
    supportsCreatorCheck: false,
    creatorCheckNote: 'Imports verified Google profile name and avatar.',
    extraAuthorizeParams: { access_type: 'online', prompt: 'select_account' },
  },
  microsoft: {
    id: 'microsoft',
    label: 'Microsoft',
    portalName: 'Microsoft Entra',
    portalUrl: 'https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
    clientIdEnv: 'MICROSOFT_CLIENT_ID',
    clientSecretEnv: 'MICROSOFT_CLIENT_SECRET',
    authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: 'openid profile email User.Read',
    usesPkce: true,
    supportsCreatorCheck: false,
    creatorCheckNote: 'Imports Microsoft display name and UPN handle.',
  },
  x: {
    id: 'x',
    label: 'X (Twitter)',
    portalName: 'X Developer Portal',
    portalUrl: 'https://developer.x.com/en/portal/dashboard',
    clientIdEnv: 'X_CLIENT_ID',
    clientSecretEnv: 'X_CLIENT_SECRET',
    authorizeUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
    scopes: 'tweet.read users.read',
    usesPkce: true,
    supportsCreatorCheck: true,
    creatorCheckNote: 'Checks X verified status or 1,000+ followers for Verified Creator badge.',
    usesBasicAuthOnToken: true,
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    portalName: 'Meta for Developers',
    portalUrl: 'https://developers.facebook.com/apps/',
    clientIdEnv: 'FACEBOOK_CLIENT_ID',
    clientSecretEnv: 'FACEBOOK_CLIENT_SECRET',
    authorizeUrl: 'https://www.facebook.com/v19.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v19.0/oauth/access_token',
    scopes: 'public_profile email',
    usesPkce: false,
    supportsCreatorCheck: true,
    creatorCheckNote: 'Checks Meta profile is_verified status for Verified Creator badge.',
  },
  discord: {
    id: 'discord',
    label: 'Discord',
    portalName: 'Discord Developer Portal',
    portalUrl: 'https://discord.com/developers/applications',
    clientIdEnv: 'DISCORD_CLIENT_ID',
    clientSecretEnv: 'DISCORD_CLIENT_SECRET',
    authorizeUrl: 'https://discord.com/api/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    scopes: 'identify email',
    usesPkce: true,
    supportsCreatorCheck: false,
    creatorCheckNote: 'Imports Discord global name, username, and CDN avatar.',
  },
  roblox: {
    id: 'roblox',
    label: 'Roblox',
    portalName: 'Roblox Creator Dashboard',
    portalUrl: 'https://create.roblox.com/dashboard/credentials',
    clientIdEnv: 'ROBLOX_CLIENT_ID',
    clientSecretEnv: 'ROBLOX_CLIENT_SECRET',
    authorizeUrl: 'https://apis.roblox.com/oauth/v1/authorize',
    tokenUrl: 'https://apis.roblox.com/oauth/v1/token',
    scopes: 'openid profile',
    usesPkce: true,
    supportsCreatorCheck: true,
    creatorCheckNote: 'Checks Roblox Verified Badge or Creator Group leadership (>=200 rank) via PKCE.',
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    portalName: 'TikTok for Developers',
    portalUrl: 'https://developers.tiktok.com/apps/',
    clientIdEnv: 'TIKTOK_CLIENT_ID',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    authorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scopes: 'user.info.basic,user.info.profile,user.info.stats',
    usesPkce: true,
    supportsCreatorCheck: true,
    creatorCheckNote: 'Checks TikTok is_verified or 1,000+ followers via PKCE.',
    clientIdParamName: 'client_key',
  },
  reddit: {
    id: 'reddit',
    label: 'Reddit',
    portalName: 'Reddit Apps',
    portalUrl: 'https://www.reddit.com/prefs/apps',
    clientIdEnv: 'REDDIT_CLIENT_ID',
    clientSecretEnv: 'REDDIT_CLIENT_SECRET',
    authorizeUrl: 'https://www.reddit.com/api/v1/authorize',
    tokenUrl: 'https://www.reddit.com/api/v1/access_token',
    scopes: 'identity',
    usesPkce: true,
    supportsCreatorCheck: false,
    creatorCheckNote: 'Imports Reddit username and avatar icon.',
    usesBasicAuthOnToken: true,
    extraAuthorizeParams: { duration: 'temporary' },
  },
};

export const ALL_PROVIDER_IDS: OAuthProviderId[] = [
  'roblox',
  'google',
  'x',
  'tiktok',
  'discord',
  'microsoft',
  'facebook',
  'reddit',
];

export function getProviderCredentials(provider: OAuthProviderId): {
  clientId: string;
  clientSecret: string;
  configured: boolean;
} {
  const spec = OAUTH_PROVIDER_SPECS[provider];
  const clientId = (process.env[spec.clientIdEnv] || '').trim();
  const clientSecret = (process.env[spec.clientSecretEnv] || '').trim();
  // PKCE providers with clientId + clientSecret are marked configured
  const configured = Boolean(clientId && clientSecret);
  return { clientId, clientSecret, configured };
}

export function getAllProviderSetupInfo(redirectUri: string): OAuthProviderSetupInfo[] {
  return ALL_PROVIDER_IDS.map((id) => {
    const spec = OAUTH_PROVIDER_SPECS[id];
    const { configured } = getProviderCredentials(id);
    return {
      provider: spec.id,
      label: spec.label,
      portalName: spec.portalName,
      portalUrl: spec.portalUrl,
      clientIdEnv: spec.clientIdEnv,
      clientSecretEnv: spec.clientSecretEnv,
      authorizeUrl: spec.authorizeUrl,
      scopes: spec.scopes,
      usesPkce: spec.usesPkce,
      supportsCreatorCheck: spec.supportsCreatorCheck,
      creatorCheckNote: spec.creatorCheckNote,
      configured,
      redirectUri,
    };
  });
}

export function buildAuthorizationUrl(
  provider: OAuthProviderId,
  opts: {
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
  }
): string {
  const spec = OAUTH_PROVIDER_SPECS[provider];
  const params = new URLSearchParams();
  params.set(spec.clientIdParamName || 'client_id', opts.clientId);
  params.set('redirect_uri', opts.redirectUri);
  params.set('response_type', 'code');
  params.set('scope', spec.scopes);
  params.set('state', opts.state);

  if (spec.usesPkce) {
    params.set('code_challenge', opts.codeChallenge);
    params.set('code_challenge_method', 'S256');
  }

  if (spec.extraAuthorizeParams) {
    for (const [k, v] of Object.entries(spec.extraAuthorizeParams)) {
      params.set(k, v);
    }
  }

  return `${spec.authorizeUrl}?${params.toString()}`;
}

export async function exchangeAuthorizationCode(
  provider: OAuthProviderId,
  opts: {
    clientId: string;
    clientSecret: string;
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }
): Promise<{ accessToken: string; refreshToken?: string }> {
  const spec = OAUTH_PROVIDER_SPECS[provider];

  const body = new URLSearchParams();
  body.set('grant_type', 'authorization_code');
  body.set('code', opts.code);
  body.set('redirect_uri', opts.redirectUri);

  if (spec.clientIdParamName === 'client_key') {
    body.set('client_key', opts.clientId);
    body.set('client_secret', opts.clientSecret);
  } else if (!spec.usesBasicAuthOnToken) {
    body.set('client_id', opts.clientId);
    body.set('client_secret', opts.clientSecret);
  }

  if (spec.usesPkce) {
    body.set('code_verifier', opts.codeVerifier);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'AtelierBlox/1.0',
  };

  if (spec.usesBasicAuthOnToken) {
    const basic = Buffer.from(`${opts.clientId}:${opts.clientSecret}`, 'utf8').toString('base64');
    headers['Authorization'] = `Basic ${basic}`;
  }

  const tokenResp = await fetch(spec.tokenUrl, {
    method: 'POST',
    headers,
    body,
  });

  const rawText = await tokenResp.text();
  let tokenJson: Record<string, unknown> = {};
  try {
    tokenJson = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(`${spec.label} returned non-JSON token response (${tokenResp.status}).`);
  }

  const nestedData =
    tokenJson['data'] && typeof tokenJson['data'] === 'object'
      ? (tokenJson['data'] as Record<string, unknown>)
      : null;

  const accessToken =
    (typeof tokenJson['access_token'] === 'string' && tokenJson['access_token']) ||
    (nestedData && typeof nestedData['access_token'] === 'string' && nestedData['access_token']) ||
    '';

  const refreshToken =
    (typeof tokenJson['refresh_token'] === 'string' && tokenJson['refresh_token']) ||
    (nestedData && typeof nestedData['refresh_token'] === 'string' && nestedData['refresh_token']) ||
    undefined;

  if (!tokenResp.ok || !accessToken) {
    const errDesc =
      (typeof tokenJson['error_description'] === 'string' && tokenJson['error_description']) ||
      (typeof tokenJson['error'] === 'string' && tokenJson['error']) ||
      (typeof tokenJson['message'] === 'string' && tokenJson['message']) ||
      `Token exchange failed (${tokenResp.status})`;
    throw new Error(errDesc);
  }

  return { accessToken, refreshToken };
}

export interface CreatorEvalInput {
  verifiedFlag?: boolean;
  verifiedType?: string;
  followersCount?: number;
  maxGroupRank?: number;
}

export function evaluateCreatorVerification(
  provider: OAuthProviderId,
  input: CreatorEvalInput
): boolean {
  switch (provider) {
    case 'roblox':
      return Boolean(input.verifiedFlag) || (input.maxGroupRank ?? 0) >= 200;
    case 'x':
      return (
        Boolean(input.verifiedFlag) ||
        Boolean(input.verifiedType && input.verifiedType !== 'none') ||
        (input.followersCount ?? 0) >= 1000
      );
    case 'facebook':
      return Boolean(input.verifiedFlag);
    case 'tiktok':
      return Boolean(input.verifiedFlag) || (input.followersCount ?? 0) >= 1000;
    default:
      return false;
  }
}

export interface FetchedOAuthIdentity {
  externalId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  creatorVerified: boolean;
}

function buildFallbackAvatarSvg(name: string): string {
  const initials = (name.trim() || 'AB')
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <rect width="160" height="160" fill="#181B22"/>
    <circle cx="80" cy="80" r="56" fill="none" stroke="#E58E26" stroke-width="3" opacity="0.6"/>
    <text x="80" y="92" font-family="system-ui,sans-serif" font-size="44" font-weight="700" fill="#F1F3F5" text-anchor="middle">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function normalizeHandle(raw: string, fallback: string): string {
  const cleaned = raw.replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
  return cleaned || fallback;
}

export async function fetchVerifiedUserProfile(
  provider: OAuthProviderId,
  accessToken: string
): Promise<FetchedOAuthIdentity> {
  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
    'User-Agent': 'AtelierBlox/1.0',
  };

  if (provider === 'google') {
    const resp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: authHeaders });
    if (!resp.ok) throw new Error('Failed to fetch Google user profile');
    const u = (await resp.json()) as { sub?: string; name?: string; email?: string; picture?: string };
    const displayName = u.name || u.email?.split('@')[0] || 'Google Creator';
    const handle = normalizeHandle(u.email?.split('@')[0] || displayName, 'googleuser');
    return {
      externalId: String(u.sub || handle),
      displayName,
      handle,
      avatarUrl: u.picture || buildFallbackAvatarSvg(displayName),
      creatorVerified: false,
    };
  }

  if (provider === 'microsoft') {
    const resp = await fetch('https://graph.microsoft.com/v1.0/me', { headers: authHeaders });
    if (!resp.ok) throw new Error('Failed to fetch Microsoft Entra profile');
    const u = (await resp.json()) as { id?: string; displayName?: string; userPrincipalName?: string; mail?: string };
    const displayName = u.displayName || 'Microsoft Creator';
    const handle = normalizeHandle((u.mail || u.userPrincipalName || displayName).split('@')[0], 'msuser');
    return {
      externalId: String(u.id || handle),
      displayName,
      handle,
      avatarUrl: buildFallbackAvatarSvg(displayName),
      creatorVerified: false,
    };
  }

  if (provider === 'discord') {
    const resp = await fetch('https://discord.com/api/users/@me', { headers: authHeaders });
    if (!resp.ok) throw new Error('Failed to fetch Discord profile');
    const u = (await resp.json()) as { id?: string; username?: string; global_name?: string; avatar?: string };
    const displayName = u.global_name || u.username || 'Discord Creator';
    const handle = normalizeHandle(u.username || displayName, 'discorduser');
    const avatarUrl =
      u.id && u.avatar
        ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
        : buildFallbackAvatarSvg(displayName);
    return {
      externalId: String(u.id || handle),
      displayName,
      handle,
      avatarUrl,
      creatorVerified: false,
    };
  }

  if (provider === 'x') {
    const resp = await fetch(
      'https://api.twitter.com/2/users/me?user.fields=profile_image_url,verified,verified_type,public_metrics',
      { headers: authHeaders }
    );
    if (!resp.ok) throw new Error('Failed to fetch X user profile');
    const payload = (await resp.json()) as {
      data?: {
        id?: string;
        name?: string;
        username?: string;
        profile_image_url?: string;
        verified?: boolean;
        verified_type?: string;
        public_metrics?: { followers_count?: number };
      };
    };
    const u = payload.data || {};
    const displayName = u.name || u.username || 'X Creator';
    const handle = normalizeHandle(u.username || displayName, 'xcreator');
    const creatorVerified = evaluateCreatorVerification('x', {
      verifiedFlag: u.verified,
      verifiedType: u.verified_type,
      followersCount: u.public_metrics?.followers_count,
    });
    return {
      externalId: String(u.id || handle),
      displayName,
      handle,
      avatarUrl: u.profile_image_url?.replace('_normal', '_400x400') || buildFallbackAvatarSvg(displayName),
      creatorVerified,
    };
  }

  if (provider === 'facebook') {
    const resp = await fetch(
      'https://graph.facebook.com/v19.0/me?fields=id,name,picture.type(large),is_verified',
      { headers: authHeaders }
    );
    if (!resp.ok) throw new Error('Failed to fetch Facebook profile');
    const u = (await resp.json()) as {
      id?: string;
      name?: string;
      is_verified?: boolean;
      picture?: { data?: { url?: string } };
    };
    const displayName = u.name || 'Meta Creator';
    const handle = normalizeHandle(displayName, 'fbcreator');
    const creatorVerified = evaluateCreatorVerification('facebook', {
      verifiedFlag: u.is_verified,
    });
    return {
      externalId: String(u.id || handle),
      displayName,
      handle,
      avatarUrl: u.picture?.data?.url || buildFallbackAvatarSvg(displayName),
      creatorVerified,
    };
  }

  if (provider === 'roblox') {
    const resp = await fetch('https://apis.roblox.com/oauth/v1/userinfo', { headers: authHeaders });
    if (!resp.ok) throw new Error('Failed to fetch Roblox userinfo');
    const u = (await resp.json()) as {
      sub?: string;
      name?: string;
      nickname?: string;
      preferred_username?: string;
      picture?: string;
    };
    const userId = String(u.sub || '');
    const displayName = u.nickname || u.name || u.preferred_username || 'Roblox Creator';
    const handle = normalizeHandle(u.preferred_username || displayName, 'robloxcreator');

    let hasVerifiedBadge = false;
    let maxGroupRank = 0;

    if (userId) {
      try {
        const [userRes, groupsRes] = await Promise.all([
          fetch(`https://users.roblox.com/v1/users/${encodeURIComponent(userId)}`),
          fetch(`https://groups.roblox.com/v2/users/${encodeURIComponent(userId)}/groups/roles`),
        ]);
        if (userRes.ok) {
          const userData = (await userRes.json()) as { hasVerifiedBadge?: boolean };
          hasVerifiedBadge = Boolean(userData.hasVerifiedBadge);
        }
        if (groupsRes.ok) {
          const groupsData = (await groupsRes.json()) as {
            data?: Array<{ role?: { rank?: number } }>;
          };
          for (const g of groupsData.data || []) {
            const rank = g.role?.rank ?? 0;
            if (rank > maxGroupRank) maxGroupRank = rank;
          }
        }
      } catch {
        // Non-fatal if public Roblox badge API temporarily throttles
      }
    }

    const creatorVerified = evaluateCreatorVerification('roblox', {
      verifiedFlag: hasVerifiedBadge,
      maxGroupRank,
    });

    return {
      externalId: userId || handle,
      displayName,
      handle,
      avatarUrl: u.picture || buildFallbackAvatarSvg(displayName),
      creatorVerified,
    };
  }

  if (provider === 'tiktok') {
    const resp = await fetch(
      'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username,is_verified,follower_count',
      { headers: authHeaders }
    );
    if (!resp.ok) throw new Error('Failed to fetch TikTok user profile');
    const payload = (await resp.json()) as {
      data?: {
        user?: {
          open_id?: string;
          display_name?: string;
          username?: string;
          avatar_url?: string;
          is_verified?: boolean;
          follower_count?: number;
        };
      };
    };
    const u = payload.data?.user || {};
    const displayName = u.display_name || u.username || 'TikTok Creator';
    const handle = normalizeHandle(u.username || displayName, 'tiktokcreator');
    const creatorVerified = evaluateCreatorVerification('tiktok', {
      verifiedFlag: u.is_verified,
      followersCount: u.follower_count,
    });
    return {
      externalId: String(u.open_id || handle),
      displayName,
      handle,
      avatarUrl: u.avatar_url || buildFallbackAvatarSvg(displayName),
      creatorVerified,
    };
  }

  // Reddit
  const resp = await fetch('https://oauth.reddit.com/api/v1/me', { headers: authHeaders });
  if (!resp.ok) throw new Error('Failed to fetch Reddit profile');
  const u = (await resp.json()) as { id?: string; name?: string; icon_img?: string; snoovatar_img?: string };
  const displayName = u.name || 'Reddit Creator';
  const handle = normalizeHandle(u.name || displayName, 'reddituser');
  const rawAvatar = (u.snoovatar_img || u.icon_img || '').split('?')[0];
  return {
    externalId: String(u.id || handle),
    displayName,
    handle,
    avatarUrl: rawAvatar || buildFallbackAvatarSvg(displayName),
    creatorVerified: false,
  };
}

export function buildUserProfileFromOAuth(
  provider: OAuthProviderId,
  identity: FetchedOAuthIdentity
): UserProfile {
  const connections: SocialConnection[] = ALL_PROVIDER_IDS.map((p) => {
    if (p === provider) {
      return {
        provider: p,
        connected: true,
        username: `@${identity.handle}`,
        creatorVerified: identity.creatorVerified,
      };
    }
    return {
      provider: p,
      connected: false,
      creatorVerified: false,
    };
  });

  return {
    id: `oauth-${provider}-${identity.externalId}`,
    displayName: identity.displayName,
    handle: identity.handle,
    bio: 'Verified AtelierBlox designer crafting 2D classic clothing and 3D layered UGC textures.',
    avatarUrl: identity.avatarUrl,
    bannerUrl: '/src/assets/images/banner_obsidian_silk_1797350549265.jpg',
    primaryProvider: provider,
    connections,
  };
}
