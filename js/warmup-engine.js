// Warmup Engine - Generates progressive piano practice sequences
class WarmupEngine {
    constructor(gameEngine) {
        this.gameEngine = gameEngine;
        this.isActive = false;
        this.difficulty = 'medium'; // 'easy', 'medium', 'difficult'
        this.currentPhase = 0;
        this.startTime = null;
        this.phaseStartTime = null;
        this.totalDuration = 300; // 5 minutes in seconds
        this.phaseDuration = 60; // 1 minute per phase

        // Update loop
        this.lastUpdateTime = 0;
        this.updateAnimationId = null;

        // Phase definitions with real piano patterns
        this.phases = [
            {
                name: 'Single Notes & Basic Chords',
                description: 'Simple melodies and chord roots',
                tempoMultiplier: 0.5,
                patterns: this.getPhase1Patterns()
            },
            {
                name: 'Broken Chords & Accompaniment',
                description: 'Left hand broken chords, right hand melody',
                tempoMultiplier: 0.7,
                patterns: this.getPhase2Patterns()
            },
            {
                name: 'Alberti Bass & Melody',
                description: 'Classical accompaniment patterns',
                tempoMultiplier: 0.9,
                patterns: this.getPhase3Patterns()
            },
            {
                name: 'Full Chord Progressions',
                description: 'Complete I-IV-V-I progressions',
                tempoMultiplier: 1.1,
                patterns: this.getPhase4Patterns()
            },
            {
                name: 'Advanced Coordination',
                description: 'Complex patterns and syncopation',
                tempoMultiplier: 1.3,
                patterns: this.getPhase5Patterns()
            }
        ];

        this.currentSequence = [];
        this.sequenceIndex = 0;
        this.sequenceTimeout = null; // Timeout for advancing sequence on misses
    }

    // Start warmup session
    start(difficulty = 'medium') {
        this.difficulty = difficulty;
        this.isActive = true;
        this.currentPhase = 0;
        this.startTime = performance.now();
        this.phaseStartTime = this.startTime;
        this.currentSequence = [];
        this.sequenceIndex = 0;
        this.lastUpdateTime = this.startTime;

        console.log(`🎹 Starting ${difficulty} warmup session`);
        this.generateNextSequence();
        this.updateProgress();

        // Start the falling notes engine
        if (this.gameEngine && this.gameEngine.fallingNotesEngine) {
            this.gameEngine.fallingNotesEngine.start();
        }

        // Start continuous update loop
        this.startUpdateLoop();
    }

    // Stop warmup session
    stop() {
        this.isActive = false;
        this.currentSequence = [];
        this.sequenceIndex = 0;

        // Clear sequence timeout
        if (this.sequenceTimeout) {
            clearTimeout(this.sequenceTimeout);
            this.sequenceTimeout = null;
        }

        // Stop update loop
        if (this.updateAnimationId) {
            cancelAnimationFrame(this.updateAnimationId);
            this.updateAnimationId = null;
        }

        // Stop falling notes engine
        if (this.gameEngine && this.gameEngine.fallingNotesEngine) {
            this.gameEngine.fallingNotesEngine.stop();
        }

        console.log('🛑 Warmup session stopped');
    }

    // Start continuous update loop
    startUpdateLoop() {
        const updateLoop = () => {
            if (!this.isActive) return;

            const currentTime = performance.now();
            const deltaTime = (currentTime - this.lastUpdateTime) / 1000;
            this.lastUpdateTime = currentTime;

            // Update warmup progress
            this.update();

            // Update warmup panel UI
            if (this.gameEngine && this.gameEngine.updateWarmupPanel) {
                this.gameEngine.updateWarmupPanel();
            }

            // Continue the loop
            this.updateAnimationId = requestAnimationFrame(updateLoop);
        };

        this.updateAnimationId = requestAnimationFrame(updateLoop);
    }

