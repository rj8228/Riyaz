// Simple Audio Synthesizer for keyboard fallback
class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.activeNotes = new Map(); // note -> oscillator/envelope data
        this.isEnabled = false;

        // Audio parameters
        this.attack = 0.01;  // Attack time in seconds
        this.decay = 0.1;    // Decay time
        this.sustain = 0.3;  // Sustain level (0-1)
        this.release = 0.3;  // Release time
        this.volume = 0.3;   // Master volume
        this.maxPolyphony = 8; // Maximum simultaneous notes to prevent static

        this.initialize();
    }

    async initialize() {
        try {
            // Create audio context
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Resume context if suspended (required by some browsers)
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            this.isEnabled = true;
            console.log('Audio synthesizer initialized');
        } catch (error) {
            console.warn('Web Audio API not supported:', error);
            this.isEnabled = false;
        }
    }

    // Convert MIDI note to frequency
    midiToFrequency(midiNote) {
        return 440 * Math.pow(2, (midiNote - 69) / 12);
    }

    // Play a note
    playNote(midiNote, velocity = 100, duration = null) {
        if (!this.isEnabled || !this.audioContext) return;

        // Stop any existing note with the same MIDI number
        this.stopNote(midiNote);

        // Enforce polyphony limit - stop oldest note if at limit
        if (this.activeNotes.size >= this.maxPolyphony) {
            // Find the oldest note to stop
            let oldestNote = null;
            let oldestTime = Infinity;
            for (const [note, data] of this.activeNotes) {
                if (data.startTime < oldestTime) {
                    oldestTime = data.startTime;
                    oldestNote = note;
                }
            }
            if (oldestNote !== null) {
                this.stopNote(oldestNote);
            }
        }

        const frequency = this.midiToFrequency(midiNote);
        const velocityNormalized = velocity / 127; // Normalize velocity to 0-1

        // Create oscillator
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        // Configure oscillator (piano-like sound)
        oscillator.type = 'triangle'; // Triangle wave for piano-like tone
        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

        // Add some harmonics for richer sound
        const harmonics = [
            { freq: frequency * 2, gain: 0.3 },
            { freq: frequency * 3, gain: 0.1 },
            { freq: frequency * 4, gain: 0.05 }
        ];

        const harmonicOscillators = [];
        const harmonicGains = [];

        harmonics.forEach(harmonic => {
            const harmOsc = this.audioContext.createOscillator();
            const harmGain = this.audioContext.createGain();

            harmOsc.type = 'sine';
            harmOsc.frequency.setValueAtTime(harmonic.freq, this.audioContext.currentTime);
            harmGain.gain.setValueAtTime(harmonic.gain * velocityNormalized * this.volume, this.audioContext.currentTime);

            harmOsc.connect(harmGain);
            harmGain.connect(this.audioContext.destination);

            harmonicOscillators.push(harmOsc);
            harmonicGains.push(harmGain);
        });

        // Configure envelope for main oscillator
        const now = this.audioContext.currentTime;
        const attackEnd = now + this.attack;
        const decayEnd = attackEnd + this.decay;

        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(velocityNormalized * this.volume, attackEnd);
        gainNode.gain.exponentialRampToValueAtTime(this.sustain * velocityNormalized * this.volume, decayEnd);

        // Connect and start
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.start(now);
        harmonicOscillators.forEach(osc => osc.start(now));

        // Schedule automatic stop if duration is specified
        let stopTimeout = null;
        if (duration && duration > 0) {
            stopTimeout = setTimeout(() => {
                this.stopNote(midiNote);
            }, duration * 1000);
        }

        // Store note data for later release
        this.activeNotes.set(midiNote, {
            oscillator: oscillator,
            gainNode: gainNode,
            harmonics: harmonicOscillators,
            harmonicGains: harmonicGains,
            startTime: now,
            velocity: velocityNormalized,
            stopTimeout: stopTimeout
        });
    }

    // Stop a note
    stopNote(midiNote) {
        if (!this.isEnabled || !this.activeNotes.has(midiNote)) return;

        const noteData = this.activeNotes.get(midiNote);

        // Clear any scheduled stop timeout
        if (noteData.stopTimeout) {
            clearTimeout(noteData.stopTimeout);
        }

        const now = this.audioContext.currentTime;
        const releaseEnd = now + this.release;

        // Apply release envelope
        noteData.gainNode.gain.cancelScheduledValues(now);
        noteData.gainNode.gain.setValueAtTime(noteData.gainNode.gain.value, now);
        noteData.gainNode.gain.exponentialRampToValueAtTime(0.001, releaseEnd);

        // Stop harmonics
        noteData.harmonicGains.forEach(gain => {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.exponentialRampToValueAtTime(0.001, releaseEnd);
        });

        // Schedule oscillator stop and cleanup
        const stopTime = releaseEnd + 0.1; // Small delay to ensure release completes

        // Schedule cleanup after oscillators stop
        noteData.oscillator.onended = () => this.cleanupNote(midiNote);
        noteData.harmonics.forEach(osc => osc.onended = () => this.cleanupNote(midiNote));

        noteData.oscillator.stop(stopTime);
        noteData.harmonics.forEach(osc => osc.stop(stopTime));

        // Remove from active notes immediately (cleanup will happen later)
        this.activeNotes.delete(midiNote);
    }

    // Clean up audio nodes after note stops
    cleanupNote(midiNote) {
        // Note data is already removed from activeNotes in stopNote
        // This method is called when oscillators actually stop
        // Audio nodes will be garbage collected automatically
    }

    // Stop all notes
    stopAllNotes() {
        // Create a copy of keys to avoid modification during iteration
        const activeNotesCopy = Array.from(this.activeNotes.keys());
        for (const midiNote of activeNotesCopy) {
            this.stopNote(midiNote);
        }
    }

    // Set master volume
    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
    }

    // Enable/disable audio
    setEnabled(enabled) {
        this.isEnabled = enabled;
        if (!enabled) {
            this.stopAllNotes();
        }
    }

    // Check if audio is enabled
    isAudioEnabled() {
        return this.isEnabled;
    }

    // Resume audio context (needed after user interaction in some browsers)
    async resume() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }
}

// Export for use in other modules
window.AudioSynthesizer = AudioSynthesizer;
