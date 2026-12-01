// MIDI Handler - Handles USB MIDI keyboard input and computer keyboard fallback
class MIDIHandler {
    constructor() {
        this.midiAccess = null;
        this.activeNotes = new Set();
        this.listeners = {
            noteOn: [],
            noteOff: [],
            statusChange: []
        };

        // Audio synthesizer for keyboard input
        this.audioSynth = new AudioSynthesizer();

        // Computer keyboard mapping (QWERTY layout)
        this.keyboardMapping = {
            // White keys (bottom row)
            'a': 60, // C4
            's': 62, // D4
            'd': 64, // E4
            'f': 65, // F4
            'g': 67, // G4
            'h': 69, // A4
            'j': 71, // B4
            'k': 72, // C5
            'l': 74, // D5
            ';': 76, // E5
            "'": 77, // F5

            // Black keys (top row)
            'w': 61, // C#4
            'e': 63, // D#4
            't': 66, // F#4
            'y': 68, // G#4
            'u': 70, // A#4
            'o': 73, // C#5
            'p': 75, // D#5
            '[': 78, // F#5

            // Number row for higher notes
            '1': 48, // C3
            '2': 50, // D3
            '3': 52, // E3
            '4': 53, // F3
            '5': 55, // G3
            '6': 57, // A3
            '7': 59, // B3
            '8': 60, // C4 (duplicate for convenience)
            '9': 62, // D4 (duplicate)
            '0': 64, // E4 (duplicate)
        };

        this.keyboardActive = false;
        this.midiSupported = false;
        this.midiConnected = false;
    }