    // Get current progress (0-1)
    getProgress() {
        if (!this.isActive || !this.startTime) return 0;

        const elapsed = (performance.now() - this.startTime) / 1000;
        return Math.min(elapsed / this.totalDuration, 1);
    }

    // Get current phase info
    getCurrentPhase() {
        if (!this.isActive) return null;

        const elapsed = (performance.now() - this.startTime) / 1000;
        const phaseIndex = Math.floor(elapsed / this.phaseDuration);
        return Math.min(phaseIndex, this.phases.length - 1);
    }

    // Update phase and generate new sequence if needed
    update() {
        if (!this.isActive) return;

        const currentPhase = this.getCurrentPhase();

        if (currentPhase !== this.currentPhase) {
            this.currentPhase = currentPhase;
            this.phaseStartTime = performance.now();
            this.generateNextSequence();
            this.updateProgress();
            console.log(`📈 Advanced to phase ${this.currentPhase + 1}: ${this.phases[this.currentPhase].name}`);
        }

        // Update UI continuously
        this.updateProgress();

        // Check if warmup is complete
        if (this.getProgress() >= 1) {
            this.complete();
        }
    }

    // Generate next sequence for current phase
    generateNextSequence() {
        const phase = this.phases[this.currentPhase];
        const patterns = phase.patterns[this.difficulty] || phase.patterns.medium;

        // Select random pattern from current phase
        const pattern = patterns[Math.floor(Math.random() * patterns.length)];

        // Generate sequence based on pattern
        this.currentSequence = this.generateSequenceFromPattern(pattern, phase.tempoMultiplier);
        this.sequenceIndex = 0;

        // Clear any existing timeout
        if (this.sequenceTimeout) {
            clearTimeout(this.sequenceTimeout);
            this.sequenceTimeout = null;
        }

        // Load sequence into falling notes engine
        if (this.gameEngine && this.gameEngine.fallingNotesEngine) {
            this.gameEngine.fallingNotesEngine.loadNoteSequence(this.currentSequence);
        }

        // Set timeout for the first note
        this.setSequenceTimeout();
    }

    // Generate sequence from pattern definition
    generateSequenceFromPattern(pattern, tempoMultiplier) {
        const sequence = [];
        let currentTime = 0;
        const baseNoteDuration = 0.8 / tempoMultiplier; // Adjust for difficulty

        // Repeat the pattern multiple times to create longer sequences
        const repeatCount = this.difficulty === 'easy' ? 3 : this.difficulty === 'medium' ? 4 : 5;

        for (let repeat = 0; repeat < repeatCount; repeat++) {
            pattern.notes.forEach((noteGroup, index) => {
                // Handle simultaneous notes (chords)
                if (Array.isArray(noteGroup)) {
                    noteGroup.forEach(note => {
                        sequence.push({
                            note: note.midi,
                            time: currentTime,
                            duration: baseNoteDuration,
                            hand: note.hand
                        });
                    });
                } else {
                    // Single note
                    sequence.push({
                        note: noteGroup.midi,
                        time: currentTime,
                        duration: baseNoteDuration,
                        hand: noteGroup.hand
                    });
                }

                // Add time for next note (with some variation)
                const timeIncrement = pattern.rhythm ? pattern.rhythm[index % pattern.rhythm.length] : baseNoteDuration;
                currentTime += timeIncrement * tempoMultiplier;
            });

            // Add a brief pause between pattern repetitions
            currentTime += baseNoteDuration * 2;
        }

        return sequence;
    }

    // Get next expected note
    getNextExpectedNote() {
        if (!this.isActive || this.sequenceIndex >= this.currentSequence.length) {
            return null;
        }
        return this.currentSequence[this.sequenceIndex];
    }

