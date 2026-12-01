// Falling Notes Engine - Guitar Hero style visualization
class FallingNotesEngine {
    constructor(canvasId, pianoView, gameEngine = null) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.pianoView = pianoView;
        this.gameEngine = gameEngine; // Reference to game engine for expected keys

        // Configuration
        this.speed = 1.0; // Multiplier for falling speed
        this.learningMode = false; // Extra slow mode for beginners
        this.baseSpeed = 100; // pixels per second
        this.pianoKeyY = null; // Y position where piano keys are located

        // State
        this.notes = []; // Array of falling note objects
        this.isPlaying = false;
        this.isPaused = false;
        this.lastFrameTime = 0;
        this.animationId = null;
        this.isListeningMode = false; // Special mode for song listening (no delay)

        // Chord display
        this.displayedChord = null;
        this.chordDisplayStartTime = 0;

        // Colors
        this.colors = {
            leftHand: '#9C27B0',
            rightHand: '#4CAF50',
            both: '#2196F3',
            hitZone: 'rgba(255, 255, 255, 0.3)',
            hitZoneLine: 'rgba(255, 255, 255, 0.6)',
            expectedKey: 'rgba(255, 255, 255, 0.8)',
            expectedKeyBorder: 'rgba(255, 255, 255, 1.0)',
            perfect: '#4CAF50',
            good: '#FFC107',
            miss: '#F44336',
            // Note-based colors (chromatic scale)
            noteColors: [
                '#FF0000', // C - Red
                '#CC0000', // C#/Db - Dark Red
                '#FF8800', // D - Orange
                '#CC6600', // D#/Eb - Dark Orange
                '#FFFF00', // E - Yellow
                '#00FF00', // F - Green
                '#008800', // F#/Gb - Dark Green
                '#0000FF', // G - Blue
                '#000088', // G#/Ab - Dark Blue
                '#8800FF', // A - Purple
                '#6600CC', // A#/Bb - Dark Purple
                '#FF0088'  // B - Pink
            ]
        };

