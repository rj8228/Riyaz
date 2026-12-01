// Chord sheets: ChordPro ("[C]Morning [G]light") or chords-over-lyrics text.
// Also fetches synced lyrics from LRCLIB (free, no key).
import { parseChord, transposeChord } from './theory.js';

/** → lines: [{ segs: [{ chord, text }] }] */
export function parseSheet(text) {
  const raw = text.replace(/\r/g, '').split('\n');
  if (/\[[A-G][^\]]*\]/.test(text)) return raw.filter((l) => l.trim() && !/^\{.*\}$/.test(l.trim())).map(parseChordProLine);
  // chords-over-lyrics: a line made only of chord symbols applies to the next line
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const l = raw[i];
    if (!l.trim()) continue;
    if (isChordLine(l)) {
      const next = raw[i + 1] && !isChordLine(raw[i + 1]) && raw[i + 1].trim() ? raw[++i] : '';
      lines.push(mergeOver(l, next));
    } else lines.push({ segs: [{ chord: null, text: l }] });
  }
  return lines;
}
function parseChordProLine(line) {
  const segs = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0,
    chord = null,
    m;
  while ((m = re.exec(line))) {
    if (m.index > last || chord) segs.push({ chord, text: line.slice(last, m.index) });
    chord = m[1];
    last = re.lastIndex;
  }
  segs.push({ chord, text: line.slice(last) });
  return { segs: segs.filter((s) => s.chord || s.text) };
}
const isChordLine = (l) => {
  const toks = l.trim().split(/\s+/);
  return toks.length > 0 && toks.every((t) => parseChord(t.replace(/[|()]/g, '')) || /^[|\-x\d]+$/.test(t));
};
function mergeOver(chordLine, lyric) {
  const pos = [];
  chordLine.replace(/\S+/g, (tok, i) => pos.push([i, tok]));
  if (!lyric) return { segs: pos.map(([, c]) => ({ chord: c, text: '  ' })) };
  const segs = [];
  if (pos[0][0] > 0) segs.push({ chord: null, text: lyric.slice(0, pos[0][0]) });
  pos.forEach(([i, c], k) => segs.push({ chord: c, text: lyric.slice(i, k + 1 < pos.length ? pos[k + 1][0] : undefined) || ' ' }));
  return { segs };
}
export const chordsIn = (lines) => [...new Set(lines.flatMap((l) => l.segs.map((s) => s.chord).filter(Boolean)))];
export const transposeSheet = (lines, n) =>
  lines.map((l) => ({ ...l, segs: l.segs.map((s) => ({ ...s, chord: s.chord ? transposeChord(s.chord, n) : null })) }));
/** Lines as ChordPro text (for saving). */
export const toChordPro = (lines) => lines.map((l) => l.segs.map((s) => (s.chord ? `[${s.chord}]` : '') + s.text).join('')).join('\n');

/** Fetch lyrics from LRCLIB. Returns { synced: [{t, text}], plain, duration } or null. */
export async function fetchLyrics(title, artist) {
  const q = new URLSearchParams({ track_name: title, artist_name: artist || '' });
  try {
    const res = await fetch(`https://lrclib.net/api/search?${q}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const list = await res.json();
    const best = list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
    if (!best) return null;
    return {
      title: best.trackName,
      artist: best.artistName,
      duration: best.duration,
      plain: best.plainLyrics || '',
      synced: best.syncedLyrics ? parseLrc(best.syncedLyrics) : null,
    };
  } catch {
    return null;
  }
}
export function parseLrc(lrc) {
  return lrc
    .split('\n')
    .map((l) => {
      const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(l.trim());
      return m ? { t: parseInt(m[1], 10) * 60 + parseFloat(m[2]), text: m[3].trim() } : null;
    })
    .filter((x) => x && x.text);
}
/** Put a chord loop over plain lyric lines: one loop chord per line start (a starting point Raj can edit). */
export function loopOverLyrics(lyricLines, loop) {
  return lyricLines.map((text, i) => ({ segs: [{ chord: loop[i % loop.length], text }] }));
}