    // Handle note played
    handleNotePlayed(note, accuracy) {
        if (!this.isActive) return;

        const expectedNote = this.getNextExpectedNote();
        if (expectedNote && note === expectedNote.note) {
            // Clear any existing timeout since we got a correct hit
            if (this.sequenceTimeout) {
                clearTimeout(this.sequenceTimeout);
                this.sequenceTimeout = null;
            }

            this.sequenceIndex++;

            // Check if sequence is complete
            if (this.sequenceIndex >= this.currentSequence.length) {
                // Generate next sequence
                setTimeout(() => {
                    this.generateNextSequence();
                }, 1000); // Brief pause between sequences
            } else {
                // Set timeout for next note in case it's missed
                this.setSequenceTimeout();
            }
        }
    }

    // Set timeout to advance sequence if note is missed
    setSequenceTimeout() {
        if (!this.isActive || this.sequenceIndex >= this.currentSequence.length) return;

        // Clear existing timeout
        if (this.sequenceTimeout) {
            clearTimeout(this.sequenceTimeout);
        }

        // Set timeout based on difficulty (more forgiving for easier levels)
        const timeoutDuration = this.difficulty === 'easy' ? 4000 :
                               this.difficulty === 'medium' ? 3000 : 2000;

        this.sequenceTimeout = setTimeout(() => {
            console.log('⏰ Sequence timeout - advancing due to missed note');
            this.sequenceIndex++;

            // Check if sequence is complete
            if (this.sequenceIndex >= this.currentSequence.length) {
                // Generate next sequence
                setTimeout(() => {
                    this.generateNextSequence();
                }, 1000);
            } else {
                // Set timeout for next note
                this.setSequenceTimeout();
            }
        }, timeoutDuration);
    }

    // Complete warmup session
    complete() {
        this.stop();
        if (this.gameEngine) {
            this.gameEngine.showSuccessMessage('🎉 Warmup Complete! Ready to play!');
        }
        console.log('✅ Warmup session completed successfully');
    }

    // Update progress display
    updateProgress() {
        if (!this.gameEngine) return;

        const progress = this.getProgress();
        const phase = this.phases[this.currentPhase];
        const timeRemaining = Math.max(0, this.totalDuration - (performance.now() - this.startTime) / 1000);
        const minutes = Math.floor(timeRemaining / 60);
        const seconds = Math.floor(timeRemaining % 60);

        const message = `🔥 Warmup: ${phase.name} (${minutes}:${seconds.toString().padStart(2, '0')} remaining)`;
        document.getElementById('notificationText').textContent = message;
    }

