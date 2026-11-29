import type { AuthSession } from './session-manager';

export class InvalidAuthLink extends Error {}

// REST /recover is called without a code_challenge: its expected contract is implicit.
// Never return the source URL or provider error text in exceptions or diagnostics.
export function parseAuthCallback(url: string, now = Date.now()): { kind: 'recovery' | 'signup'; session: AuthSession } {
  const parsed = new URL(url);
  if(!((['http:','https:'].includes(parsed.protocol)&&parsed.pathname==='/auth/callback')||(parsed.protocol==='gaas:'&&parsed.hostname==='auth'&&parsed.pathname==='/callback')))throw new InvalidAuthLink();
  const values = new URLSearchParams(parsed.hash.slice(1));
  const kind = values.get('type');
  if (parsed.searchParams.has('code') || values.has('error') || parsed.searchParams.has('error') || !['recovery', 'signup'].includes(kind || '')) throw new InvalidAuthLink();
  const access_token = values.get('access_token');
  const refresh_token = values.get('refresh_token');
  const lifetime = Number(values.get('expires_in'));
  const expires_at = values.has('expires_at') ? Number(values.get('expires_at')) : Math.floor(now / 1000) + lifetime;
  if (!access_token || !refresh_token || !Number.isFinite(lifetime) || lifetime <= 0 || !Number.isFinite(expires_at) || expires_at * 1000 <= now) throw new InvalidAuthLink();
  return { kind: kind as 'recovery' | 'signup', session: { access_token, refresh_token, expires_at } };
}

export async function validateAuthCallback(url: string, transport: { get: (path: string, config: any) => Promise<any> }, now = Date.now()) {
  const result = parseAuthCallback(url, now);
  const { data } = await transport.get('/auth/user', { headers: { Authorization: `Bearer ${result.session.access_token}` } });
  if (!data?.id) throw new InvalidAuthLink();
  result.session.user_id = data.id;
  return result;
}
