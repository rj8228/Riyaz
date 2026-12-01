# Riyaz — project brief

Riyaz (Hindi/Urdu for daily music practice; formerly LearnPiano) is a browser app for teaching yourself piano. Notes fall towards an on-screen keyboard (Guitar Hero/Synthesia style), and you play them on a USB MIDI keyboard or your computer keyboard. It's part of Raj's "Project 4: Self-learning piano app" idea (Claude doc: https://claude.ai/artifact/HyHyAGvyeJePcXZ4T5UVyN).

**Vision (from the Project 4 doc):** learn music theory (intervals, scales, harmony) through the keyboard. Start from zero. The 12 notes form a cyclic group, which links this app to Galois (the cube app). It shares a music-theory core with a planned DJ app. A later product could be an ebook on theory through the keyboard, plus premium lessons.

## Status (Dec 2026)
- Repo: github.com/rj8228/Riyaz (public). Local copy: ~/code/LearnPiano.
- Plain HTML/CSS/JS, no build step, no framework. Open `index.html` in Chrome/Edge (Web MIDI needs a Chromium browser).
- About 7,300 lines in total. First commit Dec 2026.
- External dependency: `@tonejs/midi` from a CDN, used to parse imported .mid files.

## Architecture
Each file defines one global class. Scripts load in order in `index.html`:

| File | Class | Role |
|---|---|---|
| `js/audio-synth.js` | AudioSynthesizer | Web Audio oscillator synth for note playback |
| `js/midi-handler.js` | MIDIHandler | Web MIDI input + QWERTY fallback (A–' white keys, W/E/T/Y/U/O black keys, 1–0 lower octave) |
| `js/piano-view.js` | PianoView | Canvas keyboard: 66 or 88 keys, highlights for expected, pressed and wrong notes |
| `js/falling-notes.js` | FallingNotesEngine | Canvas falling-notes lane, hit zone, hand separator, chord labels |
| `js/chord-detector.js` | ChordDetector | ~80 chord shapes, detection including inversions |
| `js/song-manager.js` | SongManager | 6 built-in songs, import/export as JSON, imported songs saved in localStorage |
| `js/midi-manager.js` | MIDIManager | .mid import → app song format, auto difficulty, hand split |
| `js/song-player.js` | SongPlayer | Plays a song back through the synth (listening mode) |
| `js/warmup-engine.js` | WarmupEngine | 5 timed warmup phases (single notes → broken chords → Alberti bass → progressions → coordination), 3 difficulties |
| `js/game-engine.js` | GameEngine | **God object (~1,700 lines)**: modes, scoring, chord practice, progressions, theory quiz, chord diagram, UI updates |
| `js/main.js` | PianoLearningApp | Bootstrap, settings modal, panel toggles, volume, preferences in localStorage |

## Features today
- **Modes:** Free Play, Guided Lessons (songs), Chord Practice (single chords, or 6 progressions such as I–V–vi–IV, ii–V–I and blues), Theory Study (a 10-question interval quiz with playback).
- Practise left hand, right hand or both. Speed 0.2–2×, Learning Mode (waits for you), strict mode on wrong notes.
- Score, combo and accuracy, but nothing is saved between sessions.
- Warmup sessions, MIDI file import, a 66/88-key toggle, show/hide panels.

## Known gaps (v2 candidates)
- No progress tracking or history, no curriculum, so there's no "learning-from-zero journey" yet.
- Only 10 theory questions; nothing yet on scales, keys, the circle of fifths, ear training or reading notation.
- `game-engine.js` mixes every mode together. Split it into one module per mode.
- The synth is a raw oscillator, not a piano sound. No metronome, no sheet-music view, no mobile/touch support.
- No tests yet. Deploy target: GitHub Pages at rj8228.github.io/Riyaz.

## Conventions
- Keep it build-free and static so it deploys to GitHub Pages as is, unless we decide otherwise.
- localStorage keys use the `pianoApp_` prefix (songs use `pianoLearningApp_songs`).
- MIDI note numbers are used everywhere (60 = middle C).