    // Phase 1 Patterns: Single notes and basic chords
    getPhase1Patterns() {
        return {
            easy: [
                // Simple C major scale right hand only
                {
                    notes: [
                        { midi: 60, hand: 'right' }, // C
                        { midi: 62, hand: 'right' }, // D
                        { midi: 64, hand: 'right' }, // E
                        { midi: 65, hand: 'right' }, // F
                        { midi: 67, hand: 'right' }, // G
                        { midi: 69, hand: 'right' }, // A
                        { midi: 71, hand: 'right' }, // B
                        { midi: 72, hand: 'right' }  // C
                    ],
                    rhythm: [1, 1, 1, 1, 1, 1, 1, 1]
                }
            ],
            medium: [
                // Alternating hands, simple melody
                {
                    notes: [
                        { midi: 60, hand: 'right' },  // C
                        { midi: 48, hand: 'left' },   // C (octave lower)
                        { midi: 64, hand: 'right' },  // E
                        { midi: 52, hand: 'left' },   // E
                        { midi: 67, hand: 'right' },  // G
                        { midi: 55, hand: 'left' },   // G
                        { midi: 72, hand: 'right' },  // C
                        { midi: 60, hand: 'left' }    // C
                    ],
                    rhythm: [1.5, 0.5, 1.5, 0.5, 1.5, 0.5, 1.5, 0.5]
                }
            ],
            difficult: [
                // Faster alternating with more notes
                {
                    notes: [
                        { midi: 60, hand: 'right' }, { midi: 48, hand: 'left' },
                        { midi: 62, hand: 'right' }, { midi: 50, hand: 'left' },
                        { midi: 64, hand: 'right' }, { midi: 52, hand: 'left' },
                        { midi: 65, hand: 'right' }, { midi: 53, hand: 'left' },
                        { midi: 67, hand: 'right' }, { midi: 55, hand: 'left' },
                        { midi: 69, hand: 'right' }, { midi: 57, hand: 'left' },
                        { midi: 71, hand: 'right' }, { midi: 59, hand: 'left' },
                        { midi: 72, hand: 'right' }, { midi: 60, hand: 'left' }
                    ],
                    rhythm: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]
                }
            ]
        };
    }

    // Phase 2 Patterns: Broken chords
    getPhase2Patterns() {
        return {
            easy: [
                // Simple broken C major chord
                {
                    notes: [
                        { midi: 60, hand: 'left' },   // C
                        { midi: 64, hand: 'right' },  // E
                        { midi: 67, hand: 'left' },   // G
                        { midi: 72, hand: 'right' },  // C
                        { midi: 67, hand: 'left' },   // G
                        { midi: 64, hand: 'right' },  // E
                        { midi: 60, hand: 'left' },   // C
                        { midi: 64, hand: 'right' }   // E
                    ],
                    rhythm: [1, 1, 1, 1, 1, 1, 1, 1]
                }
            ],
            medium: [
                // I-IV-V progression with broken chords
                {
                    notes: [
                        // C major broken
                        { midi: 60, hand: 'left' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'left' }, { midi: 72, hand: 'right' },
                        // F major broken
                        { midi: 65, hand: 'left' }, { midi: 69, hand: 'right' }, { midi: 72, hand: 'left' }, { midi: 77, hand: 'right' },
                        // G major broken
                        { midi: 67, hand: 'left' }, { midi: 71, hand: 'right' }, { midi: 74, hand: 'left' }, { midi: 79, hand: 'right' },
                        // Back to C
                        { midi: 60, hand: 'left' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'left' }, { midi: 72, hand: 'right' }
                    ],
                    rhythm: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]
                }
            ],
            difficult: [
                // Faster broken chords with more complex patterns
                {
                    notes: [
                        // C major arpeggio
                        { midi: 60, hand: 'left' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'left' }, { midi: 72, hand: 'right' },
                        { midi: 67, hand: 'left' }, { midi: 64, hand: 'right' }, { midi: 60, hand: 'left' },
                        // F major arpeggio
                        { midi: 65, hand: 'right' }, { midi: 69, hand: 'left' }, { midi: 72, hand: 'right' }, { midi: 77, hand: 'left' },
                        { midi: 72, hand: 'right' }, { midi: 69, hand: 'left' }, { midi: 65, hand: 'right' },
                        // G major arpeggio
                        { midi: 67, hand: 'left' }, { midi: 71, hand: 'right' }, { midi: 74, hand: 'left' }, { midi: 79, hand: 'right' },
                        { midi: 74, hand: 'left' }, { midi: 71, hand: 'right' }, { midi: 67, hand: 'left' }
                    ],
                    rhythm: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6]
                }
            ]
        };
    }

    // Phase 3 Patterns: Alberti bass
    getPhase3Patterns() {
        return {
            easy: [
                // Simple alberti bass C major
                {
                    notes: [
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'right' }], // C + E
                        [{ midi: 67, hand: 'left' }, { midi: 67, hand: 'right' }], // G + G
                        [{ midi: 64, hand: 'left' }, { midi: 64, hand: 'right' }], // E + E
                        [{ midi: 67, hand: 'left' }, { midi: 60, hand: 'right' }], // G + C
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'right' }], // C + E
                        [{ midi: 67, hand: 'left' }, { midi: 67, hand: 'right' }], // G + G
                        [{ midi: 64, hand: 'left' }, { midi: 64, hand: 'right' }], // E + E
                        [{ midi: 67, hand: 'left' }, { midi: 60, hand: 'right' }]  // G + C
                    ],
                    rhythm: [1, 1, 1, 1, 1, 1, 1, 1]
                }
            ],
            medium: [
                // Alberti bass with melody
                {
                    notes: [
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }], // C + C
                        [{ midi: 64, hand: 'left' }, { midi: 74, hand: 'right' }], // E + D
                        [{ midi: 67, hand: 'left' }, { midi: 76, hand: 'right' }], // G + E
                        [{ midi: 64, hand: 'left' }, { midi: 77, hand: 'right' }], // E + F
                        [{ midi: 60, hand: 'left' }, { midi: 79, hand: 'right' }], // C + G
                        [{ midi: 64, hand: 'left' }, { midi: 77, hand: 'right' }], // E + F
                        [{ midi: 67, hand: 'left' }, { midi: 76, hand: 'right' }], // G + E
                        [{ midi: 64, hand: 'left' }, { midi: 74, hand: 'right' }]  // E + D
                    ],
                    rhythm: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]
                }
            ],
            difficult: [
                // Complex alberti with chromatic passing tones
                {
                    notes: [
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }], // C + C
                        [{ midi: 64, hand: 'left' }, { midi: 74, hand: 'right' }], // E + D
                        [{ midi: 66, hand: 'left' }, { midi: 76, hand: 'right' }], // F# + E
                        [{ midi: 67, hand: 'left' }, { midi: 77, hand: 'right' }], // G + F
                        [{ midi: 69, hand: 'left' }, { midi: 79, hand: 'right' }], // A + G
                        [{ midi: 67, hand: 'left' }, { midi: 77, hand: 'right' }], // G + F
                        [{ midi: 66, hand: 'left' }, { midi: 76, hand: 'right' }], // F# + E
                        [{ midi: 64, hand: 'left' }, { midi: 74, hand: 'right' }]  // E + D
                    ],
                    rhythm: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6]
                }
            ]
        };
    }

    // Phase 4 Patterns: Full chord progressions
    getPhase4Patterns() {
        return {
            easy: [
                // Simple blocked chords I-IV-V-I
                {
                    notes: [
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 72, hand: 'right' }], // C chord + C melody
                        [{ midi: 65, hand: 'left' }, { midi: 69, hand: 'left' }, { midi: 72, hand: 'left' }, { midi: 77, hand: 'right' }], // F chord + F melody
                        [{ midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 74, hand: 'left' }, { midi: 79, hand: 'right' }], // G chord + G melody
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 72, hand: 'right' }]  // C chord + C melody
                    ],
                    rhythm: [2, 2, 2, 2]
                }
            ],
            medium: [
                // Walking bass with chord tones
                {
                    notes: [
                        // C major with walking bass
                        [{ midi: 48, hand: 'left' }, { midi: 60, hand: 'right' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'right' }],
                        [{ midi: 50, hand: 'left' }, { midi: 60, hand: 'right' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'right' }],
                        [{ midi: 52, hand: 'left' }, { midi: 65, hand: 'right' }, { midi: 69, hand: 'right' }, { midi: 72, hand: 'right' }],
                        [{ midi: 53, hand: 'left' }, { midi: 65, hand: 'right' }, { midi: 69, hand: 'right' }, { midi: 72, hand: 'right' }],
                        [{ midi: 55, hand: 'left' }, { midi: 67, hand: 'right' }, { midi: 71, hand: 'right' }, { midi: 74, hand: 'right' }],
                        [{ midi: 57, hand: 'left' }, { midi: 67, hand: 'right' }, { midi: 71, hand: 'right' }, { midi: 74, hand: 'right' }],
                        [{ midi: 60, hand: 'left' }, { midi: 60, hand: 'right' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'right' }],
                        [{ midi: 59, hand: 'left' }, { midi: 60, hand: 'right' }, { midi: 64, hand: 'right' }, { midi: 67, hand: 'right' }]
                    ],
                    rhythm: [1, 1, 1, 1, 1, 1, 1, 1]
                }
            ],
            difficult: [
                // Complex chord progressions with counterpoint
                {
                    notes: [
                        // C major 7 with melody
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 74, hand: 'right' }],
                        // F major 7
                        [{ midi: 65, hand: 'left' }, { midi: 69, hand: 'left' }, { midi: 72, hand: 'left' }, { midi: 76, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 65, hand: 'left' }, { midi: 69, hand: 'left' }, { midi: 72, hand: 'left' }, { midi: 76, hand: 'left' }, { midi: 79, hand: 'right' }],
                        // G7
                        [{ midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 74, hand: 'left' }, { midi: 77, hand: 'left' }, { midi: 79, hand: 'right' }],
                        [{ midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 74, hand: 'left' }, { midi: 77, hand: 'left' }, { midi: 77, hand: 'right' }],
                        // C major 7 resolution
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 60, hand: 'left' }, { midi: 64, hand: 'left' }, { midi: 67, hand: 'left' }, { midi: 71, hand: 'left' }, { midi: 76, hand: 'right' }]
                    ],
                    rhythm: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2]
                }
            ]
        };
    }

    // Phase 5 Patterns: Advanced coordination
    getPhase5Patterns() {
        return {
            easy: [
                // Simple boogie woogie pattern
                {
                    notes: [
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 60, hand: 'left' }, { midi: 74, hand: 'right' }],
                        [{ midi: 62, hand: 'left' }, { midi: 76, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 65, hand: 'left' }, { midi: 79, hand: 'right' }],
                        [{ midi: 67, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 69, hand: 'left' }, { midi: 76, hand: 'right' }],
                        [{ midi: 71, hand: 'left' }, { midi: 74, hand: 'right' }]
                    ],
                    rhythm: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]
                }
            ],
            medium: [
                // Syncopated rhythms with chord changes
                {
                    notes: [
                        // C with syncopation
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }],
                        [{ midi: 60, hand: 'left' }, { midi: 74, hand: 'right' }],
                        [{ midi: 67, hand: 'left' }],
                        // F
                        [{ midi: 65, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 69, hand: 'left' }],
                        [{ midi: 65, hand: 'left' }, { midi: 79, hand: 'right' }],
                        [{ midi: 72, hand: 'left' }],
                        // G
                        [{ midi: 67, hand: 'left' }, { midi: 79, hand: 'right' }],
                        [{ midi: 71, hand: 'left' }],
                        [{ midi: 67, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 74, hand: 'left' }],
                        // C resolution
                        [{ midi: 60, hand: 'left' }, { midi: 76, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }],
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 67, hand: 'left' }]
                    ],
                    rhythm: [0.6, 0.3, 0.6, 0.3, 0.6, 0.3, 0.6, 0.3, 0.6, 0.3, 0.6, 0.3, 0.6, 0.3, 0.6, 0.3]
                }
            ],
            difficult: [
                // Complex polyrhythms and advanced patterns
                {
                    notes: [
                        // Fast alberti with melody
                        [{ midi: 60, hand: 'left' }, { midi: 72, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }],
                        [{ midi: 67, hand: 'left' }, { midi: 74, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }],
                        [{ midi: 60, hand: 'left' }, { midi: 76, hand: 'right' }],
                        [{ midi: 64, hand: 'left' }],
                        [{ midi: 67, hand: 'left' }, { midi: 77, hand: 'right' }],
                        [{ midi: 69, hand: 'left' }],
                        // Chromatic run
                        [{ midi: 71, hand: 'left' }, { midi: 79, hand: 'right' }],
                        [{ midi: 72, hand: 'left' }],
                        [{ midi: 74, hand: 'left' }, { midi: 81, hand: 'right' }],
                        [{ midi: 76, hand: 'left' }],
                        [{ midi: 77, hand: 'left' }, { midi: 83, hand: 'right' }],
                        [{ midi: 79, hand: 'left' }],
                        [{ midi: 81, hand: 'left' }, { midi: 84, hand: 'right' }],
                        [{ midi: 83, hand: 'left' }]
                    ],
                    rhythm: [0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2, 0.4, 0.2]
                }
            ]
        };
    }
}

// Export for use in other modules
window.WarmupEngine = WarmupEngine;
