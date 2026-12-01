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

## Vision notes (from Project 4)
- The 12 notes form a cyclic group (Z12): transposition is rotation. This links Riyaz to Galois (Raj's cube/group-theory app) and to a planned DJ app that would share a music-theory core.
- A later product could be an ebook on theory through the keyboard, plus premium lessons.

## Ideas worth keeping from legacy
Chord detection with inversions (~80 shapes), .mid import with an automatic hand split, warmup phases (single notes → broken chords → Alberti bass → progressions), and Learning Mode, which waits for the right note.
