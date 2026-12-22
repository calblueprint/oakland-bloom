export type InviteTokens = { access_token: string; refresh_token: string };

// Supabase puts the invite's session (or an error) in the URL hash, which only
// the browser can see. null when there's no usable session in it
export function parseInviteHash(hash: string): InviteTokens | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}
