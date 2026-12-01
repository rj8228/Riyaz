// Piano View - Renders 2D piano keyboard
class PianoView {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // Colors - initialize FIRST (needed for drawing)
        this.colors = {
            whiteKey: '#FFFFFF',
            blackKey: '#000000',
            whiteKeyPressed: '#90CAF9',
            blackKeyPressed: '#64B5F6',
            correctNote: '#4CAF50',
            wrongNote: '#F44336',
            expectedNote: '#2196F3',
            nextNote: '#FFC107',
            leftHand: '#9C27B0',
            rightHand: '#4CAF50'
        };

        // Visual state - initialize next
        this.activeKeys = new Map(); // note -> {color, timestamp}
        this.expectedKeys = new Set(); // keys that should be played next
        this.wrongKeys = new Set(); // keys that were played incorrectly

        // Piano configuration - default to 88-key
        this.is88Key = true;
        this.setKeyboardRange(true); // Start with 88-key

        this.initialize();
    }

    initialize() {
        console.log('🎹 PianoView initializing...');

        // Set canvas size
        this.resize();

        // Handle window resize
        window.addEventListener('resize', () => this.resize());

        // Initial draw
        this.draw();

        console.log('✅ PianoView initialized and drawn');
    }

    resize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight; // Use container height for consistency
        this.draw();
    }

    // Set keyboard range (88-key or 66-key)
    setKeyboardRange(is88Key) {
        console.log(`🎹 PianoView.setKeyboardRange called with: ${is88Key ? '88-key' : '66-key'}`);
        this.is88Key = is88Key;
        if (is88Key) {
            // 88-key piano: A0 (21) to C8 (108)
            this.firstKey = 21; // A0
            this.lastKey = 108; // C8
            console.log('🎹 Set to 88-key range: A0 (21) to C8 (108)');
        } else {
            // 66-key piano: C2 (36) to C8 (108) - approximately 66 keys
            this.firstKey = 36; // C2
            this.lastKey = 108; // C8
            console.log('🎹 Set to 66-key range: C2 (36) to C8 (108)');
        }
        this.totalKeys = this.lastKey - this.firstKey + 1;
        console.log(`🎹 Total keys: ${this.totalKeys}`);
        this.resize(); // Redraw with new range
    }

    // Draw the piano keyboard
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Calculate number of white keys in current range
        let whiteKeyCount = 0;
        for (let note = this.firstKey; note <= this.lastKey; note++) {
            if (!this.isBlackKey(note)) {
                whiteKeyCount++;
            }
        }

        const whiteKeyWidth = this.canvas.width / whiteKeyCount;
        const whiteKeyHeight = this.canvas.height;
        const blackKeyWidth = whiteKeyWidth * 0.6;
        const blackKeyHeight = whiteKeyHeight * 0.6;

        // Draw white keys first
        let whiteKeyIndex = 0;
        for (let note = this.firstKey; note <= this.lastKey; note++) {
            if (!this.isBlackKey(note)) {
                const x = whiteKeyIndex * whiteKeyWidth;
                this.drawWhiteKey(x, whiteKeyWidth, whiteKeyHeight, note);
                whiteKeyIndex++;
            }
        }

        // Draw black keys on top
        whiteKeyIndex = 0;
        for (let note = this.firstKey; note <= this.lastKey; note++) {
            if (!this.isBlackKey(note)) {
                whiteKeyIndex++;
            } else {
                const x = (whiteKeyIndex - 0.7) * whiteKeyWidth;
                this.drawBlackKey(x, blackKeyWidth, blackKeyHeight, note);
            }
        }
    }

    drawWhiteKey(x, width, height, note) {
        const isActive = this.activeKeys.has(note);
        const isExpected = this.expectedKeys.has(note);
        const isWrong = this.wrongKeys.has(note);
        
        // Determine color
        let fillColor = this.colors.whiteKey;
        if (isWrong) {
            fillColor = this.colors.wrongNote;
        } else if (isActive) {
            const keyData = this.activeKeys.get(note);
            fillColor = keyData.color || this.colors.correctNote;
        } else if (isExpected) {
            fillColor = this.colors.expectedNote;
        }
        
        // Draw key body
        this.ctx.fillStyle = fillColor;
        this.ctx.fillRect(x, 0, width, height);
        
        // Draw border
        this.ctx.strokeStyle = '#000000';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x, 0, width, height);
        
        // Draw note name at bottom
        if (note % 12 === 0) { // C notes
            this.ctx.fillStyle = '#999999';
            this.ctx.font = '10px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(this.getNoteNameFromMIDI(note), x + width / 2, height - 5);
        }
    }

    drawBlackKey(x, width, height, note) {
        const isActive = this.activeKeys.has(note);
        const isExpected = this.expectedKeys.has(note);
        const isWrong = this.wrongKeys.has(note);
        
        // Determine color
        let fillColor = this.colors.blackKey;
        if (isWrong) {
            fillColor = this.colors.wrongNote;
        } else if (isActive) {
            const keyData = this.activeKeys.get(note);
            fillColor = keyData.color || this.colors.correctNote;
        } else if (isExpected) {
            fillColor = this.colors.expectedNote;
        }
        
        // Draw key body
        this.ctx.fillStyle = fillColor;
        this.ctx.fillRect(x, 0, width, height);
        
        // Draw border
        this.ctx.strokeStyle = '#333333';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x, 0, width, height);
    }

    // Activate a key (when pressed)
    activateKey(note, color = null) {
        this.activeKeys.set(note, {
            color: color || this.colors.correctNote,
            timestamp: Date.now()
        });
        this.wrongKeys.delete(note);
        this.draw();
    }

    // Deactivate a key (when released)
    deactivateKey(note) {
        this.activeKeys.delete(note);
        this.draw();
    }

    // Mark a key as wrong
    markAsWrong(note) {
        this.wrongKeys.add(note);
        this.activeKeys.set(note, {
            color: this.colors.wrongNote,
            timestamp: Date.now()
        });
        this.draw();
        
        // Auto-clear after 500ms
        setTimeout(() => {
            this.wrongKeys.delete(note);
            this.activeKeys.delete(note);
            this.draw();
        }, 500);
    }

    // Set expected keys (keys that should be played next)
    setExpectedKeys(notes) {
        this.expectedKeys = new Set(notes);
        this.draw();
    }

    // Clear expected keys
    clearExpectedKeys() {
        this.expectedKeys.clear();
        this.draw();
    }

    // Clear all active keys
    clearAllKeys() {
        this.activeKeys.clear();
        this.expectedKeys.clear();
        this.wrongKeys.clear();
        this.draw();
    }

    // Highlight keys for chord practice
    highlightChord(notes, hand = 'both') {
        this.clearAllKeys();
        const color = hand === 'left' ? this.colors.leftHand : 
                     hand === 'right' ? this.colors.rightHand : 
                     this.colors.expectedNote;
        
        notes.forEach(note => {
            this.expectedKeys.add(note);
        });
        this.draw();
    }

    // Utility: Check if note is a black key
    isBlackKey(midiNote) {
        const note = midiNote % 12;
        return note === 1 || note === 3 || note === 6 || note === 8 || note === 10;
    }

    // Utility: Convert MIDI note to name
    getNoteNameFromMIDI(midiNote) {
        const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const octave = Math.floor(midiNote / 12) - 1;
        const noteName = noteNames[midiNote % 12];
        return `${noteName}${octave}`;
    }

    // Get key position for falling notes alignment
    getKeyPosition(note) {
        // Calculate number of white keys in current range
        let whiteKeyCount = 0;
        for (let n = this.firstKey; n <= this.lastKey; n++) {
            if (!this.isBlackKey(n)) {
                whiteKeyCount++;
            }
        }

        const whiteKeyWidth = this.canvas.width / whiteKeyCount;
        let whiteKeyIndex = 0;

        // Count white keys and find position for this note
        for (let n = this.firstKey; n <= this.lastKey; n++) {
            if (!this.isBlackKey(n)) {
                if (n === note) {
                    // This is the white key we're looking for
                    return whiteKeyIndex * whiteKeyWidth;
                }
                whiteKeyIndex++;
            } else if (n === note) {
                // This is the black key we're looking for
                // Use the same offset as in draw() method: (whiteKeyIndex - 0.7) * whiteKeyWidth
                return (whiteKeyIndex - 0.7) * whiteKeyWidth;
            }
        }

        return 0; // Fallback
    }

    // Get key width
    getKeyWidth(note) {
        // Calculate number of white keys in current range
        let whiteKeyCount = 0;
        for (let n = this.firstKey; n <= this.lastKey; n++) {
            if (!this.isBlackKey(n)) {
                whiteKeyCount++;
            }
        }

        const whiteKeyWidth = this.canvas.width / whiteKeyCount;
        return this.isBlackKey(note) ? whiteKeyWidth * 0.6 : whiteKeyWidth;
    }
}

// Export for use in other modules
window.PianoView = PianoView;
