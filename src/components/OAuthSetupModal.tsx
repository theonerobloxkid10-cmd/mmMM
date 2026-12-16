import React, { useEffect, useState } from 'react';
import { X, Copy, Check, ExternalLink, ShieldCheck, KeyRound, Lock } from 'lucide-react';
import type { OAuthProviderId, OAuthProviderSetupInfo } from '../types/studio';
import { OAuthBrandIcon, VerifiedCreatorBadge } from './BrandIcons';

interface OAuthSetupModalProps {
  initialProvider?: OAuthProviderId;
  providers: OAuthProviderSetupInfo[];
  redirectUri: string;
  onClose: () => void;
}

export const OAuthSetupModal: React.FC<OAuthSetupModalProps> = ({
  initialProvider = 'roblox',
  providers,
  redirectUri,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<OAuthProviderId>(initialProvider);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(initialProvider);
  }, [initialProvider]);

  const active = providers.find((p) => p.provider === selectedId) || providers[0];
  const displayRedirectUri =
    typeof window !== 'undefined' &&
    window.location.origin &&
    !window.location.origin.includes('null')
      ? `${window.location.origin}/auth/callback`
      : redirectUri || 'http://localhost:3000/auth/callback';

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback ignored
    }
  };

  if (!active) return null;

  const envSnippet = `${active.clientIdEnv}="YOUR_${active.provider.toUpperCase()}_CLIENT_ID"\n${active.clientSecretEnv}="YOUR_${active.provider.toUpperCase()}_CLIENT_SECRET"`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="oauth-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-[#13151B] border border-white/10 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8 bg-[#161922]">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-[#E58E26]" />
            <h2 id="oauth-setup-title" className="font-display text-lg font-bold text-white">
              OAuth Developer Setup Guide
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close OAuth setup guide"
            onClick={onClose}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Redirect URI Banner */}
        <div className="px-6 py-3.5 border-b border-white/8 bg-[#0E1015] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-semibold text-white">
              Authorized Redirect URI (Register in every developer portal)
            </div>
            <div className="font-mono text-xs text-[#F59E0B] truncate">{displayRedirectUri}</div>
          </div>
          <button
            type="button"
            onClick={() => copyText('redirect', displayRedirectUri)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D212B] hover:bg-[#272C3A] border border-white/10 text-xs font-medium text-white shrink-0 transition-colors"
          >
            {copiedField === 'redirect' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied URI</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Redirect URI</span>
              </>
            )}
          </button>
        </div>

        {/* Main Split: 8 Portals Left + Details Right */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-white/8 bg-[#101218] p-3 overflow-y-auto space-y-1.5">
            {providers.map((p) => {
              const isSelected = p.provider === selectedId;
              return (
                <button
                  key={p.provider}
                  type="button"
                  onClick={() => setSelectedId(p.provider)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                    isSelected
                      ? 'bg-[#1C202B] border-[#E58E26] text-white'
                      : 'bg-transparent border-transparent hover:bg-[#171A23] text-[#C4C9D4]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <OAuthBrandIcon provider={p.provider} className="w-4 h-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold truncate">{p.label}</span>
                      <span className="block text-[11px] text-[#9CA3AF] truncate">{p.portalName}</span>
                    </span>
                  </span>
                  <span
                    className={`text-[10px] font-mono shrink-0 ${
                      p.configured ? 'text-emerald-400' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {p.configured ? 'Ready' : 'Keys'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Configuration Details */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1A1D26] border border-white/10 flex items-center justify-center">
                  <OAuthBrandIcon provider={active.provider} className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-white">{active.portalName}</h3>
                    {active.supportsCreatorCheck && (
                      <VerifiedCreatorBadge
                        platform={active.provider as 'x' | 'facebook' | 'tiktok' | 'roblox'}
                        size="xs"
                      />
                    )}
                  </div>
                  <p className="text-xs text-[#9CA3AF]">
                    {active.configured
                      ? 'Server credentials detected. Ready for external OAuth sign-in.'
                      : 'Add Client ID & Client Secret to Settings > Secrets or your .env file.'}
                  </p>
                </div>
              </div>

              <a
                href={active.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] transition-colors"
              >
                <span>Open {active.portalName}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Technical Flow Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#171A22] border border-white/8 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Lock className="w-3.5 h-3.5 text-[#E58E26]" />
                  <span>OAuth 2.0 Flow</span>
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  {active.usesPkce
                    ? 'Authorization Code + PKCE (S256) + CSRF State Nonce'
                    : 'Authorization Code + Server Token Exchange + CSRF State Nonce'}
                </p>
              </div>
              <div className="rounded-xl bg-[#171A22] border border-white/8 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>Profile &amp; Creator Check</span>
                </div>
                <p className="text-xs text-[#9CA3AF]">{active.creatorCheckNote}</p>
              </div>
            </div>

            {/* Exact Credential Fields */}
            <div className="space-y-3">
              <div className="rounded-xl bg-[#0E1015] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Environment Variables (.env / Secrets)</span>
                  <button
                    type="button"
                    onClick={() => copyText('env', envSnippet)}
                    className="inline-flex items-center gap-1 text-xs text-[#F59E0B] hover:text-[#FBBF24]"
                  >
                    {copiedField === 'env' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'env' ? 'Copied' : 'Copy snippet'}</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-[#161922] border border-white/8 p-3 font-mono text-xs text-[#E5E7EB] overflow-x-auto">
                  {envSnippet}
                </pre>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-[#161922] border border-white/8 p-2.5">
                    <span className="block text-[11px] text-[#9CA3AF]">Client ID Variable</span>
                    <span className="font-mono text-white">{active.clientIdEnv}</span>
                  </div>
                  <div className="rounded-lg bg-[#161922] border border-white/8 p-2.5">
                    <span className="block text-[11px] text-[#9CA3AF]">Client Secret Variable</span>
                    <span className="font-mono text-white">{active.clientSecretEnv}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0E1015] border border-white/10 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Authorize Endpoint &amp; Scopes</span>
                </div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="text-[#9CA3AF]">
                    Authorize URL: <span className="text-[#E5E7EB] break-all">{active.authorizeUrl}</span>
                  </div>
                  <div className="text-[#9CA3AF]">
                    Redirect URI: <span className="text-[#F59E0B] break-all">{displayRedirectUri}</span>
                  </div>
                  <div className="text-[#9CA3AF]">
                    Scopes: <span className="text-[#E5E7EB]">{active.scopes}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/8 bg-[#161922] flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>
            Client secrets stay strictly server-side in <code className="text-white">process.env</code> and are never exposed to the browser.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] font-semibold text-[#0C0D10]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
