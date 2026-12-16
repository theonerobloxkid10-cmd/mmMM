import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Layers, Box, Users, KeyRound, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import type { OAuthProviderId, OAuthProviderSetupInfo, UserProfile } from '../types/studio';
import { OAuthBrandIcon, PROVIDER_META, VerifiedCreatorBadge } from './BrandIcons';
import { OAuthSetupModal } from './OAuthSetupModal';
import { launchExternalOAuth } from '../utils/oauthClient';

interface AuthGateProps {
  onAuthenticate: (profile: UserProfile) => void;
}

export function createDemoStudioProfile(): UserProfile {
  return {
    id: 'user-demo-creator',
    displayName: 'KairoTailor',
    handle: 'kairotailor',
    bio: 'Demo mode creator exploring 2D classic templates & 3D layered UGC.',
    avatarUrl: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
    bannerUrl: '/src/assets/images/banner_obsidian_silk_1797350549265.jpg',
    primaryProvider: 'roblox',
    connections: [
      { provider: 'roblox', connected: true, username: '@kairotailor', creatorVerified: true },
      { provider: 'x', connected: true, username: '@kairotailor', creatorVerified: true },
      { provider: 'google', connected: false },
      { provider: 'microsoft', connected: false },
      { provider: 'facebook', connected: false },
      { provider: 'reddit', connected: false },
      { provider: 'tiktok', connected: false },
      { provider: 'discord', connected: false },
    ],
  };
}

