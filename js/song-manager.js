// Song Manager - Manages song data and library
class SongManager {
    constructor() {
        this.songs = [];
        this.currentSong = null;
        this.loadBuiltInSongs();
    }

    // Load built-in songs
    loadBuiltInSongs() {
        // Dynamic timing variables
        const initialOffset = 3.0; // 3-second initial offset
        const noteDuration = 0.5; // Base note duration in seconds
        const restDuration = 0.0; // No rest between notes for continuous play

        // Helper function to create note timing
        const createNote = (note, step, duration = noteDuration, hand = 'right') => ({
            note: note,
            time: initialOffset + (step * noteDuration),
            duration: duration,
            hand: hand
        });

        this.songs = [
            // Beginner Songs
            {
                id: 'twinkle',
                title: 'Twinkle Twinkle Little Star',
                difficulty: 'beginner',
                bpm: 120,
                notes: [
                    // Twinkle twinkle little star (steps 0-6)
                    createNote(60, 0),   // C - first C at start
                    createNote(60, 1),   // C - second C immediately after
                    createNote(67, 2),   // G
                    createNote(67, 3),   // G
                    createNote(69, 4),   // A
                    createNote(69, 5),   // A
                    createNote(67, 6, 1.0),   // G (held longer)

                    // How I wonder what you are (steps 8-13)
                    createNote(65, 8),   // F
                    createNote(65, 9),   // F
                    createNote(64, 10),  // E
                    createNote(64, 11),  // E
                    createNote(62, 12),  // D
                    createNote(62, 13),  // D
                    createNote(60, 14, 1.0),  // C (held longer)

                    // Up above the world so high (steps 16-21)
                    createNote(67, 16),  // G
                    createNote(67, 17),  // G
                    createNote(65, 18),  // F
                    createNote(65, 19),  // F
                    createNote(64, 20),  // E
                    createNote(64, 21),  // E
                    createNote(62, 22, 1.0)   // D (held longer)
                ]
            },
            {
                id: 'mary',
                title: 'Mary Had a Little Lamb',
                difficulty: 'beginner',
                bpm: 120,
                notes: [
                    // Mary had a little lamb (steps 0-6)
                    createNote(64, 0),   // E
                    createNote(62, 1),   // D
                    createNote(60, 2),   // C
                    createNote(62, 3),   // D
                    createNote(64, 4),   // E
                    createNote(64, 5),   // E
                    createNote(64, 6, 1.0),   // E (held longer)

                    // Little lamb little lamb (steps 8-10)
                    createNote(62, 8),   // D
                    createNote(62, 9),   // D
                    createNote(62, 10, 1.0),  // D (held longer)

                    // Mary had a little lamb (steps 12-14)
                    createNote(64, 12),  // E
                    createNote(67, 13),  // G
                    createNote(67, 14, 1.0)   // G (held longer)
                ]
            },
            {
                id: 'hot-cross-buns',
                title: 'Hot Cross Buns',
                difficulty: 'beginner',
                bpm: 100,
                notes: [
                    // Hot cross buns (steps 0-2)
                    createNote(64, 0),   // E
                    createNote(62, 1),   // D
                    createNote(60, 2, 1.0),   // C (held longer)

                    // Hot cross buns (steps 4-6)
                    createNote(64, 4),   // E
                    createNote(62, 5),   // D
                    createNote(60, 6, 1.0),   // C (held longer)

                    // One a penny two a penny (steps 8-15, faster rhythm)
                    createNote(60, 8, 0.25),   // C
                    createNote(60, 8.5, 0.25), // C
                    createNote(60, 9, 0.25),   // C
                    createNote(60, 9.5, 0.25), // C
                    createNote(62, 10, 0.25),  // D
                    createNote(62, 10.5, 0.25), // D
                    createNote(62, 11, 0.25),  // D
                    createNote(62, 11.5, 0.25), // D

                    // Hot cross buns (steps 12-14)
                    createNote(64, 12),  // E
                    createNote(62, 13),  // D
                    createNote(60, 14, 1.0)   // C (held longer)
                ]
            },
            
            // Intermediate Songs
            {
                id: 'ode-to-joy',
                title: 'Ode to Joy (Beethoven)',
                difficulty: 'intermediate',
                bpm: 120,
                notes: [
                    // First phrase (steps 0-7)
                    createNote(64, 0),   // E
                    createNote(64, 1),   // E
                    createNote(65, 2),   // F
                    createNote(67, 3),   // G
                    createNote(67, 4),   // G
                    createNote(65, 5),   // F
                    createNote(64, 6),   // E
                    createNote(62, 7),   // D

                    // Second phrase (steps 8-13)
                    createNote(60, 8),   // C
                    createNote(60, 9),   // C
                    createNote(62, 10),  // D
                    createNote(64, 11),  // E
                    createNote(64, 12, 0.75),  // E (shorter)
                    createNote(62, 12.75, 0.25), // D (shorter)
                    createNote(62, 13, 1.0),   // D (held longer)

                    // Bass notes (left hand)
                    createNote(48, 0, 1.0, 'left'),    // C
                    createNote(55, 4, 1.0, 'left'),    // G
                    createNote(48, 8, 1.0, 'left'),    // C
                    createNote(50, 12, 1.0, 'left')    // D
                ]
            },
            {
                id: 'jingle-bells',
                title: 'Jingle Bells',
                difficulty: 'intermediate',
                bpm: 140,
                notes: [
                    // Jingle bells jingle bells (steps 0-5)
                    createNote(64, 0),   // E
                    createNote(64, 1),   // E
                    createNote(64, 2, 1.0),   // E (held longer)

                    // Jingle all the way (steps 4-9)
                    createNote(64, 4),   // E
                    createNote(64, 5),   // E
                    createNote(64, 6, 1.0),   // E (held longer)

                    // Oh what fun it is to ride (steps 8-13)
                    createNote(64, 8),   // E
                    createNote(67, 9),   // G
                    createNote(60, 10),  // C
                    createNote(62, 11),  // D
                    createNote(64, 12, 2.0)   // E (held much longer)
                ]
            },

            // Advanced Songs
            {
                id: 'fur-elise',
                title: 'Für Elise (Beethoven) - Intro',
                difficulty: 'advanced',
                bpm: 100,
                notes: [
                    // Famous Für Elise motif (steps 0-7, faster rhythm)
                    createNote(76, 0, 0.25),   // E
                    createNote(75, 0.5, 0.25), // D#
                    createNote(76, 1, 0.25),   // E
                    createNote(75, 1.5, 0.25), // D#
                    createNote(76, 2, 0.25),   // E
                    createNote(71, 2.5, 0.25), // B
                    createNote(74, 3, 0.25),   // D
                    createNote(72, 3.5, 0.25), // C
                    createNote(69, 4, 0.5)      // A (held)
                ]
            }
        ];
    }

