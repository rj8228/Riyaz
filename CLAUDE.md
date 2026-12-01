# Riyaz — project brief

Riyaz (Hindi/Urdu for daily music practice) is an app for teaching yourself piano, from near zero to playing songs, with theory learned hands-on. It's Raj's "Project 4: Self-learning piano app" (Claude doc: https://claude.ai/artifact/HyHyAGvyeJePcXZ4T5UVyN). Planning doc: https://claude.ai/artifact/S4HKgRQV6o8nKYZ2d3JLMq. Both are in the "LearnPiano" folder on Raj's Claude Artifacts page.

## Status (Dec 2026)
- **Ground-up redesign.** Features are being discussed, and no new code exists yet.
- The old app (LearnPiano: vanilla JS falling-notes trainer, ~7,300 lines) is on the `legacy` branch, for reference only. Don't build on it unless asked. Local copy: `~/code/LearnPiano` on Raj's Mac.

## Decisions so far
- **Learner:** Raj himself, starting near zero. He's the first and main test user. Build for one real learner before generalising.
- **Core experience, all four:** a guided daily riyaz session, theory you can play, songs you love, and ear training/improvising.
- **Setup:** laptop + MIDI keyboard *and* tablet/phone on a piano. Responsive design. Use Web MIDI where it's available and microphone pitch detection as a fallback.
- **Hosting:** public repo, GitHub Pages at rj8228.github.io/Riyaz.
- **Play & Sing mode:** sing while playing chords, taught in 6 stages (chords → on the beat → hum → sing on beat 1 → rhythm → perform). Hands come from MIDI and voice pitch from the mic. Songs move into a key that fits Raj's vocal range.
- **Music sources:** Spotify (Raj has Premium; it's a personal app, so the 5-user dev-mode limit is fine) for the "want to learn" playlist and playing along. Local audio files for practice (loop, slow down, transpose), analysed in the browser with Essentia.js (key, BPM, chords) and Spotify's open-source Basic Pitch (audio → notes). Synced lyrics from LRCLIB. Chords come from a pasted chord sheet or from detection.
- **Songs:** both Hindi and English. Test songs: 2 Hindi + 1 English, picked to be as easy as possible.
- **DJing:** later, but it ties in through the shared theory core (12-note clock = circle of fifths = Camelot wheel, BPM, phrasing). Riyaz gets a Mix lab; a separate DJ app may reuse the core.
- **Design concept** (clickable, 5 screens: Today, Session, Play & Sing, Songs, Mix lab): https://claude.ai/artifact/69oiqfF5W31v6x58TjLDaE

## Vision notes (from Project 4)
- The 12 notes form a cyclic group (Z12): transposition is rotation. This links Riyaz to Galois (Raj's cube/group-theory app) and to a planned DJ app that would share a music-theory core.
- A later product could be an ebook on theory through the keyboard, plus premium lessons.

## Ideas worth keeping from legacy
Chord detection with inversions (~80 shapes), .mid import with an automatic hand split, warmup phases (single notes → broken chords → Alberti bass → progressions), and Learning Mode, which waits for the right note.
