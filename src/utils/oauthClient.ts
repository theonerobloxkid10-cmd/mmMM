import type { OAuthProviderId, UserProfile } from '../types/studio';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export interface StartOAuthOptions {
  provider: OAuthProviderId;
  mode?: 'login' | 'link';
  onStart?: () => void;
  onSuccess: (profile: UserProfile) => void;
  onError: (message: string) => void;
  onMissingConfig?: (message: string, provider: OAuthProviderId) => void;
  onCancel?: () => void;
}

/**
 * Initiates a real external OAuth 2.0 (+ PKCE S256) authorization flow in an external
 * browser window pointing directly to the official provider authorization URL,
 * avoiding iframe X-Frame-Options blocks while communicating completion via strict
 * same-origin postMessage + HttpOnly SameSite=None session verification.
 */
export async function launchExternalOAuth(opts: StartOAuthOptions): Promise<() => void> {
  const mode = opts.mode || 'login';
  opts.onStart?.();

  let cleanupFns: Array<() => void> = [];
  const cleanup = () => {
    for (const fn of cleanupFns) fn();
    cleanupFns = [];
  };

  try {
    const res = await fetch(
      `/api/auth/url?provider=${encodeURIComponent(opts.provider)}&mode=${encodeURIComponent(mode)}`,
      { credentials: 'include' }
    );
    const data = (await res.json()) as {
      url?: string;
      error?: string;
      setupGuideProvider?: OAuthProviderId;
    };

    if (!res.ok || !data.url) {
      if (data.setupGuideProvider && opts.onMissingConfig) {
        opts.onMissingConfig(
          data.error || 'OAuth client credentials are not configured yet.',
          data.setupGuideProvider
        );
      } else {
        opts.onError(data.error || 'Unable to start OAuth authorization.');
      }
      return cleanup;
    }

    const popup = window.open(
      data.url,
      'atelierblox_oauth_popup',
      'width=600,height=720,menubar=no,toolbar=no,status=no'
    );

    if (!popup) {
      opts.onError('Pop-up window was blocked. Please allow pop-ups for this site and try again.');
      return cleanup;
    }

    let settled = false;

    const finishWithSessionCheck = async (fallbackError?: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        const sessionRes = await fetch('/api/auth/session', { credentials: 'include' });
        if (sessionRes.ok) {
          const sessionData = (await sessionRes.json()) as {
            authenticated?: boolean;
            profile?: UserProfile | null;
          };
          if (sessionData.authenticated && sessionData.profile) {
            opts.onSuccess(sessionData.profile);
            return;
          }
        }
      } catch {
        // Ignore transient fetch failure
      }
      if (fallbackError) {
        opts.onError(fallbackError);
      } else {
        opts.onCancel?.();
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (event.source !== popup) return;

      const msg = event.data as { type?: string; error?: string } | null;
      if (msg?.type === 'OAUTH_AUTH_SUCCESS') {
        void finishWithSessionCheck();
      } else if (msg?.type === 'OAUTH_AUTH_ERROR') {
        settled = true;
        cleanup();
        opts.onError(msg.error || 'External OAuth verification failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    cleanupFns.push(() => window.removeEventListener('message', handleMessage));

    const pollTimer = window.setInterval(() => {
      if (popup.closed) {
        void finishWithSessionCheck();
      }
    }, 500);
    cleanupFns.push(() => window.clearInterval(pollTimer));

    return cleanup;
  } catch (err) {
    cleanup();
    opts.onError(err instanceof Error ? err.message : 'Network error starting OAuth flow.');
    return cleanup;
  }
}
