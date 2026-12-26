# Riyaz — project brief

Riyaz (Hindi/Urdu for daily music practice) is an app for teaching yourself piano, from near zero to playing songs, with theory learned hands-on. It's Raj's "Project 4: Self-learning piano app" (Claude doc: https://claude.ai/artifact/HyHyAGvyeJePcXZ4T5UVyN). Planning doc: https://claude.ai/artifact/S4HKgRQV6o8nKYZ2d3JLMq. Both are in the "LearnPiano" folder on Raj's Claude Artifacts page.

## Status (Dec 2026)
- **v1 built (Dec 2026).** Static site, plain ES modules, no build step, hosted on GitHub Pages. Tested with headless Chrome; not yet tried by Raj on real MIDI, mic or ukulele.
- The old app (LearnPiano: vanilla JS falling-notes trainer, ~7,300 lines) is on the `legacy` branch, for reference only. Don't build on it unless asked. Local copy: `~/code/LearnPiano` on Raj's Mac.

## Decisions so far
- **Learner:** Raj himself, starting near zero. He's the first and main test user. Build for one real learner before generalising.
- **Core experience, all four:** a guided daily riyaz session, theory you can play, songs you love, and ear training/improvising.
- **Setup:** laptop + MIDI keyboard *and* tablet/phone on a piano. Responsive design. Use Web MIDI where it's available and microphone pitch detection as a fallback.
- **Hosting:** public repo, GitHub Pages at rj8228.github.io/Riyaz, served from the `gh-pages` branch. Deploy = push `main` to both `main` and `gh-pages` (`git push origin main main:gh-pages`), or switch Pages to `main` in repo Settings → Pages.
- **Play & Sing mode:** sing while playing chords, taught in 6 stages (chords → on the beat → hum → sing on beat 1 → rhythm → perform). Hands come from MIDI and voice pitch from the mic. Songs move into a key that fits Raj's vocal range.
- **Music sources:** Spotify (Raj has Premium; it's a personal app, so the 5-user dev-mode limit is fine) for the "want to learn" playlist and playing along. Local audio files for practice (loop, slow down, transpose), analysed in the browser with Essentia.js (key, BPM, chords) and Spotify's open-source Basic Pitch (audio → notes). Synced lyrics from LRCLIB. Chords come from a pasted chord sheet or from detection.
- **Songs:** both Hindi and English. Test songs: 2 Hindi + 1 English, picked to be as easy as possible.
- **DJing:** later, but it ties in through the shared theory core (12-note clock = circle of fifths = Camelot wheel, BPM, phrasing). Riyaz gets a Mix lab; a separate DJ app may reuse the core.
- **Instruments:** piano, ukulele and voice, sharing songs, the clock, the daily session and the play/strum-and-sing ladder. The ukulele mic judges strum timing, not which chord is held. Instrumental piano is taught as arrangement levels.
- **Design concept** (clickable, 5 screens: Today, Session, Play & Sing, Songs, Mix lab): https://claude.ai/artifact/69oiqfF5W31v6x58TjLDaE

## Code map
- `index.html`, `css/app.css`: shell and styles (dark practice-room look, saffron accent, Space Grotesk + Inter).
- `js/main.js`: hash router (`#/`, `#/session`, `#/path`, `#/lesson/:id`, `#/clock`, `#/play`, `#/songs`, `#/song/:id`, `#/games`, `#/games/:id`, `#/jam`, `#/voice`, `#/uke`, `#/mix`, `#/settings`, `#/book`, `#/piece/:id`, `#/read`), nav per instrument, level chip, device status.
- `js/core/`: `theory.js` (Z12 notes, chords, scales, Camelot), `audio.js` (Web Audio synth, uke pluck, BeatClock), `input.js` (Web MIDI, QWERTY, on-screen, `waitFor`), `mic.js` (YIN pitch, onset detection), `store.js` (localStorage, streak, Leitner reviews), `ui.js` (DOM helper `h`, keyboard, clock, uke diagram, pitch trace), `sheet.js` (ChordPro / chords-over-lyrics, LRCLIB), `spotify.js` (PKCE), `analysis.js` (BPM, key via Krumhansl), `game.js` (XP, levels, daily goal, stars, badges, high scores, weak-spot stats), `fx.js` (confetti, pops, reward sounds), `scope.js` (what to stop when the user leaves a screen: `onLeave`, `whileHere`), `band.js` (synth drums/bass/pad backing band with grooves: pop, ballad, funk, Bollywood 6/8).
- `js/data/`: `lessons.js` (units 1–3, warmups), `songs.js` (built-in songs and the test-song templates), `ukulele.js` (shapes, strum patterns, ladder).
- `js/screens/`: one module per screen; `exercises.js` holds the shared step runners (hear, find, seq, chord, changes, ear).
- Each screen exports `render(view, params)` and returns a cleanup function. Anything that keeps running (clocks, listeners, drones) registers with `onLeave`; long exercises run in the background so `render` returns at once.
- Use `add(view, ...)` from `ui.js` instead of `view.append(...)` when a child can be null: the browser's own `append` prints "null".
- Phones (820px and below): fixed tab bar with a More sheet (`TABS` in `main.js`), and `keyboard()` shows part of its range with Lower/Higher buttons. Key colours: `target` = play now, `next` = coming up, `target2` = second colour (Jam chord tones).

## Hands-free practice (v1.2)
- Raj practises with both hands on a real keyboard (Casio, USB), so **nothing should need a click to move on**. The right notes advance the step; `input.whenPlayed(firstChord, start)` starts anything timed; lessons roll into the next one.
- `js/core/notes.js`: `noteView(kb, events, { per })` draws sheet music and falling notes from one event list (`{ notes, lh, beats, label }`), with remembered show/hide toggles (`settings.notes`). `at(i)` waits on an event, `follow(fn)` moves with a clock.
- `js/core/coach.js`: rule-based live feedback on timing, fingers landing together and quiet fingers.
- `screens/warmup.js` + `LADDER` in `lessons.js`: 8 pieces in a row that get harder. Clefs and noteheads: `js/data/glyphs.js` (Bravura, OFL).

## Classical course (v1.3)
- `books/`: Beyer Op. 101 complete (numbered pieces, finger exercises, scales) and 9 classics as MusicXML; sources and licences in `books/README.md`. The repo is public, so only add public-domain or openly licensed scores, never a modern method book.
- `js/data/book.js`: chapters, pieces and `COURSES` (add a modern-styles course beside `classical`). `js/core/score.js`: `readScore` (own MusicXML reader: repeats, ties, grace notes, teacher part), `stepsOf`, `drawScore` (OpenSheetMusicDisplay in `js/vendor/`).
- Screens: `book.js` (`#/book`), `piece.js` (`#/piece/:id`: right hand, left hand, together, in time), `read.js` (`#/read`, sight-reading trainer, 11 levels).
- **Raj's rule: correct mistakes immediately, so they never become habits.** `js/core/fix.js`: after a wrong note, go back two notes and play that bit cleanly twice (6 tries at most). In time, stop at the end of the bar, fix the bar, restart from it; the same bar twice drops the speed 10%. Used by pieces, lessons, warm-ups and songs; on/off in `settings.notes.fix`. Posture and hand tension are Raj's own job, not the app's.

## Practice screen (v1.4)
- `lane()` in `notes.js`: a white "play now" line above the keys; two bars close in and meet exactly on time (only while a clock runs); notes turn white when hit and red when missed; `say(m, word, kind)` shows Perfect / Early / Late / Missed over the key.
- `piece.js` fits one screen (`.play`): status line, notes-in-a-row counter, progress line with a red tick per slip, sheet music, lane, keys. Every miss goes through `missed()` (key, sound, tick, counter).
- Challenge (`settings.notes.hard`): straight to In time, no lit keys or names, tighter timing, 90% to pass, up to 120% speed. A run of 95%+ raises the speed 10%.
- `level.js` (`#/level`): plays 8-bar openings until one is under 80%, then sets `book.from`, where the course carries on.

## Fingers (v1.6)
- `js/core/fingers.js`: `fingerHand(steps, hand)` sets `n.f` for every note. The book's printed numbers always win; the rest come from a shortest-path search (82% agreement when a third of the printed numbers are hidden). `positions()` splits a piece into hand places.
- In `piece.js`: hands drawn over the keys before the first note and, while the music waits, when a hand moves; numbers on keys and falling notes; "moves soon / moves now" text. Toggle: `settings.notes.fingers`. Hand moves in time: `shifts` in `piece.js` fall with the notes (band, arrow, numbered fingers; drawn in `lane()`), a beat countdown shows above, and the new keys get outlined numbers during the last note before the move. The "Hand moves" step (pieces with 1 to 10 moves) drills three notes either side of each move. MIDI can't tell which finger was used, so fingers are shown, never judged. Lessons, warm-ups and songs don't have this yet.

## Progress (v1.5)
- `js/core/log.js` keeps the diary (`store.diary`): one record per piece per session; ten minutes without a note starts a new session. Screens call `log.hit(msFromBeat?)`, `log.slip(want, played?)` once per slip, and `log.result(pct, tempo)`.
- `js/screens/progress.js` (`#/progress`): latest session against the one before, charts, every session, and each piece's first try and latest. Games, Jam and singing are not in the diary.
- The day streak and monthly minutes (`store.js`) count both daily sessions and the diary.
- Data lives in localStorage of one browser. The window Claude opens on Raj's Mac is a separate browser profile from Raj's own Chrome, so their data differ; move it with Download backup and Restore.
- The app never slows a piece below 70% by itself (`SLOWEST` in `piece.js`): Raj finds slower too slow. The − button still can.

## Fun & fast-learning layer (v1.1)
- Games (`screens/games.js`): Note Rain (falling notes, combos, lives, speeds up every 10 in a row), Chord Rush (60 s, pool = learned chords), Echo (Simon-style, keys go dark from 5 notes), Ear Duel (intervals + major/minor, streaks), Clock Spin (name the triad shape).
- Jam (`screens/jam.js`): band loops a progression, scale keys glow gold and chord tones teal, rotating challenges every 4 bars.
- Flow tempo in Play & Sing (+4 BPM after ≥90%, −4 under 60%), band backing for 4/4 songs, smart loop in Instrumental (loops the 6-note window with most slips), weak spots (missed chords and chord changes) drilled in the daily session's review step.

## Vision notes (from Project 4)
- The 12 notes form a cyclic group (Z12): transposition is rotation. This links Riyaz to Galois (Raj's cube/group-theory app) and to a planned DJ app that would share a music-theory core.
- A later product could be an ebook on theory through the keyboard, plus premium lessons.

## Ideas worth keeping from legacy
Chord detection with inversions (~80 shapes), .mid import with an automatic hand split, warmup phases (single notes → broken chords → Alberti bass → progressions), and Learning Mode, which waits for the right note.
