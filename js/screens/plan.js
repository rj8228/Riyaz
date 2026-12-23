// Builds today's session plan for the current instrument.
import * as store from '../core/store.js';
import { nextLesson, WARMUPS, lessonById, lessonNumber } from '../data/lessons.js';
import { BUILT_IN } from '../data/songs.js';

export function unlockedSongs() {
  const done = store.get().lessonsDone;
  return [...store.get().songs, ...BUILT_IN].map((s) => {
    const todo = (s.needs || []).find((n) => !done[n]);
    return { ...s, ready: !todo, after: todo ? `After lesson ${lessonNumber(todo)}` : '' };
  });
}

export function todaysPlan() {
  const s = store.get();
  const inst = s.instrument;
  const done = s.lessonsDone;
  const lesson = nextLesson(done);
  const nDone = Object.keys(done).length;
  const warm = WARMUPS[Math.min(WARMUPS.length - 1, Math.floor(nDone / 3))];
  const due = store.dueReviews().slice(0, 3);
  const song = unlockedSongs().find((x) => x.ready && (x.loop || x.chords)) || BUILT_IN[0];
  const songChords = (song.loop || song.chords || ['C', 'G']).slice(0, 4);
  if (inst === 'uke')
    return {
      title: 'Strum steady, then sing over it',
      steps: [
        { kind: 'uke-warm', name: 'Warmup', mins: 2, desc: 'Down-strums on the beat with the click' },
        { kind: 'uke-change', name: 'Learn', mins: 4, desc: `Chord changes: ${songChords.join(' → ')}`, chords: songChords },
        { kind: 'uke-sing', name: 'Strum & sing', mins: 5, desc: `${song.title}, the next stage of the ladder`, song },
        { kind: 'voice-match', name: 'Ear', mins: 2, desc: 'Hear a note, sing it back' },
        { kind: 'review', name: 'Review', mins: 2, desc: due.length ? due.map((d) => d.label).join(', ') : 'Nothing due: a free strum', due },
      ],
    };
  if (inst === 'voice')
    return {
      title: 'Warm up, match pitch, sing a scale',
      steps: [
        { kind: 'voice-hold', name: 'Warmup', mins: 2, desc: 'Hold one comfortable note steady' },
        { kind: 'voice-match', name: 'Pitch match', mins: 4, desc: 'Hear a note, sing it back' },
        { kind: 'voice-sargam', name: 'Sargam', mins: 4, desc: 'Sa Re Ga Ma Pa, up and down' },
        { kind: 'voice-interval', name: 'Intervals', mins: 3, desc: 'Sing a 3rd and a 5th above' },
        { kind: 'review', name: 'Review', mins: 2, desc: due.length ? due.map((d) => d.label).join(', ') : 'Nothing due', due },
      ],
    };
  return {
    title: lesson.title,
    steps: [
      { kind: 'warmup', name: 'Warmup', mins: 2, desc: warm.title, warm },
      { kind: 'lesson', name: 'Learn', mins: 4, desc: lesson.title, lesson },
      { kind: 'changes', name: 'Play & sing', mins: 5, desc: `${song.title}: chords ${songChords.join(' · ')} on the beat`, song, chords: songChords },
      { kind: 'ear', name: 'Ear', mins: 2, desc: 'Hear a phrase, play it back' },
      { kind: 'review', name: 'Review', mins: 2, desc: due.length ? due.map((d) => d.label).join(', ') : 'Nothing due: a free C-position phrase', due },
    ],
  };
}
export { lessonById };