    // Get all songs
    getAllSongs() {
        return this.songs;
    }

    // Get songs by difficulty
    getSongsByDifficulty(difficulty) {
        return this.songs.filter(song => song.difficulty === difficulty);
    }

    // Get song by ID
    getSongById(id) {
        return this.songs.find(song => song.id === id);
    }

    // Set current song
    setCurrentSong(id) {
        this.currentSong = this.getSongById(id);
        return this.currentSong;
    }

    // Get current song
    getCurrentSong() {
        return this.currentSong;
    }

    // Add custom song
    addSong(songData) {
        // Validate song data
        if (!songData.id || !songData.title || !songData.notes) {
            throw new Error('Invalid song data');
        }

        // Check for duplicate ID
        if (this.getSongById(songData.id)) {
            throw new Error('Song with this ID already exists');
        }

        this.songs.push(songData);
        return true;
    }

    // Get imported songs only
    getImportedSongs() {
        return this.songs.filter(song => song.source === 'midi-import');
    }

    // Get built-in songs only
    getBuiltInSongs() {
        return this.songs.filter(song => !song.source || song.source !== 'midi-import');
    }

    // Remove imported song
    removeImportedSong(songId) {
        const song = this.getSongById(songId);
        if (!song || song.source !== 'midi-import') {
            throw new Error('Can only remove imported songs');
        }

        this.songs = this.songs.filter(s => s.id !== songId);

        // Save changes
        this.saveToLocalStorage();
        return true;
    }

    // Export song to JSON
    exportSong(songId) {
        const song = this.getSongById(songId);
        if (!song) return null;
        return JSON.stringify(song, null, 2);
    }

    // Import song from JSON
    importSong(jsonString) {
        try {
            const songData = JSON.parse(jsonString);
            this.addSong(songData);
            return true;
        } catch (error) {
            console.error('Failed to import song:', error);
            return false;
        }
    }

    // Save to localStorage
    saveToLocalStorage() {
        try {
            localStorage.setItem('pianoLearningApp_songs', JSON.stringify(this.songs));
            return true;
        } catch (error) {
            console.error('Failed to save songs:', error);
            return false;
        }
    }

    // Load from localStorage
    loadFromLocalStorage() {
        try {
            const stored = localStorage.getItem('pianoLearningApp_songs');
            if (stored) {
                this.songs = JSON.parse(stored);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to load songs:', error);
            return false;
        }
    }
}

// Export for use in other modules
window.SongManager = SongManager;
