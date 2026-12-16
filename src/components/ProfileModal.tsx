import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  Sparkles,
  Check,
  Link2,
  Unlink,
  KeyRound,
  Loader2,
  AlertCircle,
  Search,
  Shuffle,
  Image as ImageIcon,
  UserCircle2,
} from 'lucide-react';
import type { OAuthProviderId, OAuthProviderSetupInfo, SocialConnection, UserProfile } from '../types/studio';
import { OAuthBrandIcon, PROVIDER_META, VerifiedCreatorBadge } from './BrandIcons';
import { getCreatorStatus } from '../utils/robloxUV';
import { launchExternalOAuth } from '../utils/oauthClient';
import { OAuthSetupModal } from './OAuthSetupModal';
import {
  PINTEREST_AVATARS,
  PINTEREST_BANNERS,
  PINTEREST_CATEGORIES,
  type PinterestCategory,
} from '../utils/pinterestPresets';

interface ProfileModalProps {
  profile: UserProfile;
  onSave: (updated: UserProfile) => void;
  onSignOut?: () => void;
  onClose: () => void;
}

const STUDIO_GRADIENT_BANNERS: Array<{ id: string; label: string; value: string }> = [
  {
    id: 'amber-forge',
    label: 'Amber Forge',
    value: 'linear-gradient(135deg, #171920 0%, #2C2115 55%, #E58E26 150%)',
  },
  {
    id: 'cobalt-mesh',
    label: 'Cobalt Atelier',
    value: 'linear-gradient(135deg, #0E1320 0%, #172642 60%, #3B82F6 145%)',
  },
  {
    id: 'slate-grid',
    label: 'Slate Carbon',
    value: 'linear-gradient(135deg, #111318 0%, #232732 100%)',
  },
];

