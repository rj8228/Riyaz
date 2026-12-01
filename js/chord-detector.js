// Chord Detection Utility
class ChordDetector {
    constructor() {
        // Comprehensive chord database with MIDI note patterns
        this.chordDatabase = [
            // Basic Triads
            { name: 'C Major', notes: [60, 64, 67], root: 60, type: 'major' },
            { name: 'C Minor', notes: [60, 63, 67], root: 60, type: 'minor' },
            { name: 'C Diminished', notes: [60, 63, 66], root: 60, type: 'diminished' },
            { name: 'C Augmented', notes: [60, 64, 68], root: 60, type: 'augmented' },

            { name: 'C# Major', notes: [61, 65, 68], root: 61, type: 'major' },
            { name: 'C# Minor', notes: [61, 64, 68], root: 61, type: 'minor' },
            { name: 'C# Diminished', notes: [61, 64, 67], root: 61, type: 'diminished' },

            { name: 'D Major', notes: [62, 66, 69], root: 62, type: 'major' },
            { name: 'D Minor', notes: [62, 65, 69], root: 62, type: 'minor' },
            { name: 'D Diminished', notes: [62, 65, 68], root: 62, type: 'diminished' },

            { name: 'D# Major', notes: [63, 67, 70], root: 63, type: 'major' },
            { name: 'D# Minor', notes: [63, 66, 70], root: 63, type: 'minor' },
            { name: 'D# Diminished', notes: [63, 66, 69], root: 63, type: 'diminished' },

            { name: 'E Major', notes: [64, 68, 71], root: 64, type: 'major' },
            { name: 'E Minor', notes: [64, 67, 71], root: 64, type: 'minor' },
            { name: 'E Diminished', notes: [64, 67, 70], root: 64, type: 'diminished' },

            { name: 'F Major', notes: [65, 69, 72], root: 65, type: 'major' },
            { name: 'F Minor', notes: [65, 68, 72], root: 65, type: 'minor' },
            { name: 'F Diminished', notes: [65, 68, 71], root: 65, type: 'diminished' },

            { name: 'F# Major', notes: [66, 70, 73], root: 66, type: 'major' },
            { name: 'F# Minor', notes: [66, 69, 73], root: 66, type: 'minor' },
            { name: 'F# Diminished', notes: [66, 69, 72], root: 66, type: 'diminished' },

            { name: 'G Major', notes: [67, 71, 74], root: 67, type: 'major' },
            { name: 'G Minor', notes: [67, 70, 74], root: 67, type: 'minor' },
            { name: 'G Diminished', notes: [67, 70, 73], root: 67, type: 'diminished' },

            { name: 'G# Major', notes: [68, 72, 75], root: 68, type: 'major' },
            { name: 'G# Minor', notes: [68, 71, 75], root: 68, type: 'minor' },
            { name: 'G# Diminished', notes: [68, 71, 74], root: 68, type: 'diminished' },

            { name: 'A Major', notes: [69, 73, 76], root: 69, type: 'major' },
            { name: 'A Minor', notes: [69, 72, 76], root: 69, type: 'minor' },
            { name: 'A Diminished', notes: [69, 72, 75], root: 69, type: 'diminished' },

            { name: 'A# Major', notes: [70, 74, 77], root: 70, type: 'major' },
            { name: 'A# Minor', notes: [70, 73, 77], root: 70, type: 'minor' },
            { name: 'A# Diminished', notes: [70, 73, 76], root: 70, type: 'diminished' },

            { name: 'B Major', notes: [71, 75, 78], root: 71, type: 'major' },
            { name: 'B Minor', notes: [71, 74, 78], root: 71, type: 'minor' },
            { name: 'B Diminished', notes: [71, 74, 77], root: 71, type: 'diminished' },

            // 7th Chords
            { name: 'C7', notes: [60, 64, 67, 70], root: 60, type: 'dominant7' },
            { name: 'Cm7', notes: [60, 63, 67, 70], root: 60, type: 'minor7' },
            { name: 'Cmaj7', notes: [60, 64, 67, 71], root: 60, type: 'major7' },
            { name: 'Cdim7', notes: [60, 63, 66, 69], root: 60, type: 'diminished7' },

            { name: 'D7', notes: [62, 66, 69, 72], root: 62, type: 'dominant7' },
            { name: 'Dm7', notes: [62, 65, 69, 72], root: 62, type: 'minor7' },
            { name: 'Dmaj7', notes: [62, 66, 69, 73], root: 62, type: 'major7' },

            { name: 'E7', notes: [64, 68, 71, 74], root: 64, type: 'dominant7' },
            { name: 'Em7', notes: [64, 67, 71, 74], root: 64, type: 'minor7' },
            { name: 'Emaj7', notes: [64, 68, 71, 75], root: 64, type: 'major7' },

            { name: 'F7', notes: [65, 69, 72, 75], root: 65, type: 'dominant7' },
            { name: 'Fm7', notes: [65, 68, 72, 75], root: 65, type: 'minor7' },
            { name: 'Fmaj7', notes: [65, 69, 72, 76], root: 65, type: 'major7' },

            { name: 'G7', notes: [67, 71, 74, 77], root: 67, type: 'dominant7' },
            { name: 'Gm7', notes: [67, 70, 74, 77], root: 67, type: 'minor7' },
            { name: 'Gmaj7', notes: [67, 71, 74, 78], root: 67, type: 'major7' },

            { name: 'A7', notes: [69, 73, 76, 79], root: 69, type: 'dominant7' },
            { name: 'Am7', notes: [69, 72, 76, 79], root: 69, type: 'minor7' },
            { name: 'Amaj7', notes: [69, 73, 76, 80], root: 69, type: 'major7' },

            { name: 'B7', notes: [71, 75, 78, 81], root: 71, type: 'dominant7' },
            { name: 'Bm7', notes: [71, 74, 78, 81], root: 71, type: 'minor7' },
            { name: 'Bmaj7', notes: [71, 75, 78, 82], root: 71, type: 'major7' },

            // Suspended Chords
            { name: 'Csus2', notes: [60, 62, 67], root: 60, type: 'sus2' },
            { name: 'Csus4', notes: [60, 65, 67], root: 60, type: 'sus4' },
            { name: 'Dsus2', notes: [62, 64, 69], root: 62, type: 'sus2' },
            { name: 'Dsus4', notes: [62, 67, 69], root: 62, type: 'sus4' },
            { name: 'Esus4', notes: [64, 69, 71], root: 64, type: 'sus4' },
            { name: 'Fsus2', notes: [65, 67, 72], root: 65, type: 'sus2' },
            { name: 'Fsus4', notes: [65, 70, 72], root: 65, type: 'sus4' },
            { name: 'Gsus4', notes: [67, 72, 74], root: 67, type: 'sus4' },
            { name: 'Asus2', notes: [69, 71, 76], root: 69, type: 'sus2' },
            { name: 'Asus4', notes: [69, 74, 76], root: 69, type: 'sus4' },
            { name: 'Bsus4', notes: [71, 76, 78], root: 71, type: 'sus4' },

            // Added Tone Chords
            { name: 'C6', notes: [60, 64, 67, 69], root: 60, type: '6' },
            { name: 'Cm6', notes: [60, 63, 67, 69], root: 60, type: 'minor6' },
            { name: 'D6', notes: [62, 66, 69, 71], root: 62, type: '6' },
            { name: 'E6', notes: [64, 68, 71, 73], root: 64, type: '6' },
            { name: 'F6', notes: [65, 69, 72, 74], root: 65, type: '6' },
            { name: 'G6', notes: [67, 71, 74, 76], root: 67, type: '6' },
            { name: 'A6', notes: [69, 73, 76, 78], root: 69, type: '6' },
            { name: 'B6', notes: [71, 75, 78, 80], root: 71, type: '6' }
        ];
    }