    // Initialize MIDI access with timeout
    async initialize() {
        try {
            // Check if Web MIDI API is supported
            if (!navigator.requestMIDIAccess) {
                throw new Error('Web MIDI API is not supported in this browser. Please use Chrome, Edge, or Opera.');
            }

            // Create a timeout promise
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('MIDI access request timed out. Click to retry or use keyboard input.')), 5000);
            });

            // Request MIDI access with timeout
            this.midiAccess = await Promise.race([
                navigator.requestMIDIAccess(),
                timeoutPromise
            ]);

            // Set up MIDI inputs
            this.setupMIDIInputs();

            // Listen for device connection/disconnection
            this.midiAccess.onstatechange = (e) => this.handleStateChange(e);

            this.notifyStatusChange('connected', 'MIDI device connected successfully!');
            return true;
        } catch (error) {
            console.error('MIDI initialization error:', error);
            this.notifyStatusChange('error', error.message);
            return false;
        }
    }

    // Set up MIDI input listeners
    setupMIDIInputs() {
        const inputs = this.midiAccess.inputs.values();
        
        for (let input of inputs) {
            console.log('MIDI Input detected:', input.name);
            input.onmidimessage = (message) => this.handleMIDIMessage(message);
        }
    }

    // Handle MIDI messages
    handleMIDIMessage(message) {
        const [status, note, velocity] = message.data;
        
        // Extract message type (first 4 bits)
        const messageType = status & 0xf0;
        
        // 0x90 = Note On, 0x80 = Note Off
        if (messageType === 0x90) {
            if (velocity > 0) {
                this.handleNoteOn(note, velocity);
            } else {
                // Velocity 0 is treated as Note Off
                this.handleNoteOff(note);
            }
        } else if (messageType === 0x80) {
            this.handleNoteOff(note);
        }
    }

    // Handle Note On event
    handleNoteOn(note, velocity) {
        this.activeNotes.add(note);
        console.log(`Note ON: ${note} (${this.getNoteNameFromMIDI(note)}) - Velocity: ${velocity}`);

        // Play audio for keyboard input (when MIDI is not connected)
        if (this.keyboardActive && !this.midiConnected) {
            this.audioSynth.playNote(note, velocity);
        }

        // Notify all listeners
        this.listeners.noteOn.forEach(callback => {
            callback(note, velocity);
        });
    }

    // Handle Note Off event
    handleNoteOff(note) {
        this.activeNotes.delete(note);
        console.log(`Note OFF: ${note} (${this.getNoteNameFromMIDI(note)})`);

        // Stop audio for keyboard input
        if (this.keyboardActive && !this.midiConnected) {
            this.audioSynth.stopNote(note);
        }

        // Notify all listeners
        this.listeners.noteOff.forEach(callback => {
            callback(note);
        });
    }

    // Handle device state changes
    handleStateChange(event) {
        console.log('MIDI device state changed:', event.port.name, event.port.state);
        
        if (event.port.state === 'connected') {
            if (event.port.type === 'input') {
                event.port.onmidimessage = (message) => this.handleMIDIMessage(message);
                this.notifyStatusChange('connected', `MIDI device connected: ${event.port.name}`);
            }
        } else if (event.port.state === 'disconnected') {
            this.notifyStatusChange('disconnected', 'MIDI device disconnected');
        }
    }

    // Subscribe to note events
    on(eventType, callback) {
        if (this.listeners[eventType]) {
            this.listeners[eventType].push(callback);
        }
    }

    // Unsubscribe from events
    off(eventType, callback) {
        if (this.listeners[eventType]) {
            const index = this.listeners[eventType].indexOf(callback);
            if (index > -1) {
                this.listeners[eventType].splice(index, 1);
            }
        }
    }

    // Notify status change listeners
    notifyStatusChange(status, message) {
        this.listeners.statusChange.forEach(callback => {
            callback(status, message);
        });
    }

    // Get currently active notes
    getActiveNotes() {
        return Array.from(this.activeNotes);
    }

    // Check if a note is currently pressed
    isNoteActive(note) {
        return this.activeNotes.has(note);
    }

    // Convert MIDI note number to note name
    getNoteNameFromMIDI(midiNote) {
        const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const octave = Math.floor(midiNote / 12) - 1;
        const noteName = noteNames[midiNote % 12];
        return `${noteName}${octave}`;
    }

    // Get frequency from MIDI note
    getFrequencyFromMIDI(midiNote) {
        return 440 * Math.pow(2, (midiNote - 69) / 12);
    }

    // Check if note is a black key
    isBlackKey(midiNote) {
        const note = midiNote % 12;
        return note === 1 || note === 3 || note === 6 || note === 8 || note === 10;
    }

    // Enable computer keyboard input as fallback
    enableKeyboardInput() {
        if (this.keyboardActive) return;

        this.keyboardActive = true;
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));

        console.log('Computer keyboard input enabled');
        this.notifyStatusChange('keyboard', 'Computer keyboard input enabled (press keys to play)');
    }

    // Disable computer keyboard input
    disableKeyboardInput() {
        if (!this.keyboardActive) return;

        this.keyboardActive = false;
        document.removeEventListener('keydown', (e) => this.handleKeyDown(e));
        document.removeEventListener('keyup', (e) => this.handleKeyUp(e));

        console.log('Computer keyboard input disabled');
    }

    // Handle computer keyboard key down
    handleKeyDown(event) {
        // Prevent default behavior for mapped keys to avoid scrolling, etc.
        const key = event.key.toLowerCase();
        if (this.keyboardMapping[key]) {
            event.preventDefault();

            const midiNote = this.keyboardMapping[key];
            if (!this.activeNotes.has(midiNote)) {
                this.handleNoteOn(midiNote, 100); // Default velocity for keyboard
            }
        }
    }

    // Handle computer keyboard key up
    handleKeyUp(event) {
        const key = event.key.toLowerCase();
        if (this.keyboardMapping[key]) {
            event.preventDefault();

            const midiNote = this.keyboardMapping[key];
            if (this.activeNotes.has(midiNote)) {
                this.handleNoteOff(midiNote);
            }
        }
    }

    // Get keyboard layout description
    getKeyboardLayout() {
        return {
            whiteKeys: {
                'A': 'C4', 'S': 'D4', 'D': 'E4', 'F': 'F4', 'G': 'G4',
                'H': 'A4', 'J': 'B4', 'K': 'C5', 'L': 'D5', ';': 'E5', "'": 'F5'
            },
            blackKeys: {
                'W': 'C#4', 'E': 'D#4', 'T': 'F#4', 'Y': 'G#4', 'U': 'A#4',
                'O': 'C#5', 'P': 'D#5', '[': 'F#5'
            },
            numberRow: {
                '1': 'C3', '2': 'D3', '3': 'E3', '4': 'F3', '5': 'G3',
                '6': 'A3', '7': 'B3', '8': 'C4', '9': 'D4', '0': 'E4'
            }
        };
    }

    // Check if keyboard input is active
    isKeyboardActive() {
        return this.keyboardActive;
    }

    // Initialize with automatic fallback to keyboard
    async initializeWithFallback() {
        try {
            // Try to initialize MIDI first
            const midiSuccess = await this.initialize();
            if (midiSuccess) {
                this.midiSupported = true;
                this.midiConnected = true;
                return true;
            }
        } catch (error) {
            console.warn('MIDI not available, falling back to keyboard input:', error.message);
        }

        // Fallback to keyboard input
        this.midiSupported = false;
        this.midiConnected = false;
        this.enableKeyboardInput();
        return true;
    }
}

// Export for use in other modules
window.MIDIHandler = MIDIHandler;
