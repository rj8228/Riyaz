// MIDI Manager - Handles MIDI file parsing and conversion
class MIDIManager {
    constructor(songManager) {
        this.songManager = songManager;
        this.isProcessing = false;
    }

    // Parse MIDI file and convert to song format
    async parseMIDIFile(file) {
        try {
            const midi = await Midi.fromUrl(URL.createObjectURL(file));
            const song = this.convertMIDIToSong(midi, file.name);
            return song;
        } catch (error) {
            throw new Error(`Failed to parse MIDI file: ${error.message}`);
        }
    }

    // Convert MIDI data to app's song format
    convertMIDIToSong(midiData, filename) {
        // Extract tempo from MIDI file
        const tempo = midiData.header.tempos.length > 0 ? midiData.header.tempos[0].bpm : 120;
        const bpm = Math.round(tempo);

        // Process tracks and combine into notes
        const allNotes = this.processMIDITracks(midiData);

        // Sort notes by time
        allNotes.sort((a, b) => a.time - b.time);

        // Convert to app format with timing adjustments
        const notes = this.convertToAppFormat(allNotes);

        // Generate song ID from filename
        const songId = this.generateSongId(filename);

        // Determine difficulty based on note characteristics
        const difficulty = this.determineDifficulty(notes, bpm);

        // Create song title from filename
        const title = this.formatSongTitle(filename);

        return {
            id: songId,
            title: title,
            difficulty: difficulty,
            bpm: Math.max(60, Math.min(200, bpm)), // Clamp BPM to reasonable range
            notes: notes,
            source: 'midi-import',
            originalFilename: filename
        };
    }

    // Process MIDI tracks and extract note events
    processMIDITracks(midiData) {
        const allNotes = [];

        // Use the @tonejs/midi API to get notes
        midiData.tracks.forEach(track => {
            track.notes.forEach(note => {
                allNotes.push({
                    noteNumber: note.midi,
                    startTime: note.time,
                    duration: note.duration,
                    velocity: note.velocity,
                    channel: track.channel || 0
                });
            });
        });

        return allNotes;
    }

    // Convert MIDI notes to app format
    convertToAppFormat(midiNotes) {
        const notes = [];
        const initialOffset = 3.0; // 3-second initial offset like built-in songs
        const defaultNoteDuration = 0.5; // Default duration for very short notes

        for (const midiNote of midiNotes) {
            // Time is already in seconds with @tonejs/midi
            const startTimeInSeconds = midiNote.startTime;
            const durationInSeconds = Math.max(midiNote.duration, defaultNoteDuration);

            // Determine hand based on note range and channel
            const hand = this.determineHand(midiNote.noteNumber, midiNote.channel);

            notes.push({
                note: midiNote.noteNumber,
                time: initialOffset + startTimeInSeconds,
                duration: durationInSeconds,
                hand: hand
            });
        }

        return notes;
    }

    // Determine which hand should play the note
    determineHand(noteNumber, channel) {
        // Simple heuristic: lower notes = left hand, higher notes = right hand
        // C4 (60) is the dividing line
        return noteNumber < 60 ? 'left' : 'right';
    }

    // Generate unique song ID from filename
    generateSongId(filename) {
        const baseName = filename.replace(/\.mid$/i, '').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
        const timestamp = Date.now();
        return `midi_${baseName}_${timestamp}`;
    }

    // Format song title from filename
    formatSongTitle(filename) {
        return filename.replace(/\.mid$/i, '').replace(/[_-]/g, ' ');
    }

    // Determine difficulty based on song characteristics
    determineDifficulty(notes, bpm) {
        if (notes.length === 0) return 'beginner';

        // Analyze note characteristics
        const noteRange = this.calculateNoteRange(notes);
        const avgNoteDensity = this.calculateNoteDensity(notes);
        const rhythmComplexity = this.calculateRhythmComplexity(notes);

        // Scoring system
        let difficultyScore = 0;

        // Note range (wider range = harder)
        if (noteRange > 24) difficultyScore += 2; // More than 2 octaves
        else if (noteRange > 12) difficultyScore += 1; // More than 1 octave

        // Tempo (faster = harder)
        if (bpm > 140) difficultyScore += 2;
        else if (bpm > 100) difficultyScore += 1;

        // Note density (more notes per second = harder)
        if (avgNoteDensity > 3) difficultyScore += 2;
        else if (avgNoteDensity > 1.5) difficultyScore += 1;

        // Rhythm complexity (varying note lengths = harder)
        if (rhythmComplexity > 0.7) difficultyScore += 1;

        // Determine difficulty level
        if (difficultyScore >= 4) return 'advanced';
        if (difficultyScore >= 2) return 'intermediate';
        return 'beginner';
    }

    // Calculate the range of notes used
    calculateNoteRange(notes) {
        if (notes.length === 0) return 0;
        const noteNumbers = notes.map(n => n.note);
        return Math.max(...noteNumbers) - Math.min(...noteNumbers);
    }

    // Calculate average notes per second
    calculateNoteDensity(notes) {
        if (notes.length === 0) return 0;
        const totalDuration = Math.max(...notes.map(n => n.time + n.duration)) - Math.min(...notes.map(n => n.time));
        return totalDuration > 0 ? notes.length / totalDuration : 0;
    }

    // Calculate rhythm complexity (0-1, higher = more complex)
    calculateRhythmComplexity(notes) {
        if (notes.length < 2) return 0;

        const durations = notes.map(n => n.duration);
        const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
        const variance = durations.reduce((acc, duration) => acc + Math.pow(duration - avgDuration, 2), 0) / durations.length;
        const stdDev = Math.sqrt(variance);

        // Normalize to 0-1 scale
        return Math.min(stdDev / avgDuration, 1);
    }

    // Validate MIDI file before processing
    validateMIDIFile(file) {
        // Check file extension
        if (!file.name.toLowerCase().endsWith('.mid') && !file.name.toLowerCase().endsWith('.midi')) {
            throw new Error('Please select a valid MIDI file (.mid or .midi)');
        }

        // Check file size (limit to 10MB)
        if (file.size > 10 * 1024 * 1024) {
            throw new Error('MIDI file is too large (max 10MB)');
        }

        return true;
    }

    // Import MIDI file and add to song library
    async importMIDIFile(file) {
        try {
            this.validateMIDIFile(file);

            this.isProcessing = true;
            const song = await this.parseMIDIFile(file);

            // Add to song manager
            this.songManager.addSong(song);

            // Save to localStorage
            this.songManager.saveToLocalStorage();

            this.isProcessing = false;
            return song;

        } catch (error) {
            this.isProcessing = false;
            throw error;
        }
    }
}

// Export for use in other modules
window.MIDIManager = MIDIManager;
