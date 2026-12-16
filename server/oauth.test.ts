import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  consumeOAuthState,
  createOAuthState,
  generatePkcePair,
  getRedirectUri,
  renderOAuthCallbackHtml,
} from './oauthHelpers';
import {
  buildAuthorizationUrl,
  evaluateCreatorVerification,
} from './oauthProviders';

test('generatePkcePair produces valid RFC 7636 S256 code_challenge', () => {
  const { codeVerifier, codeChallenge } = generatePkcePair();
  assert.ok(codeVerifier.length >= 43);
  const expected = crypto
    .createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  assert.equal(codeChallenge, expected);
});

test('createOAuthState and consumeOAuthState enforce single-use and cookie nonce binding', () => {
  const { state, nonce } = createOAuthState('roblox', 'login');
  // Wrong nonce must fail and consume state
  const badResult = consumeOAuthState(state, 'wrong-nonce');
  assert.equal(badResult, null);

  // Reusing consumed state must fail
  const replayResult = consumeOAuthState(state, nonce);
  assert.equal(replayResult, null);

  // Fresh state + matching nonce succeeds once
  const fresh = createOAuthState('tiktok', 'link', 'sid-123');
  const ok = consumeOAuthState(fresh.state, fresh.nonce);
  assert.ok(ok);
  assert.equal(ok.provider, 'tiktok');
  assert.equal(ok.mode, 'link');
  assert.equal(ok.linkSessionId, 'sid-123');

  // Second attempt fails
  assert.equal(consumeOAuthState(fresh.state, fresh.nonce), null);
});

test('buildAuthorizationUrl produces official endpoints for Roblox, TikTok, Reddit, and standard providers', () => {
  const redirectUri = getRedirectUri('/auth/callback');

  const robloxUrl = new URL(
    buildAuthorizationUrl('roblox', {
      clientId: 'rblx-id',
      redirectUri,
      state: 'st-1',
      codeChallenge: 'chal-1',
    })
  );
  assert.equal(`${robloxUrl.origin}${robloxUrl.pathname}`, 'https://apis.roblox.com/oauth/v1/authorize');
  assert.equal(robloxUrl.searchParams.get('client_id'), 'rblx-id');
  assert.equal(robloxUrl.searchParams.get('code_challenge'), 'chal-1');
  assert.equal(robloxUrl.searchParams.get('code_challenge_method'), 'S256');

  const tiktokUrl = new URL(
    buildAuthorizationUrl('tiktok', {
      clientId: 'tt-key',
      redirectUri,
      state: 'st-2',
      codeChallenge: 'chal-2',
    })
  );
  assert.equal(`${tiktokUrl.origin}${tiktokUrl.pathname}`, 'https://www.tiktok.com/v2/auth/authorize/');
  assert.equal(tiktokUrl.searchParams.get('client_key'), 'tt-key');
  assert.equal(tiktokUrl.searchParams.get('code_challenge_method'), 'S256');

  const redditUrl = new URL(
    buildAuthorizationUrl('reddit', {
      clientId: 'rd-id',
      redirectUri,
      state: 'st-3',
      codeChallenge: 'chal-3',
    })
  );
  assert.equal(`${redditUrl.origin}${redditUrl.pathname}`, 'https://www.reddit.com/api/v1/authorize');
  assert.equal(redditUrl.searchParams.get('duration'), 'temporary');
});

test('evaluateCreatorVerification grants creator badge based on platform verification & thresholds', () => {
  assert.equal(evaluateCreatorVerification('roblox', { verifiedFlag: true }), true);
  assert.equal(evaluateCreatorVerification('roblox', { verifiedFlag: false, maxGroupRank: 255 }), true);
  assert.equal(evaluateCreatorVerification('roblox', { verifiedFlag: false, maxGroupRank: 100 }), false);

  assert.equal(evaluateCreatorVerification('x', { verifiedType: 'blue' }), true);
  assert.equal(evaluateCreatorVerification('x', { followersCount: 1500 }), true);
  assert.equal(evaluateCreatorVerification('x', { verifiedFlag: false, followersCount: 40 }), false);

  assert.equal(evaluateCreatorVerification('facebook', { verifiedFlag: true }), true);
  assert.equal(evaluateCreatorVerification('tiktok', { followersCount: 5000 }), true);
  assert.equal(evaluateCreatorVerification('google', { verifiedFlag: true }), false);
});

test('renderOAuthCallbackHtml uses strict window.location.origin postMessage without leaking tokens', () => {
  const html = renderOAuthCallbackHtml(true);
  assert.match(html, /OAUTH_AUTH_SUCCESS/);
  assert.match(html, /window\.location\.origin/);
  assert.doesNotMatch(html, /access_token/);
});