const ALL_PROVIDERS: OAuthProviderId[] = [
  'roblox',
  'google',
  'x',
  'tiktok',
  'discord',
  'microsoft',
  'facebook',
  'reddit',
];

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticate }) => {
  const [imageError, setImageError] = useState(false);
  const [providersInfo, setProvidersInfo] = useState<OAuthProviderSetupInfo[]>([]);
  const [redirectUri, setRedirectUri] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : 'http://localhost:3000/auth/callback'
  );
  const [connectingProvider, setConnectingProvider] = useState<OAuthProviderId | null>(null);
  const [authError, setAuthError] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('auth_error');
  });
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [setupFocusProvider, setSetupFocusProvider] = useState<OAuthProviderId>('roblox');
  const cancelActiveFlowRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/providers', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { redirectUri?: string; providers?: OAuthProviderSetupInfo[] } | null) => {
        if (!active || !data) return;
        if (data.redirectUri) setRedirectUri(data.redirectUri);
        if (Array.isArray(data.providers)) setProvidersInfo(data.providers);
      })
      .catch(() => {
        // Ignore transient network error on initial load
      });
    return () => {
      active = false;
      cancelActiveFlowRef.current?.();
    };
  }, []);

  const handleOAuthLogin = async (provider: OAuthProviderId) => {
    setAuthError(null);
    cancelActiveFlowRef.current?.();
    const cancel = await launchExternalOAuth({
      provider,
      mode: 'login',
      onStart: () => setConnectingProvider(provider),
      onSuccess: (profile) => {
        setConnectingProvider(null);
        onAuthenticate(profile);
      },
      onError: (message) => {
        setConnectingProvider(null);
        setAuthError(message);
      },
      onMissingConfig: (message, targetProvider) => {
        setConnectingProvider(null);
        setAuthError(message);
        setSetupFocusProvider(targetProvider);
      },
      onCancel: () => {
        setConnectingProvider(null);
      },
    });
    cancelActiveFlowRef.current = cancel;
  };

  const openSetupFor = (provider: OAuthProviderId = 'roblox') => {
    setSetupFocusProvider(provider);
    setSetupModalOpen(true);
  };

  return (
    <div className="min-h-screen-safe w-full bg-[#0C0D10] text-[#F1F3F5] flex flex-col lg:flex-row">
      {/* Left Showcase Panel */}
      <div className="relative lg:w-[54%] min-h-[260px] lg:min-h-screen overflow-hidden border-b lg:border-b-0 lg:border-r border-white/8 flex flex-col justify-between p-5 sm:p-8 lg:p-12 bg-[#111318]">
        {!imageError ? (
          <img
            src="/src/assets/images/auth_hero_studio_1797350547658.jpg"
            alt="AtelierBlox dark garment design studio"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : null}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0C0D10] via-[#0C0D10]/70 to-[#0C0D10]/35"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-xl font-bold tracking-tight text-white">
            AtelierBlox
          </span>
          <span className="text-xs text-[#9CA3AF]">2D Classic · 3D Layered UGC</span>
        </div>

        <div className="relative z-10 max-w-xl space-y-5 my-auto py-6 sm:py-8">
          <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Design Roblox clothing in 2D templates and 3D layered space.
          </h1>
          <p className="text-sm sm:text-base text-[#C4C9D4] leading-relaxed max-w-lg">
            Paint exact 585×559 UV classic shirts and pants with live R6/R15 previews, sculpt PBR textures onto 3D layered garments, and collaborate in real-time rooms with multi-AI design assistance.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-2">
            <div className="bg-[#14171F]/90 border border-white/10 rounded-xl p-4">
              <Layers className="w-4 h-4 text-[#E58E26] mb-2" />
              <div className="text-sm font-semibold text-white">585×559 UV Suite</div>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Symmetry, layer locking, and instant R6/R15 mannequin sync.
              </p>
            </div>
            <div className="bg-[#14171F]/90 border border-white/10 rounded-xl p-4">
              <Box className="w-4 h-4 text-[#E58E26] mb-2" />
              <div className="text-sm font-semibold text-white">3D PBR Viewport</div>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Paint directly onto hoodies, jackets, sneakers, and export OBJ.
              </p>
            </div>
            <div className="bg-[#14171F]/90 border border-white/10 rounded-xl p-4">
              <Users className="w-4 h-4 text-[#E58E26] mb-2" />
              <div className="text-sm font-semibold text-white">Co-Op Rooms</div>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Live cursors, shared moodboards, and upvoted AI textures.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF]">
          <span>OAuth 2.0 + PKCE Verified</span>
          <span aria-hidden="true">·</span>
          <span>PNG &amp; Wavefront OBJ Export</span>
          <span aria-hidden="true">·</span>
          <span>Multi-Model AI Hub</span>
        </div>
      </div>

      {/* Right Auth Gate Panel */}
      <div className="lg:w-[46%] flex items-center justify-center p-4 sm:p-10 lg:p-14 bg-[#0C0D10]">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              Verify &amp; Enter the Studio
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Sign in with an external OAuth 2.0 provider to load your verified avatar, display name, and creator status — or jump right into Demo Mode.
            </p>
          </div>

          {/* Instant Demo Mode Entry */}
          <button
            type="button"
            onClick={() => onAuthenticate(createDemoStudioProfile())}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] px-4 py-3 text-sm font-semibold text-[#0C0D10] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
          >
            <span>Skip &amp; Enter Studio (Demo Mode)</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Automatic Creator Verification Info */}
          <div className="rounded-xl bg-[#14171F] border border-white/10 p-3.5 sm:p-4 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                <span>Automatic Creator Verification</span>
                <VerifiedCreatorBadge platform="roblox" size="xs" />
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Signing in with <strong>Roblox, X, Facebook, or TikTok</strong> automatically queries read-only creator verification &amp; group status to award your Verified Content Creator badge.
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 text-xs text-red-200 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={() => openSetupFor(setupFocusProvider)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-md bg-red-500/20 hover:bg-red-500/30 text-xs font-medium text-white transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Open OAuth Developer Setup Guide</span>
              </button>
            </div>
          )}

          {/* Real OAuth 2.0 + PKCE Provider Grid */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]">
              <span>External OAuth 2.0 providers</span>
              <span>PKCE S256 &amp; State Protected</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_PROVIDERS.map((provider) => {
                const meta = PROVIDER_META[provider];
                const info = providersInfo.find((p) => p.provider === provider);
                const isConnecting = connectingProvider === provider;
                const isConfigured = info?.configured ?? false;

                return (
                  <button
                    key={provider}
                    type="button"
                    disabled={connectingProvider !== null}
                    onClick={() => void handleOAuthLogin(provider)}
                    className="group min-h-[44px] flex items-center justify-between gap-2 rounded-lg bg-[#161920] hover:bg-[#1E222B] border border-white/10 hover:border-[#E58E26]/60 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E58E26] disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {isConnecting ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#E58E26]" />
                      ) : (
                        <OAuthBrandIcon provider={provider} className="w-4 h-4 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[#F1F3F5] truncate">
                          {meta.label}
                        </span>
                        <span className="block text-[10px] font-mono text-[#9CA3AF]">
                          {isConnecting
                            ? 'Authorizing...'
                            : isConfigured
                              ? 'OAuth Ready'
                              : 'Setup Keys'}
                        </span>
                      </span>
                    </span>
                    {meta.supportsCreatorBadge && (
                      <VerifiedCreatorBadge
                        platform={provider as 'x' | 'facebook' | 'tiktok' | 'roblox'}
                        size="xs"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* OAuth Developer Setup Guide Trigger */}
          <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => openSetupFor('roblox')}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#181B22] hover:bg-[#222632] border border-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#E58E26]" />
              <span>OAuth Developer Setup Guide &amp; Redirect URIs</span>
            </button>
          </div>
        </div>
      </div>

      {setupModalOpen && (
        <OAuthSetupModal
          initialProvider={setupFocusProvider}
          providers={
            providersInfo.length > 0
              ? providersInfo
              : ALL_PROVIDERS.map((p) => ({
                  provider: p,
                  label: PROVIDER_META[p].label,
                  portalName: `${PROVIDER_META[p].label} Developer Portal`,
                  portalUrl: 'https://developer.mozilla.org',
                  clientIdEnv: `${p.toUpperCase()}_CLIENT_ID`,
                  clientSecretEnv: `${p.toUpperCase()}_CLIENT_SECRET`,
                  authorizeUrl: '',
                  scopes: '',
                  usesPkce: p !== 'facebook',
                  supportsCreatorCheck: PROVIDER_META[p].supportsCreatorBadge,
                  creatorCheckNote: '',
                  configured: false,
                  redirectUri,
                }))
          }
          redirectUri={redirectUri}
          onClose={() => setSetupModalOpen(false)}
        />
      )}
    </div>
  );
};
