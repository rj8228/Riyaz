# Riyaz

Teach yourself piano, ukulele and singing. *Riyaz* is Hindi/Urdu for daily, disciplined music practice.

**Open it:** https://rj8228.github.io/Riyaz/ (Chrome or Edge, for MIDI keyboard support)

## What's in it

- **Today:** a 15-minute daily session (warmup → learn → play & sing → ear → review) that changes with your instrument, plus your streak and progress.
- **Path:** lessons from zero. Each one goes see it → hear it → play it → use it, and checks you with your MIDI keyboard, the on-screen keys or the computer keys.
- **Theory clock:** the 12 notes on a clock. Chords and scales are shapes, transposing is turning the clock, and switching to the circle-of-fifths order shows the Camelot wheel DJs use.
- **Songs:** built-in public-domain pieces, your own chord sheets (ChordPro or chords over lyrics), lyrics from LRCLIB, your Spotify playlists, and your own audio files (loop, slow down, key and BPM detection).
- **Play & Sing:** a 6-stage ladder from chords only to a full performance, with timing feedback for your hands and a pitch line for your voice. Songs can move into a key that fits your range.
- **Instrumental:** arrangement levels, from melody only up to melody with left-hand chords.
- **Ukulele:** chord shapes, a strum trainer (the mic checks your timing) and a strum & sing ladder with the chords lined up over the lyrics.
- **Voice training:** range finder, pitch matching, holding a steady note, sargam over a drone, and singing intervals.
- **Mix lab (preview):** load two tracks to see their keys, BPM and whether they mix harmonically.

## Run locally

It's a static site with no build step:

```
python3 -m http.server
```

Then open http://localhost:8000. Your progress is saved in the browser; Settings has backup and restore.

## Spotify (optional)

Create an app at developer.spotify.com, add the redirect URI shown in Settings, and paste the Client ID there. Playing tracks needs Premium.

The first version of this app (LearnPiano) is on the [`legacy`](https://github.com/rj8228/Riyaz/tree/legacy) branch. Project context is in [CLAUDE.md](CLAUDE.md).
