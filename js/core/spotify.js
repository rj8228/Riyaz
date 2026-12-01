// Spotify, browser-only: Authorization Code with PKCE (no server, no secret).
// Raj registers a free app at developer.spotify.com, adds the redirect URI shown in
// Settings, and pastes the Client ID. Used for: the "want to learn" playlist and
// playing a track on his active Spotify device while he plays along.
import * as store from './store.js';

const SCOPES = 'playlist-read-private user-library-read user-read-playback-state user-modify-playback-state';
const TOKEN_KEY = 'riyaz.spotify';

export const redirectUri = () => location.origin + location.pathname;
const clientId = () => store.get().settings.spotifyClientId;
const tok = () => {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  } catch {
    return null;
  }
};
export const connected = () => !!tok();
export function disconnect() {
  localStorage.removeItem(TOKEN_KEY);
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function login() {
  if (!clientId()) throw new Error('Add your Spotify Client ID in Settings first.');
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem('riyaz.pkce', verifier);
  sessionStorage.setItem('riyaz.return', location.hash || '#/songs');
  const p = new URLSearchParams({
    client_id: clientId(),
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });
  location.href = `https://accounts.spotify.com/authorize?${p}`;
}
/** Call on startup: finishes the login if Spotify redirected back with ?code= */
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  if (!code && !q.get('error')) return false;
  const back = sessionStorage.getItem('riyaz.return') || '#/songs';
  history.replaceState(null, '', location.pathname + back);
  if (!code) return false;
  const body = new URLSearchParams({
    client_id: clientId(),
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    code_verifier: sessionStorage.getItem('riyaz.pkce') || '',
  });
  const res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  if (!res.ok) return false;
  saveToken(await res.json());
  return true;
}
function saveToken(t) {
  const old = tok() || {};
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ access: t.access_token, refresh: t.refresh_token || old.refresh, exp: Date.now() + (t.expires_in - 60) * 1000 }));
}
async function access() {
  const t = tok();
  if (!t) throw new Error('Not connected to Spotify');
  if (Date.now() < t.exp) return t.access;
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: clientId() }),
  });
  if (!res.ok) {
    disconnect();
    throw new Error('Spotify session expired, connect again');
  }
  saveToken(await res.json());
  return tok().access;
}
async function api(path, opts = {}) {
  const res = await fetch('https://api.spotify.com/v1' + path, { ...opts, headers: { Authorization: 'Bearer ' + (await access()), 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`Spotify ${res.status}: ${(await res.text()).slice(0, 120)}`);
  return res.json();
}
const mapTrack = (t) => t && { id: t.id, uri: t.uri, title: t.name, artist: t.artists.map((a) => a.name).join(', '), duration: Math.round(t.duration_ms / 1000), art: t.album?.images?.at(-1)?.url };

export async function playlists() {
  const d = await api('/me/playlists?limit=50');
  return d.items.filter(Boolean).map((p) => ({ id: p.id, name: p.name, count: p.tracks?.total ?? p.items?.total }));
}
export async function playlistTracks(id) {
  // Newer API uses /items; fall back to /tracks
  let d;
  try {
    d = await api(`/playlists/${id}/items?limit=100`);
  } catch {
    d = await api(`/playlists/${id}/tracks?limit=100`);
  }
  return d.items.map((i) => mapTrack(i.item || i.track)).filter(Boolean);
}
export async function liked() {
  const d = await api('/me/tracks?limit=50');
  return d.items.map((i) => mapTrack(i.track));
}
export async function search(q) {
  const d = await api(`/search?type=track&limit=10&q=${encodeURIComponent(q)}`);
  return d.tracks.items.map(mapTrack);
}
/** Play on the active Spotify device (phone, laptop app). Needs Premium. */
export async function playTrack(uri, positionMs = 0) {
  await api('/me/player/play', { method: 'PUT', body: JSON.stringify({ uris: [uri], position_ms: positionMs }) });
}
export async function pause() {
  await api('/me/player/pause', { method: 'PUT' });
}
export async function nowPlaying() {
  return api('/me/player');
}