        this.initialize();
    }

    initialize() {
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = 400;
        this.pianoKeyY = this.canvas.height; // Piano keys are at the bottom
    }

    // Add a note to fall
    addNote(note, time, duration = 0.5, hand = 'right') {
        const noteObj = {
            note: note,
            time: time, // When the note should be played (in seconds)
            duration: duration,
            hand: hand,
            y: 0, // Current Y position (updated during animation)
            startY: -50,
            hit: false,
            missed: false,
            accuracy: null // 'perfect', 'good', or 'miss'
        };
        
        this.notes.push(noteObj);
    }

    // Load notes from a sequence
    loadNoteSequence(sequence, listeningMode = false) {
        this.notes = [];
        this.isListeningMode = listeningMode;
        // Clear canvas to remove any leftover visuals
        this.clear();
        sequence.forEach((noteData, index) => {
            // Filter notes based on hand mode
            const hand = noteData.hand || 'right';
            if (this.gameEngine.handMode === 'both' ||
                (this.gameEngine.handMode === 'left' && hand === 'left') ||
                (this.gameEngine.handMode === 'right' && hand === 'right')) {

                // In listening mode, don't add the 3-second delay
                // In guided lessons mode, add the delay for countdown
                const time = listeningMode ? noteData.time : (noteData.time + 3.0);

                this.addNote(
                    noteData.note,
                    time,
                    noteData.duration || 0.5,
                    hand
                );
            }
        });

        // Sort by time
        this.notes.sort((a, b) => a.time - b.time);
    }

    // Start the animation
    start(sharedStartTime = null) {
        if (this.isPlaying) return;

        this.isPlaying = true;
        this.isPaused = false;
        this.lastFrameTime = sharedStartTime || performance.now();
        this.startTime = this.lastFrameTime;
        this.animate();
    }

    // Pause the animation
    pause() {
        this.isPaused = !this.isPaused;
        if (!this.isPaused) {
            this.lastFrameTime = performance.now();
        }
    }

    // Stop the animation
    stop() {
        this.isPlaying = false;
        this.isPaused = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        this.clear();
    }

    // Reset the engine
    reset() {
        this.stop();
        this.notes.forEach(note => {
            note.y = note.startY;
            note.hit = false;
            note.missed = false;
            note.accuracy = null;
        });
    }

    // Animation loop
    animate() {
        if (!this.isPlaying) return;

        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastFrameTime) / 1000; // Convert to seconds
        this.lastFrameTime = currentTime;

        if (!this.isPaused) {
            this.update(deltaTime);
            // Update expected notes display during animation
            if (this.gameEngine && this.gameEngine.currentMode === 'guided-lessons') {
                this.gameEngine.updateExpectedNotes();
            }
        }

        this.draw();
        this.animationId = requestAnimationFrame(() => this.animate());
    }

    // Update note positions
    update(deltaTime) {
        const elapsedTime = Math.max(0, (performance.now() - this.startTime) / 1000);

        this.notes.forEach(note => {
            if (note.hit || note.missed) return;

            // Calculate when note should reach piano key (based on note.time)
            const timeUntilHit = Math.max(0, note.time - elapsedTime);

            // Calculate Y position based on time remaining
            // Notes should reach pianoKeyY exactly at note.time
            const fallDistance = this.pianoKeyY - note.startY;
            const baseFallDuration = this.learningMode ? 6.0 : 4.0; // 6s in learning mode, 4s normal
            const minFallDuration = this.learningMode ? 2.5 : 1.5; // Minimum fall time
            const fallDuration = Math.max(minFallDuration, baseFallDuration / this.speed);

            if (timeUntilHit > fallDuration) {
                // Note hasn't started falling yet
                note.y = note.startY;
            } else if (timeUntilHit <= 0) {
                // Note should have been hit by now
                if (!note.hit) {
                    note.missed = true;
                    note.accuracy = 'miss';
                    // Notify game engine that a note was missed
                    if (this.gameEngine && this.gameEngine.onNoteMissed) {
                        this.gameEngine.onNoteMissed(note.note);
                    }
                }
                note.y = this.pianoKeyY;
            } else {
                // Calculate position based on time remaining
                const fallProgress = Math.max(0, Math.min(1, 1 - (timeUntilHit / fallDuration)));
                note.y = note.startY + (fallDistance * fallProgress);
            }
        });
    }

    // Draw the scene
    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw hand separator line for both-hand mode
        this.drawHandSeparator();

        // Draw expected keys near piano
        this.drawExpectedKeysNearPiano();

        // Draw notes with time-window filtering for listening mode
        this.drawNotesWithTimeWindow();

        // Draw chord display (if active)
        this.drawChordDisplay();

        // Draw feedback messages
        this.drawFeedback();
    }



    drawNote(note) {
        // Get position from piano view (no scaling needed since canvases have same width)
        const x = this.pianoView.getKeyPosition(note.note);
        const width = this.pianoView.getKeyWidth(note.note);

        // Determine color - use note-based colors for falling notes
        let color;
        if (note.hit) {
            color = this.colors[note.accuracy] || this.colors.perfect;
        } else if (note.missed) {
            color = this.colors.miss;
        } else {
            // Use note-based color with hand differentiation
            color = this.getNoteColor(note.note, note.hand);
        }

        // Calculate note dimensions - consistent thickness for entire duration
        const baseHeight = 20; // Minimum height for very short notes
        const durationHeight = note.duration * 50; // Height based on duration
        const totalHeight = Math.max(baseHeight, durationHeight);

        // Draw the full note as one solid rectangle extending upward from current position
        // Since notes fall down, longer notes extend upward from their current position
        const noteTop = note.y - totalHeight;
        const noteBottom = note.y;

        // Draw main note body
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, noteTop, width, totalHeight);

        // Draw border
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x, noteTop, width, totalHeight);

        // Add a subtle highlight at the bottom (current position) to show where the note "is"
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(x, note.y);
        this.ctx.lineTo(x + width, note.y);
        this.ctx.stroke();
    }

    drawExpectedKeysNearPiano() {
        if (!this.gameEngine) return;

        // Get expected keys based on current mode
        let expectedKeys = [];

        if (this.gameEngine.currentMode === 'guided-lessons') {
            const expectedNote = this.gameEngine.getCurrentExpectedNote();
            if (expectedNote) {
                // Check if the falling note is approaching the piano keys
                const fallingNote = this.notes.find(n =>
                    n.note === expectedNote.note && !n.hit && !n.missed
                );
                if (fallingNote && Math.abs(fallingNote.y - this.pianoKeyY) <= 80) {
                    // Note is close to piano keys - show the indicator
                    expectedKeys = [expectedNote.note];
                }
            }
        } else if (this.gameEngine.currentMode === 'chord-practice') {
            if (this.gameEngine.currentChord) {
                expectedKeys = this.gameEngine.currentChord.notes;
            }
        } else if (this.gameEngine.warmupEngine && this.gameEngine.warmupEngine.isActive) {
            // For warmup mode, show expected keys for upcoming notes
            const expectedNote = this.gameEngine.warmupEngine.getNextExpectedNote();
            if (expectedNote) {
                // Check if the falling note is approaching the piano keys
                const fallingNote = this.notes.find(n =>
                    n.note === expectedNote.note && !n.hit && !n.missed
                );
                if (fallingNote && Math.abs(fallingNote.y - this.pianoKeyY) <= 80) {
                    // Note is close to piano keys - show the indicator
                    expectedKeys = [expectedNote.note];
                }
            }
        }

        // Draw expected keys just above the piano keys
        expectedKeys.forEach(note => {
            const x = this.pianoView.getKeyPosition(note);
            const width = this.pianoView.getKeyWidth(note);
            const height = 20;
            const y = this.pianoKeyY - height - 5; // Just above the piano keys

            // Draw expected key indicator
            this.ctx.fillStyle = this.colors.expectedKey;
            this.ctx.fillRect(x, y, width, height);

            // Draw border
            this.ctx.strokeStyle = this.colors.expectedKeyBorder;
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(x, y, width, height);

            // Draw note name
            this.ctx.fillStyle = '#000000';
            this.ctx.font = 'bold 12px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(
                this.pianoView.getNoteNameFromMIDI(note),
                x + width / 2,
                y + height / 2 + 4
            );
        });
    }

    drawFeedback() {
        // Draw recent feedback messages
        const recentNotes = this.notes.filter(n =>
            n.accuracy && (performance.now() - n.hitTime) < 1000
        );

        // Draw feedback messages above the piano keys
        recentNotes.forEach((note, index) => {
            const x = this.pianoView.getKeyPosition(note.note);
            const y = this.pianoKeyY - 40 - (index * 20);

            this.ctx.fillStyle = this.colors[note.accuracy];
            this.ctx.font = 'bold 16px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(note.accuracy.toUpperCase(), x, y);
        });
    }

    // Draw hand separator line for both-hand mode
    drawHandSeparator() {
        if (!this.gameEngine || this.gameEngine.handMode !== 'both') return;

        // Calculate dynamic separator position based on visible notes
        const separatorX = this.calculateSeparatorPosition();
        const lineHeight = this.canvas.height - 60; // Leave space at bottom for piano keys

        // Draw dashed vertical line
        this.ctx.setLineDash([5, 5]); // 5px dash, 5px gap
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(separatorX, 0);
        this.ctx.lineTo(separatorX, lineHeight);
        this.ctx.stroke();

        // Reset line dash for other drawings
        this.ctx.setLineDash([]);

        // Draw hand labels
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';

        // Left hand label
        this.ctx.fillText('L', separatorX - 15, 20);

        // Right hand label
        this.ctx.fillText('R', separatorX + 15, 20);
    }

    // Calculate dynamic separator position based on visible falling notes
    calculateSeparatorPosition() {
        let visibleNotes;

        // For listening mode, use time-windowed notes for separator calculation
        if (this.isListeningMode) {
            const currentTime = Math.max(0, (performance.now() - this.startTime) / 1000);
            const baseWindow = 6.0;
            const speedAdjustedWindow = baseWindow / Math.sqrt(this.speed);
            const timeWindow = Math.max(8.0, Math.min(15.0, speedAdjustedWindow));

            // Get notes within time window
            visibleNotes = this.notes.filter(note => {
                if (note.hit || note.missed) return false;
                const timeDiff = note.time - currentTime;
                return Math.abs(timeDiff) <= timeWindow;
            });
        } else {
            // For guided lessons, use all falling notes
            visibleNotes = this.notes.filter(note => !note.hit && !note.missed);
        }

        if (visibleNotes.length === 0) {
            return this.canvas.width / 2; // Fallback to center
        }

        // Separate notes by hand
        const leftHandNotes = visibleNotes.filter(note => note.hand === 'left');
        const rightHandNotes = visibleNotes.filter(note => note.hand === 'right');

        // If we don't have both hands, fall back to center
        if (leftHandNotes.length === 0 || rightHandNotes.length === 0) {
            return this.canvas.width / 2;
        }

        // Find the boundary between hands
        const maxLeftNote = Math.max(...leftHandNotes.map(note => note.note));
        const minRightNote = Math.min(...rightHandNotes.map(note => note.note));

        // Calculate midpoint between the highest left-hand note and lowest right-hand note
        const boundaryNote = (maxLeftNote + minRightNote) / 2;

        // Convert MIDI note to canvas X position
        const boundaryX = this.pianoView.getKeyPosition(boundaryNote);

        // Ensure the separator stays within reasonable bounds (not too close to edges)
        const minX = this.canvas.width * 0.2;
        const maxX = this.canvas.width * 0.8;

        return Math.max(minX, Math.min(maxX, boundaryX));
    }

    // Handle note hit
    handleNoteHit(midiNote) {
        const currentTime = (performance.now() - this.startTime) / 1000;

        // Find unhit notes matching this MIDI note that are near the piano keys
        const matchingNotes = this.notes.filter(n =>
            n.note === midiNote && !n.hit && !n.missed &&
            n.y >= this.pianoKeyY - 50 // Allow some tolerance above the piano keys
        );

        if (matchingNotes.length === 0) return null;

        // Get the note closest to the piano keys
        const note = matchingNotes.reduce((closest, current) => {
            const closestDist = Math.abs(closest.y - this.pianoKeyY);
            const currentDist = Math.abs(current.y - this.pianoKeyY);
            return currentDist < closestDist ? current : closest;
        });

        // Calculate accuracy based on timing (how close to the exact time)
        const timeDifference = Math.abs(note.time - currentTime);
        let accuracy;
        if (timeDifference <= 0.1) { // Within 0.1 seconds
            accuracy = 'perfect';
        } else if (timeDifference <= 0.2) { // Within 0.2 seconds
            accuracy = 'good';
        } else {
            accuracy = 'miss';
        }

        note.hit = true;
        note.accuracy = accuracy;
        note.hitTime = performance.now();

        return { note: note, accuracy: accuracy };
    }

    // Get next expected note(s)
    getNextExpectedNotes(lookahead = 1) {
        const upcoming = this.notes.filter(n => !n.hit && !n.missed);
        return upcoming.slice(0, lookahead).map(n => n.note);
    }

    // Check if all notes have been played
    isComplete() {
        return this.notes.every(n => n.hit || n.missed);
    }

    // Get statistics
    getStats() {
        const total = this.notes.length;
        const hit = this.notes.filter(n => n.hit).length;
        const perfect = this.notes.filter(n => n.accuracy === 'perfect').length;
        const good = this.notes.filter(n => n.accuracy === 'good').length;
        const missed = this.notes.filter(n => n.missed).length;
        
        return {
            total,
            hit,
            perfect,
            good,
            missed,
            accuracy: total > 0 ? (hit / total * 100).toFixed(1) : 100
        };
    }

    // Set playback speed
    setSpeed(speed) {
        this.speed = Math.max(0.2, Math.min(2.0, speed));
    }

    // Get color for a specific MIDI note, with hand differentiation
    getNoteColor(midiNote, hand = 'right') {
        // Get the note within one octave (0-11)
        const noteInOctave = midiNote % 12;
        let color = this.colors.noteColors[noteInOctave];

        // Differentiate left vs right hand
        if (hand === 'left') {
            // Make left hand notes more muted/darker
            // Convert hex to RGB, reduce brightness, convert back
            const r = parseInt(color.slice(1, 3), 16);
            const g = parseInt(color.slice(3, 5), 16);
            const b = parseInt(color.slice(5, 7), 16);

            // Reduce brightness by 30% for left hand
            const newR = Math.floor(r * 0.7);
            const newG = Math.floor(g * 0.7);
            const newB = Math.floor(b * 0.7);

            color = `rgb(${newR}, ${newG}, ${newB})`;
        }

        return color;
    }

    // Get the duration it takes for notes to fall to piano keys
    getFallDuration() {
        const baseFallDuration = this.learningMode ? 6.0 : 4.0; // 6s in learning mode, 4s normal
        const minFallDuration = this.learningMode ? 2.5 : 1.5; // Minimum fall time
        return Math.max(minFallDuration, baseFallDuration / this.speed);
    }

    // Draw notes with time-window filtering to prevent clutter at slow speeds
    drawNotesWithTimeWindow() {
        const currentTime = Math.max(0, (performance.now() - this.startTime) / 1000);

        // For listening mode, use time-windowed display to prevent clutter
        if (this.isListeningMode) {
            // Dynamic time window based on speed - larger window for slower speeds
            // At 1x speed: ~6 seconds window, at 0.2x speed: ~12 seconds window
            const baseWindow = 6.0;
            const speedAdjustedWindow = baseWindow / Math.sqrt(this.speed);
            const timeWindow = Math.max(8.0, Math.min(15.0, speedAdjustedWindow));

            // Fade zone at edges of window (20% of window size)
            const fadeZone = timeWindow * 0.2;

            // Filter and draw notes within time window
            this.notes.forEach(note => {
                if (note.hit || note.missed) return;

                const timeDiff = note.time - currentTime;

                // Only show notes within the time window
                if (Math.abs(timeDiff) <= timeWindow) {
                    // Calculate opacity based on distance from current time
                    let opacity = 1.0;

                    // Fade notes near the edges of the window
                    if (Math.abs(timeDiff) > timeWindow - fadeZone) {
                        const fadeDistance = Math.abs(timeDiff) - (timeWindow - fadeZone);
                        opacity = Math.max(0.3, 1.0 - (fadeDistance / fadeZone));
                    }

                    this.drawNoteWithOpacity(note, opacity);
                }
            });
        } else {
            // For guided lessons, show all upcoming notes (traditional behavior)
            this.notes.forEach(note => {
                if (!note.hit && !note.missed) {
                    this.drawNote(note);
                }
            });
        }
    }

    // Draw a note with custom opacity
    drawNoteWithOpacity(note, opacity = 1.0) {
        // Get position from piano view (no scaling needed since canvases have same width)
        const x = this.pianoView.getKeyPosition(note.note);
        const width = this.pianoView.getKeyWidth(note.note);

        // Determine color - use note-based colors for falling notes
        let color;
        if (note.hit) {
            color = this.colors[note.accuracy] || this.colors.perfect;
        } else if (note.missed) {
            color = this.colors.miss;
        } else {
            // Use note-based color with hand differentiation
            color = this.getNoteColor(note.note, note.hand);
        }

        // Apply opacity to the color
        if (opacity < 1.0) {
            // Convert hex color to rgba
            if (color.startsWith('#')) {
                const r = parseInt(color.slice(1, 3), 16);
                const g = parseInt(color.slice(3, 5), 16);
                const b = parseInt(color.slice(5, 7), 16);
                color = `rgba(${r}, ${g}, ${b}, ${opacity})`;
            } else if (color.startsWith('rgb(')) {
                // Convert rgb to rgba
                color = color.replace('rgb(', 'rgba(').replace(')', `, ${opacity})`);
            }
        }

        // Calculate note dimensions - consistent thickness for entire duration
        const baseHeight = 20; // Minimum height for very short notes
        const durationHeight = note.duration * 50; // Height based on duration
        const totalHeight = Math.max(baseHeight, durationHeight);

        // Draw the full note as one solid rectangle extending upward from current position
        // Since notes fall down, longer notes extend upward from their current position
        const noteTop = note.y - totalHeight;
        const noteBottom = note.y;

        // Draw main note body
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, noteTop, width, totalHeight);

        // Draw border with opacity
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * opacity})`;
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x, noteTop, width, totalHeight);

        // Add a subtle highlight at the bottom (current position) with opacity
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * opacity})`;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(x, note.y);
        this.ctx.lineTo(x + width, note.y);
        this.ctx.stroke();
    }

    // Display chord name in the falling notes canvas
    displayChord(chordName) {
        this.displayedChord = chordName;
        this.chordDisplayStartTime = performance.now();
    }

    // Clear chord display
    clearChordDisplay() {
        this.displayedChord = null;
        this.chordDisplayStartTime = 0;
    }

    // Draw chord display in the center-top of the canvas
    drawChordDisplay() {
        if (!this.displayedChord) return;

        const currentTime = performance.now();
        const displayDuration = currentTime - this.chordDisplayStartTime;
        const maxDisplayTime = 2000; // 2 seconds

        // Fade out over the last 500ms
        let opacity = 1.0;
        if (displayDuration > maxDisplayTime - 500) {
            opacity = Math.max(0, (maxDisplayTime - displayDuration) / 500);
        }

        // Position in center-top of canvas
        const x = this.canvas.width / 2;
        const y = 60; // Near the top

        // Draw background rectangle
        this.ctx.fillStyle = `rgba(0, 0, 0, ${0.7 * opacity})`;
        this.ctx.fillRect(x - 100, y - 25, 200, 50);

        // Draw border
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * opacity})`;
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x - 100, y - 25, 200, 50);

        // Draw chord name
        this.ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        this.ctx.font = 'bold 24px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.displayedChord, x, y + 8);

        // Draw subtitle
        this.ctx.fillStyle = `rgba(200, 200, 200, ${opacity})`;
        this.ctx.font = '14px Arial';
        this.ctx.fillText('Chord Detected', x, y + 25);
    }

    // Clear canvas
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
}

// Export for use in other modules
window.FallingNotesEngine = FallingNotesEngine;