    // Normalize notes to a single octave (0-11)
    normalizeNotes(notes) {
        return notes.map(note => note % 12).sort((a, b) => a - b);
    }

    // Get all chord variations for a given root note
    getChordsForRoot(rootNote) {
        const rootNormalized = rootNote % 12;
        return this.chordDatabase.filter(chord => chord.root % 12 === rootNormalized);
    }

    // Detect chord from a set of pressed notes
    detectChord(pressedNotes) {
        if (!pressedNotes || pressedNotes.length < 3) {
            return null; // Need at least 3 notes for a chord
        }

        const sortedNotes = [...pressedNotes].sort((a, b) => a - b);
        const normalizedNotes = this.normalizeNotes(sortedNotes);

        // Try to match against chord database
        for (const chord of this.chordDatabase) {
            if (this.notesMatchChord(sortedNotes, chord.notes)) {
                return chord;
            }
        }

        // Try inversions - check if notes match a chord in different octaves
        for (const chord of this.chordDatabase) {
            if (this.notesMatchChordInversions(sortedNotes, chord.notes)) {
                return chord;
            }
        }

        return null; // No chord detected
    }

    // Check if pressed notes exactly match a chord (allowing octave variations)
    notesMatchChord(pressedNotes, chordNotes) {
        if (pressedNotes.length !== chordNotes.length) {
            return false;
        }

        // Check if all chord notes are present (allowing octave variations)
        for (const chordNote of chordNotes) {
            const normalizedChordNote = chordNote % 12;
            const found = pressedNotes.some(pressedNote =>
                (pressedNote % 12) === normalizedChordNote
            );
            if (!found) {
                return false;
            }
        }

        return true;
    }

    // Check for chord inversions (notes spread across octaves)
    notesMatchChordInversions(pressedNotes, chordNotes) {
        if (pressedNotes.length !== chordNotes.length) {
            return false;
        }

        // Create normalized versions
        const normalizedPressed = this.normalizeNotes(pressedNotes);
        const normalizedChord = this.normalizeNotes(chordNotes);

        // Check if the normalized note sets match
        if (normalizedPressed.length !== normalizedChord.length) {
            return false;
        }

        for (let i = 0; i < normalizedPressed.length; i++) {
            if (normalizedPressed[i] !== normalizedChord[i]) {
                return false;
            }
        }

        return true;
    }

    // Get chord name from MIDI notes
    getChordName(pressedNotes) {
        const chord = this.detectChord(pressedNotes);
        return chord ? chord.name : null;
    }

    // Get chord info (name, type, root)
    getChordInfo(pressedNotes) {
        const chord = this.detectChord(pressedNotes);
        if (!chord) return null;

        return {
            name: chord.name,
            type: chord.type,
            root: chord.root,
            notes: chord.notes
        };
    }

    // Check if a set of notes forms any chord
    isChord(pressedNotes) {
        return this.detectChord(pressedNotes) !== null;
    }
}

// Export for use in other modules
window.ChordDetector = ChordDetector;