export const ProfileModal: React.FC<ProfileModalProps> = ({ profile, onSave, onSignOut, onClose }) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl);
  const [connections, setConnections] = useState<SocialConnection[]>(profile.connections);
  const [generatingAvatar, setGeneratingAvatar] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState('');
  const [linkingProvider, setLinkingProvider] = useState<OAuthProviderId | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [providersInfo, setProvidersInfo] = useState<OAuthProviderSetupInfo[]>([]);
  const [redirectUri, setRedirectUri] = useState<string>('');
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [setupFocusProvider, setSetupFocusProvider] = useState<OAuthProviderId>('roblox');
  const [pinterestTab, setPinterestTab] = useState<'banners' | 'avatars'>('banners');
  const [pinterestCategory, setPinterestCategory] = useState<PinterestCategory>('all');
  const [pinterestSearch, setPinterestSearch] = useState('');

  const avatarFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  const filteredBanners = useMemo(() => {
    const q = pinterestSearch.trim().toLowerCase();
    return PINTEREST_BANNERS.filter((item) => {
      if (pinterestCategory !== 'all' && item.category !== pinterestCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.board.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [pinterestCategory, pinterestSearch]);

  const filteredAvatars = useMemo(() => {
    const q = pinterestSearch.trim().toLowerCase();
    return PINTEREST_AVATARS.filter((item) => {
      if (pinterestCategory !== 'all' && item.category !== pinterestCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.board.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [pinterestCategory, pinterestSearch]);

  const handleShufflePinterestPair = () => {
    const bannerPool = filteredBanners.length > 0 ? filteredBanners : PINTEREST_BANNERS;
    const pickedBanner = bannerPool[Math.floor(Math.random() * bannerPool.length)];
    const sameCatAvatars = PINTEREST_AVATARS.filter((a) => a.category === pickedBanner.category);
    const avatarPool =
      sameCatAvatars.length > 0
        ? sameCatAvatars
        : filteredAvatars.length > 0
          ? filteredAvatars
          : PINTEREST_AVATARS;
    const pickedAvatar = avatarPool[Math.floor(Math.random() * avatarPool.length)];
    setBannerUrl(pickedBanner.url);
    setAvatarUrl(pickedAvatar.url);
    setAvatarNotice(`Applied "${pickedBanner.title}" + "${pickedAvatar.title}" pairing.`);
  };

  useEffect(() => {
    fetch('/api/auth/providers', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { redirectUri?: string; providers?: OAuthProviderSetupInfo[] } | null) => {
        if (!data) return;
        if (data.redirectUri) setRedirectUri(data.redirectUri);
        if (Array.isArray(data.providers)) setProvidersInfo(data.providers);
      })
      .catch(() => {});
  }, []);

  const creatorStatus = getCreatorStatus(connections);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateAIAvatar = async () => {
    setGeneratingAvatar(true);
    setAvatarNotice('');
    try {
      const res = await fetch('/api/ai/generate-texture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Minimalist stylized 3D fashion designer portrait emblem for creator ${displayName}, dark charcoal studio lighting`,
          kind: 'decal',
        }),
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (res.ok && data.imageUrl) {
        setAvatarUrl(data.imageUrl);
        setAvatarNotice('Generated new AI avatar.');
      } else {
        // Create clean deterministic procedural SVG avatar if image model quota isn't active
        const hue = (displayName.length * 47 + Date.now()) % 360;
        const initials = (displayName.trim() || 'AB')
          .split(/\s+/)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('')
          .slice(0, 2);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
          <rect width="200" height="200" fill="#14171F"/>
          <polygon points="100,18 172,58 172,142 100,182 28,142 28,58" fill="none" stroke="hsl(${hue},75%,58%)" stroke-width="4"/>
          <circle cx="100" cy="100" r="46" fill="hsl(${hue},55%,22%)"/>
          <text x="100" y="114" font-family="system-ui,sans-serif" font-size="44" font-weight="700" fill="#F1F3F5" text-anchor="middle">${initials}</text>
        </svg>`;
        setAvatarUrl(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
        setAvatarNotice(data.error ? 'Used procedural studio crest (Gemini image key unavailable).' : 'Generated studio crest.');
      }
    } catch {
      setAvatarNotice('Could not reach AI generator.');
    } finally {
      setGeneratingAvatar(false);
    }
  };

  const handleLinkViaOAuth = async (provider: OAuthProviderId) => {
    setLinkError(null);
    await launchExternalOAuth({
      provider,
      mode: 'link',
      onStart: () => setLinkingProvider(provider),
      onSuccess: (updatedProfile) => {
        setLinkingProvider(null);
        setConnections(updatedProfile.connections);
        onSave({
          ...updatedProfile,
          displayName: displayName.trim() || updatedProfile.displayName,
          handle: handle.trim().replace(/^@/, '') || updatedProfile.handle,
          bio: bio.slice(0, 220),
          avatarUrl,
          bannerUrl,
        });
      },
      onError: (msg) => {
        setLinkingProvider(null);
        setLinkError(msg);
      },
      onMissingConfig: (msg, targetProvider) => {
        setLinkingProvider(null);
        setLinkError(msg);
        setSetupFocusProvider(targetProvider);
      },
      onCancel: () => setLinkingProvider(null),
    });
  };

  const handleUnlinkConnection = (provider: OAuthProviderId) => {
    if (provider === profile.primaryProvider) return;
    setConnections((prev) =>
      prev.map((c) =>
        c.provider === provider ? { provider, connected: false, creatorVerified: false } : c
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    const cleanHandle = handle.trim().replace(/^@/, '');
    if (!cleanName || !cleanHandle) return;

    onSave({
      ...profile,
      displayName: cleanName,
      handle: cleanHandle,
      bio: bio.slice(0, 220),
      avatarUrl,
      bannerUrl,
      connections,
    });
    onClose();
  };

  const isGradientBanner = bannerUrl.startsWith('linear-gradient');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#13151B] border border-white/10 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8 sticky top-0 bg-[#13151B] z-10">
          <h2 id="profile-modal-title" className="font-display text-lg font-bold text-white">
            Creator Profile &amp; Account Settings
          </h2>
          <button
            type="button"
            aria-label="Close profile settings"
            onClick={onClose}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Banner & Avatar Preview */}
          <div className="rounded-xl overflow-hidden border border-white/10 bg-[#181B22]">
            <div
              className="relative h-32 w-full bg-[#1B1F28]"
              style={isGradientBanner ? { background: bannerUrl } : undefined}
            >
              {!isGradientBanner && (
                <img
                  src={bannerUrl}
                  alt="Profile banner preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => bannerFileRef.current?.click()}
                className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0C0D10]/85 hover:bg-[#0C0D10] border border-white/15 text-xs font-medium text-white transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Banner</span>
              </button>
              <input
                ref={bannerFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e, setBannerUrl)}
              />
            </div>

            <div className="px-5 pb-5 -mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 relative z-10">
              <div className="flex items-end gap-4">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover border-4 border-[#181B22] bg-[#111318]"
                />
                <div className="pb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-base font-bold text-white">
                      {displayName || 'Unnamed Creator'}
                    </span>
                    {creatorStatus.verified && (
                      <VerifiedCreatorBadge platform={creatorStatus.platform} />
                    )}
                  </div>
                  <span className="text-xs font-mono text-[#9CA3AF]">
                    @{handle.replace(/^@/, '') || 'handle'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222632] hover:bg-[#2B3040] text-xs font-medium text-white transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Avatar</span>
                </button>
                <button
                  type="button"
                  disabled={generatingAvatar}
                  onClick={handleGenerateAIAvatar}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E58E26]/15 hover:bg-[#E58E26]/25 border border-[#E58E26]/40 text-xs font-medium text-[#F59E0B] transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{generatingAvatar ? 'Generating...' : 'AI Avatar'}</span>
                </button>
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, setAvatarUrl)}
                />
              </div>
            </div>
            {avatarNotice && (
              <div className="px-5 pb-3 text-xs text-[#9CA3AF]">{avatarNotice}</div>
            )}
          </div>

          {/* Recommended from Pinterest — Banners & Profile Pictures */}
          <div className="space-y-3 rounded-xl bg-[#161922] border border-white/8 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Recommended from Pinterest
                </h3>
                <p className="text-[11px] text-[#9CA3AF]">
                  Curated aesthetic boards for Roblox creators · {PINTEREST_BANNERS.length} banners &amp; {PINTEREST_AVATARS.length} profile pictures
                </p>
              </div>
              <button
                type="button"
                onClick={handleShufflePinterestPair}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222632] hover:bg-[#2C3140] border border-white/10 text-xs font-medium text-white transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#E58E26]" />
                <span>Shuffle Pair</span>
              </button>
            </div>

            {/* Media Switcher + Filter Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex rounded-lg bg-[#0C0D10] p-1 border border-white/8">
                <button
                  type="button"
                  onClick={() => setPinterestTab('banners')}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    pinterestTab === 'banners'
                      ? 'bg-[#E58E26] text-[#0C0D10]'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Banners ({filteredBanners.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPinterestTab('avatars')}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    pinterestTab === 'avatars'
                      ? 'bg-[#E58E26] text-[#0C0D10]'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <UserCircle2 className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Profile Pictures ({filteredAvatars.length})</span>
                </button>
              </div>

              <div className="relative flex-1 sm:max-w-[230px]">
                <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Filter Pinterest recommendations"
                  value={pinterestSearch}
                  onChange={(e) => setPinterestSearch(e.target.value)}
                  placeholder="Search style or board..."
                  className="w-full min-h-[38px] rounded-lg bg-[#0C0D10] border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E58E26]"
                />
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 legacy-scroll-touch">
              {PINTEREST_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPinterestCategory(cat.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    pinterestCategory === cat.id
                      ? 'bg-[#252A36] text-white border border-[#E58E26]/60'
                      : 'bg-[#101218] text-[#9CA3AF] hover:text-white border border-white/8'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {pinterestTab === 'banners' ? (
              <div className="space-y-3">
                {filteredBanners.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#9CA3AF]">
                    No Pinterest banners matched that search. Try clearing the filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1 legacy-scroll-touch">
                    {filteredBanners.map((preset) => {
                      const active = bannerUrl === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setBannerUrl(preset.url)}
                          className={`group relative h-24 rounded-xl overflow-hidden border text-left transition-all bg-[#111318] ${
                            active
                              ? 'border-[#E58E26] ring-2 ring-[#E58E26]/60'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          <div className="relative z-10 flex flex-col justify-end h-full p-2.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-semibold text-white truncate">
                                {preset.title}
                              </span>
                              {active && (
                                <span className="w-4 h-4 rounded-full bg-[#E58E26] text-[#0C0D10] inline-flex items-center justify-center shrink-0">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[#D1D5DB] truncate">
                              {preset.board}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 border-t border-white/8 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#9CA3AF]">Studio Gradients:</span>
                  {STUDIO_GRADIENT_BANNERS.map((g) => {
                    const active = bannerUrl === g.value;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setBannerUrl(g.value)}
                        style={{ background: g.value }}
                        className={`min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-medium text-white transition-all ${
                          active
                            ? 'border-[#E58E26] ring-1 ring-[#E58E26]'
                            : 'border-white/15 hover:border-white/35'
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : filteredAvatars.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#9CA3AF]">
                No Pinterest profile pictures matched that search. Try clearing the filter.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-72 overflow-y-auto pr-1 legacy-scroll-touch">
                {filteredAvatars.map((avatar) => {
                  const active = avatarUrl === avatar.url;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      title={`${avatar.title} · ${avatar.board}`}
                      onClick={() => setAvatarUrl(avatar.url)}
                      className={`group rounded-xl overflow-hidden border bg-[#111318] flex flex-col text-left transition-all ${
                        active
                          ? 'border-[#E58E26] ring-2 ring-[#E58E26]/60'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="relative aspect-square w-full bg-[#0C0D10] overflow-hidden">
                        <img
                          src={avatar.url}
                          alt={avatar.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        {active && (
                          <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#E58E26] text-[#0C0D10] inline-flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="p-1.5 bg-[#12151D]">
                        <div className="text-[10px] font-medium text-white truncate">
                          {avatar.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-display-name" className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                Display Name
              </label>
              <input
                id="profile-display-name"
                type="text"
                required
                maxLength={32}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg bg-[#181B22] border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#E58E26]"
              />
            </div>
            <div>
              <label htmlFor="profile-handle" className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                Handle
              </label>
              <input
                id="profile-handle"
                type="text"
                required
                maxLength={24}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="w-full rounded-lg bg-[#181B22] border border-white/10 px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-[#E58E26]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="profile-bio" className="text-xs font-medium text-[#C4C9D4]">
                Bio
              </label>
              <span className="text-xs font-mono text-[#9CA3AF]">{bio.length}/220</span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={220}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell collaborators what garments or UGC aesthetics you specialize in..."
              className="w-full rounded-lg bg-[#181B22] border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#E58E26] resize-none"
            />
          </div>

          {/* Connected Social Accounts & Creator Badges */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#C4C9D4]">
                  Connected Social Accounts &amp; Creator Verification
                </span>
                <p className="text-[11px] text-[#9CA3AF]">
                  Link X, Facebook, TikTok, or Roblox via OAuth to verify your creator badge.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSetupFocusProvider('roblox');
                  setSetupModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1C202B] hover:bg-[#252A36] border border-white/10 text-[11px] font-medium text-white transition-colors"
              >
                <KeyRound className="w-3 h-3 text-[#E58E26]" />
                <span>OAuth Setup Guide</span>
              </button>
            </div>

            {linkError && (
              <div
                role="alert"
                className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span>{linkError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(true)}
                  className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-[11px] font-medium text-white shrink-0"
                >
                  Setup Keys
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {connections.map((conn) => {
                const meta = PROVIDER_META[conn.provider];
                const eligible = meta.supportsCreatorBadge;
                const isPrimary = conn.provider === profile.primaryProvider;
                const isLinking = linkingProvider === conn.provider;
                return (
                  <div
                    key={conn.provider}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#181B22] border border-white/8 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <OAuthBrandIcon provider={conn.provider} className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-white truncate">
                          <span>{meta.label}</span>
                          {conn.connected && conn.creatorVerified && eligible && (
                            <VerifiedCreatorBadge platform={conn.provider as 'x' | 'facebook' | 'tiktok' | 'roblox'} size="xs" />
                          )}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] truncate">
                          {conn.connected ? conn.username || 'Verified' : 'Not linked'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {conn.connected ? (
                        <>
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-emerald-500/15 text-emerald-400">
                            <Check className="w-3 h-3" />
                            <span>{isPrimary ? 'Primary' : 'Verified'}</span>
                          </span>
                          {!isPrimary && (
                            <button
                              type="button"
                              aria-label={`Unlink ${meta.label}`}
                              onClick={() => handleUnlinkConnection(conn.provider)}
                              className="p-1.5 rounded bg-[#222632] hover:bg-red-500/20 text-[#9CA3AF] hover:text-red-300 transition-colors"
                            >
                              <Unlink className="w-3 h-3" />
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={linkingProvider !== null}
                          onClick={() => void handleLinkViaOAuth(conn.provider)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-[#222632] text-[#D1D5DB] hover:bg-[#2C3140] transition-colors disabled:opacity-50"
                        >
                          {isLinking ? (
                            <Loader2 className="w-3 h-3 animate-spin text-[#E58E26]" />
                          ) : (
                            <Link2 className="w-3 h-3" />
                          )}
                          <span>{isLinking ? 'Linking...' : 'Link OAuth'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/8">
            {onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
              >
                Sign Out
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#C4C9D4] hover:text-white hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-sm font-semibold text-[#0C0D10] transition-colors"
              >
                Save Profile
              </button>
            </div>
          </div>
        </form>
      </div>
      {setupModalOpen && (
        <OAuthSetupModal
          initialProvider={setupFocusProvider}
          providers={providersInfo}
          redirectUri={redirectUri}
          onClose={() => setSetupModalOpen(false)}
        />
      )}
    </div>
  );
};
