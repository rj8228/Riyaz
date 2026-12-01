// Song Player - Handles full song audio playback using audioSynth
class SongPlayer {
    constructor(audioSynth) {
        this.audioSynth = audioSynth;
        this.currentSong = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.currentNoteIndex = 0;
        this.playbackTimeouts = [];
        this.onPlaybackStateChange = null; // Callback for UI updates
        this.playbackSpeed = 1.0;
        this.startTime = 0;
        this.isListeningMode = false; // Special mode for song listening
        this.timingOffset = 0; // Offset to add to note timing (for sync with falling notes)
    }

    // Load a song for playback
    loadSong(song, listeningMode = false) {
        this.stop(); // Stop any current playback
        this.currentSong = song;
        this.currentNoteIndex = 0;
        this.isPlaying = false;
        this.isPaused = false;
        this.isListeningMode = listeningMode;
    }

    // Start playback
    play(sharedStartTime = null) {
        if (!this.currentSong || this.isPlaying) return;

        this.isPlaying = true;
        this.isPaused = false;
        this.currentNoteIndex = 0;
        this.startTime = sharedStartTime || performance.now();

        this.notifyStateChange('playing');
        this.scheduleNotes();
    }

    // Pause playback
    pause() {
        if (!this.isPlaying) return;

        this.isPlaying = false;
        this.isPaused = true;

        // Clear all scheduled timeouts
        this.playbackTimeouts.forEach(timeout => clearTimeout(timeout));
        this.playbackTimeouts = [];

        // Stop any currently playing notes
        this.audioSynth.stopAllNotes();

        this.notifyStateChange('paused');
    }

    // Stop playback
    stop() {
        this.isPlaying = false;
        this.isPaused = false;
        this.currentNoteIndex = 0;

        // Clear all scheduled timeouts
        this.playbackTimeouts.forEach(timeout => clearTimeout(timeout));
        this.playbackTimeouts = [];

        // Stop any currently playing notes
        this.audioSynth.stopAllNotes();

        this.notifyStateChange('stopped');
    }

    // Schedule notes for playback using setTimeout and audioSynth.playNote
    scheduleNotes() {
        if (!this.currentSong || !this.isPlaying) return;

        const notes = this.currentSong.notes;

        // Clear any existing timeouts
        this.playbackTimeouts.forEach(timeout => clearTimeout(timeout));
        this.playbackTimeouts = [];

        // Schedule each note
        for (let i = this.currentNoteIndex; i < notes.length; i++) {
            const note = notes[i];
            // Use timing offset for synchronization with falling notes
            // timingOffset already accounts for any delays added to falling notes
            const noteStartTime = (note.time + this.timingOffset) / this.playbackSpeed;
            const noteDuration = Math.max(note.duration / this.playbackSpeed, 0.2); // Minimum 200ms for better listening

            // Calculate delay from start
            const delay = noteStartTime * 1000;

            if (delay >= 0) {
                const noteTimeout = setTimeout(() => {
                    if (this.isPlaying) {
                        // Use audioSynth.playNote for consistent quality and volume control
                        this.audioSynth.playNote(note.note, 80, noteDuration); // Velocity 80 for good listening volume
                    }
                }, delay);

                this.playbackTimeouts.push(noteTimeout);
            }
        }

        // Schedule playback end
        const totalDuration = Math.max(...notes.map(n => n.time + n.duration));
        const endDelay = (totalDuration / this.playbackSpeed) * 1000;

        const endTimeout = setTimeout(() => {
            this.stop();
        }, endDelay);

        this.playbackTimeouts.push(endTimeout);
    }

    // Set playback speed
    setSpeed(speed) {
        const wasPlaying = this.isPlaying;
        if (wasPlaying) {
            this.pause();
        }

        this.playbackSpeed = Math.max(0.25, Math.min(4.0, speed)); // Clamp between 0.25x and 4.0x

        if (wasPlaying) {
            this.play();
        }
    }

    // Get current playback position (0-1)
    getPlaybackProgress() {
        if (!this.currentSong || !this.isPlaying) return 0;

        const currentTime = performance.now();
        const totalDuration = Math.max(...this.currentSong.notes.map(n => n.time + n.duration));
        const elapsed = (currentTime - this.playbackStartTime) / 1000 * this.playbackSpeed;

        return Math.min(elapsed / totalDuration, 1);
    }

    // Seek to position (0-1)
    seekTo(position) {
        // For now, just restart from beginning
        // More complex seeking would require rescheduling all notes
        this.stop();
        // Could implement seeking by adjusting currentNoteIndex and rescheduling
    }

    // Get playback status
    getStatus() {
        return {
            isPlaying: this.isPlaying,
            isPaused: this.isPaused,
            currentSong: this.currentSong,
            playbackSpeed: this.playbackSpeed,
            progress: this.getPlaybackProgress()
        };
    }

    // Set callback for state changes
    setStateChangeCallback(callback) {
        this.onPlaybackStateChange = callback;
    }

    // Notify UI of state changes
    notifyStateChange(state) {
        if (this.onPlaybackStateChange) {
            this.onPlaybackStateChange(state, this.getStatus());
        }
    }

    // Update volume for currently playing notes (called when volume slider changes)
    updateVolume(newVolume) {
        // Store the new volume for future notes
        this.currentVolume = newVolume;

        // For active notes, we can't change their volume since they're already scheduled
        // The volume will be applied to new notes played after this change
        // This is a limitation of the current Web Audio scheduling approach
    }

    // Clean up on page unload
    destroy() {
        this.stop();
        this.onPlaybackStateChange = null;
    }
}

// Export for use in other modules
window.SongPlayer = SongPlayer;
