// Game Engine - Coordinates all components and manages game modes
class GameEngine {
    constructor() {
        this.midiHandler = null;
        this.pianoView = null;
        this.fallingNotesEngine = null;
        this.songManager = null;
        
        // Game state
        this.currentMode = 'free-play'; // 'free-play', 'guided-lessons', 'chord-practice'
        this.isPlaying = false;
        this.isPaused = false;

        // Hand practice settings
        this.handMode = 'both'; // 'left', 'right', 'both'
        
        // Score and statistics
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.totalNotes = 0;
        this.correctNotes = 0;
        this.wrongNotes = 0;
        
        // Settings
        this.speed = 1.0;
        this.strictMode = true; // Block progression on wrong notes
        
        // Current song data
        this.currentSong = null;
        this.currentNoteIndex = 0;
        this.songStarting = false; // Waiting for C4 to start song
        this.startCountdown = null; // Countdown timer
        
        // Chord practice
        this.currentChord = null;
        this.chordNotes = [];
        this.chordLearningMode = true; // true = learning (shows chord name), false = testing (hides chord name)
        this.progressionMode = false; // true = practice chord progressions, false = single chords
        this.currentProgression = null;
        this.progressionIndex = 0;

        // Theory study
        this.currentTheoryQuestion = null;
        this.theoryQuestionsAnswered = 0;
        this.theoryCorrectAnswers = 0;

        // Chord detection for learning mode
        this.chordDetector = null;
        this.currentlyPressedNotes = new Set();
        this.detectedChord = null;
        this.chordDisplayTimeout = null;

        // Warmup engine
        this.warmupEngine = null;

        // Song filtering
        this.currentDifficultyFilter = 'all';

        // Theory questions database
        this.theoryQuestions = [
            {
                question: "What interval is between C and G?",
                options: ["Perfect 5th", "Major 6th", "Perfect 4th", "Major 3rd"],
                correct: 0,
                explanation: "C to G is a Perfect 5th (7 semitones). This is one of the most consonant intervals!",
                interval: [60, 67] // C4 to G4
            },
            {
                question: "What interval is between C and E?",
                options: ["Major 3rd", "Perfect 4th", "Perfect 5th", "Major 6th"],
                correct: 0,
                explanation: "C to E is a Major 3rd (4 semitones). This forms the basis of major chords!",
                interval: [60, 64] // C4 to E4
            },
            {
                question: "What interval is between C and F?",
                options: ["Perfect 4th", "Perfect 5th", "Major 3rd", "Major 6th"],
                correct: 0,
                explanation: "C to F is a Perfect 4th (5 semitones). This is the inversion of a perfect 5th!",
                interval: [60, 65] // C4 to F4
            },
            {
                question: "What interval is between C and Eb?",
                options: ["Minor 3rd", "Major 3rd", "Perfect 4th", "Perfect 5th"],
                correct: 0,
                explanation: "C to Eb is a Minor 3rd (3 semitones). This forms the basis of minor chords!",
                interval: [60, 63] // C4 to Eb4
            },
            {
                question: "What interval is between C and A?",
                options: ["Major 6th", "Perfect 5th", "Perfect 4th", "Major 3rd"],
                correct: 0,
                explanation: "C to A is a Major 6th (9 semitones). This is less consonant than a perfect 5th!",
                interval: [60, 69] // C4 to A4
            },
            {
                question: "How many semitones are in a perfect 5th?",
                options: ["7", "5", "4", "9"],
                correct: 0,
                explanation: "A perfect 5th contains 7 semitones (C-C#, D-D#, E-F, F-F#, G-G#, A-A#, B-C).",
                interval: null
            },
            {
                question: "How many semitones are in a major 3rd?",
                options: ["4", "3", "5", "7"],
                correct: 0,
                explanation: "A major 3rd contains 4 semitones (C-D-D#-E). This is the building block of major chords!",
                interval: null
            },
            {
                question: "What is the formula for a major chord?",
                options: ["1 - 3 - 5", "1 - ♭3 - 5", "1 - 3 - ♭5", "1 - ♭3 - ♭5"],
                correct: 0,
                explanation: "Major chords use the formula 1 - 3 - 5 (root, major 3rd, perfect 5th).",
                interval: null
            },
            {
                question: "What is the formula for a minor chord?",
                options: ["1 - ♭3 - 5", "1 - 3 - 5", "1 - 3 - ♭5", "1 - ♭3 - ♭5"],
                correct: 0,
                explanation: "Minor chords use the formula 1 - ♭3 - 5 (root, minor 3rd, perfect 5th).",
                interval: null
            },
            {
                question: "What makes a chord 'dominant'?",
                options: ["♭7 interval", "7 interval", "6 interval", "9 interval"],
                correct: 0,
                explanation: "Dominant chords contain a ♭7 interval (like C7 = C-E-G-B♭). This creates tension!",
                interval: null
            }
        ];

        // Chord progressions database
        this.chordProgressions = [
            {
                name: 'I-IV-V (Basic Pop)',
                chords: ['C Major', 'F Major', 'G Major'],
                description: 'Classic pop progression'
            },
            {
                name: 'I-vi-IV-V (Pop Standard)',
                chords: ['C Major', 'A Minor', 'F Major', 'G Major'],
                description: 'Most popular chord progression'
            },
            {
                name: 'ii-V-I (Jazz)',
                chords: ['Dm7', 'G7', 'C Major7'],
                description: 'Jazz turnaround'
            },
            {
                name: 'I-V-vi-IV (Pop Hit)',
                chords: ['C Major', 'G Major', 'A Minor', 'F Major'],
                description: 'Many hit songs use this'
            },
            {
                name: 'vi-IV-I-V (Sad Song)',
                chords: ['A Minor', 'F Major', 'C Major', 'G Major'],
                description: 'Emotional progression'
            },
            {
                name: 'Blues I-IV-V',
                chords: ['C7', 'F7', 'G7'],
                description: 'Basic blues progression'
            }
        ];
        
        this.initialize();
    }

    async initialize() {
        // Initialize components
        this.midiHandler = new MIDIHandler();
        this.pianoView = new PianoView('pianoCanvas');
        this.songManager = new SongManager();
        this.midiManager = new MIDIManager(this.songManager);
        this.songPlayer = new SongPlayer(this.midiHandler.audioSynth);
        this.fallingNotesEngine = new FallingNotesEngine('fallingNotesCanvas', this.pianoView, this);

        // Initialize chord detector
        this.chordDetector = new ChordDetector();

        // Initialize warmup engine
        this.warmupEngine = new WarmupEngine(this);

        // Set up event listeners
        this.setupEventListeners();

        // Initialize MIDI with keyboard fallback
        await this.midiHandler.initializeWithFallback();

        // Synchronize canvases after initialization to ensure proper alignment
        this.synchronizeCanvases();

        // Update UI
        this.updateUI();
    }

    setupEventListeners() {
        // MIDI events
        this.midiHandler.on('noteOn', (note, velocity) => {
            this.handleNoteOn(note, velocity);
        });
        
        this.midiHandler.on('noteOff', (note) => {
            this.handleNoteOff(note);
        });
        
        this.midiHandler.on('statusChange', (status, message) => {
            this.updateMIDIStatus(status, message);
        });
        
        // UI controls - now handled by dropdowns in main.js
        
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.pause();
        });
        
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.restart();
        });

        // Right panel restart button
        document.getElementById('rightPanelRestartBtn').addEventListener('click', () => {
            this.restart();
        });

        document.getElementById('speedSlider').addEventListener('input', (e) => {
            this.setSpeed(parseFloat(e.target.value));
        });
    }

    // Handle note press
    handleNoteOn(note, velocity) {
        console.log(`Note pressed: ${note} (${this.midiHandler.getNoteNameFromMIDI(note)})`);

        // Track pressed notes for chord detection
        this.currentlyPressedNotes.add(note);

        // Check falling notes engine FIRST to determine if this is a properly timed hit
        const hitResult = this.fallingNotesEngine.handleNoteHit(note);

        // Handle based on current mode
        switch (this.currentMode) {
            case 'free-play':
                this.handleFreePlayNote(note);
                break;
            case 'guided-lessons':
                this.handleGuidedLessonNote(note, hitResult);
                break;
            case 'chord-practice':
                this.handleChordPracticeNote(note, hitResult);
                break;
        }

        // Handle successful falling note hits
        if (hitResult) {
            this.handleNoteHit(hitResult);
        }

        // Detect chords in guided lessons mode when learning mode is active
        if (this.currentMode === 'guided-lessons' && this.fallingNotesEngine.learningMode) {
            this.detectAndDisplayChord();
        }
    }

    // Handle note release
    handleNoteOff(note) {
        // Remove from pressed notes tracking
        this.currentlyPressedNotes.delete(note);

        this.pianoView.deactivateKey(note);

        // Clear chord display if no notes are pressed
        if (this.currentlyPressedNotes.size === 0 && this.detectedChord) {
            this.clearChordDisplay();
        }
    }

    // Handle note hit in falling notes
    handleNoteHit(hitResult) {
        const { note, accuracy } = hitResult;
        
        // Update score
        let points = 0;
        switch (accuracy) {
            case 'perfect':
                points = 100;
                this.combo++;
                break;
            case 'good':
                points = 50;
                this.combo++;
                break;
            case 'miss':
                points = 0;
                this.combo = 0;
                break;
        }
        
        this.score += points * (1 + this.combo * 0.1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.totalNotes++;
        
        if (accuracy !== 'miss') {
            this.correctNotes++;
        } else {
            this.wrongNotes++;
        }
        
        this.updateUI();
    }

    // Free Play Mode
    handleFreePlayNote(note) {
        // Check if warmup is active
        if (this.warmupEngine && this.warmupEngine.isActive) {
            // Handle warmup note
            const hitResult = this.fallingNotesEngine.handleNoteHit(note);
            if (hitResult) {
                this.handleNoteHit(hitResult);
                this.warmupEngine.handleNotePlayed(note, hitResult.accuracy);
            }
            // Note: warmup progress is updated continuously by the warmup engine's update loop
        } else {
            // Normal free play - just show the note
            this.pianoView.activateKey(note, this.pianoView.colors.correctNote);
        }
    }

    // Guided Lessons Mode
    handleGuidedLessonNote(note, hitResult) {
        if (!this.currentSong) return;

        // Check if waiting for C4 to start song
        if (this.songStarting) {
            if (note === 60) { // C4 (middle C)
                this.startSongCountdown();
            } else {
                // Wrong note - show hint
                this.showErrorMessage('Press C4 (middle C) to start the song!');
            }
            return;
        }

        if (!this.isPlaying) return;

        const expectedNote = this.getCurrentExpectedNote();

        if (expectedNote && note === expectedNote.note) {
            // Correct note - only highlight if it was a properly timed hit
            if (hitResult) {
                this.pianoView.activateKey(note, this.pianoView.colors.correctNote);
                this.score += 10;
                this.combo++;
                this.correctNotes++;
                this.currentNoteIndex++;

                // Check if song is complete
                if (this.currentNoteIndex >= this.currentSong.notes.length) {
                    this.songComplete();
                } else {
                    this.updateExpectedNotes();
                }
            } else {
                // Correct note but poorly timed - show as wrong
                this.pianoView.markAsWrong(note);
                this.score -= 5;
                this.combo = 0;
                this.wrongNotes++;
                this.showErrorMessage('Too early/late! Watch the falling note timing.');
            }
        } else {
            // Wrong note
            this.pianoView.markAsWrong(note);
            this.score -= 5;
            this.combo = 0;
            this.wrongNotes++;

            if (this.strictMode) {
                // Don't advance - stay on current note
                this.showErrorMessage('Wrong note! Try again.');
            }
        }

        this.updateUI();
    }

    // Start the 3-second countdown after C4 is pressed
    startSongCountdown() {
        this.songStarting = false;
        let countdown = 3;

        document.getElementById('notificationText').textContent = `Starting in ${countdown}...`;

        this.startCountdown = setInterval(() => {
            countdown--;
            if (countdown > 0) {
                document.getElementById('notificationText').textContent = `Starting in ${countdown}...`;
            } else {
                // Countdown finished - start the song
                clearInterval(this.startCountdown);
                this.startCountdown = null;
                this.start();
                this.updateExpectedNotes();
                console.log('Song started after countdown!');
            }
        }, 1000);
    }

    // Chord Practice Mode
    handleChordPracticeNote(note, hitResult) {
        if (this.progressionMode) {
            this.handleProgressionNote(note);
        } else {
            this.handleSingleChordNote(note);
        }
    }

    // Handle single chord practice
    handleSingleChordNote(note) {
        if (!this.currentChord) {
            this.generateRandomChord();
            return;
        }

        // Track which chord notes are pressed
        if (this.currentChord.notes.includes(note)) {
            // For chord practice, we highlight the key when pressed (timing less critical than melody)
            this.pianoView.activateKey(note, this.pianoView.colors.correctNote);
            this.chordNotes.push(note);

            // Check if all chord notes are pressed
            if (this.chordNotes.length === this.currentChord.notes.length) {
                // All notes pressed - success!
                this.score += 50;
                this.combo++;
                this.correctNotes++;
                this.showSuccessMessage(`Great! ${this.currentChord.name} chord completed!`);

                // Generate new chord after delay
                setTimeout(() => {
                    this.generateRandomChord();
                }, 2000);
            }
        } else {
            // Wrong note for this chord
            this.pianoView.markAsWrong(note);
            this.score -= 10;
            this.combo = 0;
            this.wrongNotes++;
        }

        this.updateUI();
    }

    // Handle progression practice
    handleProgressionNote(note) {
        if (!this.currentProgression || !this.currentChord) {
            this.startRandomProgression();
            return;
        }

        // Track which chord notes are pressed
        if (this.currentChord.notes.includes(note)) {
            this.pianoView.activateKey(note, this.pianoView.colors.correctNote);
            this.chordNotes.push(note);

            // Check if all chord notes are pressed
            if (this.chordNotes.length === this.currentChord.notes.length) {
                // Chord completed - move to next chord in progression
                this.score += 75;
                this.combo++;
                this.correctNotes++;
                this.showSuccessMessage(`Great! ${this.currentChord.name} completed!`);

                // Move to next chord in progression
                setTimeout(() => {
                    this.nextProgressionChord();
                }, 1500);
            }
        } else {
            // Wrong note for this chord
            this.pianoView.markAsWrong(note);
            this.score -= 15;
            this.combo = 0;
            this.wrongNotes++;
        }

        this.updateUI();
    }

    // Set game mode
    setMode(mode) {
        console.log(`🎮 Switching to mode: ${mode}`);
        this.currentMode = mode;
        this.stop();
        this.reset();

        // Update panel title
        const panelTitle = document.getElementById('rightPanelTitle');
        if (panelTitle) {
            switch (mode) {
                case 'guided-lessons':
                    panelTitle.textContent = 'Guided Lessons';
                    break;
                case 'chord-practice':
                    panelTitle.textContent = 'Chord Practice';
                    break;
                case 'theory-study':
                    panelTitle.textContent = 'Music Theory';
                    break;
                default:
                    panelTitle.textContent = 'Free Play';
            }
        }

        // Show/hide right panel sections using CSS classes
        const songSection = document.querySelector('.right-panel-song');
        const chordSection = document.querySelector('.right-panel-chord');
        const theorySection = document.querySelector('.right-panel-theory');
        const warmupSection = document.querySelector('.right-panel-warmup');

        // Hide all sections first
        if (songSection) songSection.classList.add('hidden');
        if (chordSection) chordSection.classList.add('hidden');
        if (theorySection) theorySection.classList.add('hidden');
        if (warmupSection) warmupSection.classList.add('hidden');

        // Show appropriate section based on mode
        if (mode === 'guided-lessons') {
            if (songSection) {
                songSection.classList.remove('hidden');
                this.showSongSelection(this.currentDifficultyFilter);
                console.log('📚 Song section shown for guided lessons');
            }
        } else if (mode === 'chord-practice') {
            if (chordSection) {
                chordSection.classList.remove('hidden');
                // Generate initial chord to display
                this.generateRandomChord();
                console.log('🎵 Chord section shown for chord practice');
            }
        } else if (mode === 'theory-study') {
            if (theorySection) {
                theorySection.classList.remove('hidden');
                // Start first theory question
                this.startTheoryQuiz();
                console.log('🎓 Theory section shown for theory study');
            }
        } else {
            // Free play mode - show warmup section if warmup toggle is enabled
            const warmupToggle = document.getElementById('warmupModeToggle');
            if (warmupToggle && warmupToggle.checked && warmupSection) {
                warmupSection.classList.remove('hidden');
                this.updateWarmupPanel();
                console.log('🔥 Warmup section shown for free play');
            }
        }

        // Update instruction text
        this.updateInstructions();

        console.log(`✅ Mode changed to: ${mode}`);
    }

    // Show song selection
    showSongSelection(difficultyFilter = 'all') {
        const songPanel = document.getElementById('songPanel');
        const songList = document.getElementById('songList');

        // Add MIDI import section if it doesn't exist
        if (!document.getElementById('midiImportSection')) {
            const importSection = document.createElement('div');
            importSection.id = 'midiImportSection';
            importSection.className = 'midi-import-section';
            importSection.innerHTML = `
                <div class="import-header">
                    <h5>🎵 Import MIDI Files</h5>
                    <input type="file" id="midiFileInput" accept=".mid,.midi" style="display: none;">
                    <button id="importMidiBtn" class="import-btn">📁 Choose MIDI File</button>
                </div>
                <div id="importStatus" class="import-status hidden"></div>
            `;
            songPanel.insertBefore(importSection, songList);
        }

        // Setup MIDI import event listeners
        this.setupMIDIImportListeners();

        // Setup difficulty filter event listeners
        this.setupDifficultyFilterListeners();

        // Clear and populate song list
        songList.innerHTML = '';

        const allSongs = this.songManager.getAllSongs();

        // Filter songs based on difficulty
        const songs = difficultyFilter === 'all'
            ? allSongs
            : allSongs.filter(song => song.difficulty === difficultyFilter);

        songs.forEach(song => {
            const songItem = document.createElement('div');
            songItem.className = 'song-item';

            // Add different styling for imported songs
            const isImported = song.source === 'midi-import';
            const icon = isImported ? '🎵' : '🎼';

            songItem.innerHTML = `
                <div class="song-header">
                    <span class="song-icon">${icon}</span>
                    <h4>${song.title}</h4>
                    <span class="song-difficulty difficulty-${song.difficulty}">${song.difficulty}</span>
                </div>
                <div class="song-actions">
                    <button class="listen-btn" data-song-id="${song.id}">🔊 Listen</button>
                </div>
                ${isImported ? `<div class="song-source">Imported from: ${song.originalFilename}</div>` : ''}
            `;

            // Song selection (click on the item)
            songItem.addEventListener('click', (e) => {
                // Don't select if clicking on the listen button
                if (!e.target.classList.contains('listen-btn')) {
                    this.selectSong(song.id, songItem);
                }
            });

            // Listen button functionality
            const listenBtn = songItem.querySelector('.listen-btn');
            listenBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent song selection
                this.toggleSongPlayback(song);
            });

            songList.appendChild(songItem);
        });
    }

    // Select a song
    selectSong(songId, songItemElement = null) {
        try {
            this.currentSong = this.songManager.setCurrentSong(songId);

            // Validate song data
            if (!this.currentSong || !this.currentSong.notes || !Array.isArray(this.currentSong.notes)) {
                throw new Error('Invalid song data: missing or malformed notes array');
            }

            // Validate each note
            for (let i = 0; i < this.currentSong.notes.length; i++) {
                const note = this.currentSong.notes[i];
                if (typeof note.note !== 'number' || typeof note.time !== 'number') {
                    throw new Error(`Invalid note at index ${i}: missing note number or time`);
                }
                if (note.note < 0 || note.note > 127) {
                    throw new Error(`Invalid MIDI note ${note.note} at index ${i}: must be 0-127`);
                }
            }

            this.currentNoteIndex = 0;
            this.songStarting = true; // Wait for C4 to start
            this.startCountdown = null;

            // Update UI - highlight selected song
            document.querySelectorAll('.song-item').forEach(item => {
                item.classList.remove('selected');
            });

            // If songItemElement is provided, use it directly; otherwise find it
            const selectedItem = songItemElement || document.querySelector(`.song-item:has(button[data-song-id="${songId}"])`);
            if (selectedItem) {
                selectedItem.classList.add('selected');
            }

            // Load song into falling notes engine (this modifies the notes with delay for guided lessons)
            this.fallingNotesEngine.loadNoteSequence(this.currentSong.notes);

            // Create modified song with the same modified notes for SongPlayer
            // This ensures both systems use identical timing references
            const modifiedSong = {
                ...this.currentSong,
                notes: this.fallingNotesEngine.notes.map(note => ({
                    note: note.note,
                    time: note.time,
                    duration: note.duration
                }))
            };

            // Load modified song into song player with timingOffset = 0
            // Since both systems now use the same modified times
            this.songPlayer.loadSong(modifiedSong);
            this.songPlayer.timingOffset = 0;

            // Clear expected notes until song starts
            this.pianoView.clearExpectedKeys();

            // Update instructions
            document.getElementById('notificationText').textContent = 'Press C4 (middle C) to start the song! (You can also click "Listen" to hear it first)';

            console.log(`Song selected: ${this.currentSong.title} - Waiting for C4 to start`);
        } catch (error) {
            console.error('Failed to select song:', error);
            this.showErrorMessage(`Failed to load song: ${error.message}`);
            this.currentSong = null;
        }
    }

    // Start playing
    start() {
        if (this.currentMode === 'guided-lessons' && !this.currentSong) {
            this.showErrorMessage('Please select a song first!');
            return;
        }

        this.isPlaying = true;
        this.isPaused = false;

        if (this.currentMode === 'guided-lessons') {
            // Guided lessons: Only start falling notes (visual guide) - no audio
            this.fallingNotesEngine.start();
        } else if (this.currentMode === 'chord-practice') {
            // Chord practice: Start both falling notes and song player
            const sharedStartTime = performance.now();
            this.fallingNotesEngine.start(sharedStartTime);
            this.songPlayer.play(sharedStartTime);
        }

        this.updateUI();
        console.log('Game started');
    }

    // Pause game
    pause() {
        this.isPaused = !this.isPaused;

        if (this.currentMode === 'guided-lessons' || this.currentMode === 'chord-practice') {
            this.fallingNotesEngine.pause();
            this.songPlayer.pause();
        }

        document.getElementById('pauseBtn').textContent = this.isPaused ? 'Resume' : 'Pause';
        this.updateUI();
    }

    // Stop game
    stop() {
        this.isPlaying = false;
        this.isPaused = false;

        // Clear any pending countdown
        if (this.startCountdown) {
            clearInterval(this.startCountdown);
            this.startCountdown = null;
        }

        this.fallingNotesEngine.stop();

        document.getElementById('pauseBtn').textContent = '⏸️ Pause';
        this.updateUI();
    }

    // Restart game
    restart() {
        this.reset();

        // For guided lessons, don't auto-start - wait for C4
        if (this.currentMode !== 'guided-lessons') {
            this.start();
        }
    }

    // Reset game state
    reset() {
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.totalNotes = 0;
        this.correctNotes = 0;
        this.wrongNotes = 0;
        this.currentNoteIndex = 0;
        this.chordNotes = [];

        // Reset song starting state for guided lessons
        if (this.currentMode === 'guided-lessons' && this.currentSong) {
            this.songStarting = true;
            this.startCountdown = null;
            // Clear expected notes until song starts again
            this.pianoView.clearExpectedKeys();
            // Update instructions
            document.getElementById('notificationText').textContent = 'Press C4 (middle C) to start the song!';
        }

        // Keep current speed setting - don't reset it
        this.fallingNotesEngine.reset();
        this.pianoView.clearAllKeys();

        this.updateUI();
    }

    // Set speed
    setSpeed(speed) {
        this.speed = speed;
        this.fallingNotesEngine.setSpeed(speed);
        document.getElementById('speedValue').textContent = speed.toFixed(1) + 'x';
    }

    // Set hand practice mode
    setHandMode(handMode) {
        console.log(`🤝 Hand mode changed to: ${handMode}`);
        this.handMode = handMode;

        // Reload current song with new hand filter
        if (this.currentSong) {
            this.fallingNotesEngine.loadNoteSequence(this.currentSong.notes);
        }
    }

    // Force synchronization between falling notes and piano canvases
    synchronizeCanvases() {
        console.log('🔄 Synchronizing canvas coordinates...');

        // Force both canvases to resize to ensure they have the same width
        if (this.fallingNotesEngine && this.fallingNotesEngine.resize) {
            this.fallingNotesEngine.resize();
        }

        if (this.pianoView && this.pianoView.resize) {
            this.pianoView.resize();
        }

        // Redraw everything to ensure proper alignment
        if (this.pianoView && this.pianoView.draw) {
            this.pianoView.draw();
        }

        console.log('✅ Canvas synchronization complete');
    }

    // Get current expected note
    getCurrentExpectedNote() {
        if (!this.currentSong || this.currentNoteIndex >= this.currentSong.notes.length) {
            return null;
        }
        return this.currentSong.notes[this.currentNoteIndex];
    }

    // Handle when a note is missed (called by falling notes engine)
    onNoteMissed(missedNote) {
        if (this.currentMode !== 'guided-lessons' || !this.currentSong) return;

        // Count this as a missed note for scoring
        this.wrongNotes++;
        this.totalNotes++;
        this.combo = 0; // Reset combo on miss

        // For visual guidance, we advance the expected note when any note is missed
        // This keeps the blue key highlighting working independently of scoring
        const expectedNote = this.getCurrentExpectedNote();
        if (expectedNote) {
            // Advance to the next note to keep visual guidance working
            this.currentNoteIndex++;

            // Update expected notes for the next note
            this.updateExpectedNotes();

            // Check if song is complete
            if (this.currentNoteIndex >= this.currentSong.notes.length) {
                this.songComplete();
            }
        }

        this.updateUI();
    }

    // Update expected notes display
    updateExpectedNotes() {
        const currentTime = (performance.now() - this.fallingNotesEngine.startTime) / 1000;

        // Find ALL notes that should have expected key highlighting
        const expectedNotes = this.fallingNotesEngine.notes.filter(note => {
            // Notes that are approaching (within 45 pixels of piano keys)
            if (!note.hit && !note.missed &&
                Math.abs(note.y - this.fallingNotesEngine.pianoKeyY) <= 45) {
                return true;
            }

            // Notes that have been hit but are still within their duration period
            if (note.hit && !note.missed) {
                const noteEndTime = note.time + note.duration;
                return currentTime <= noteEndTime;
            }

            return false;
        });

        // Highlight all keys that have expected notes
        const expectedKeys = expectedNotes.map(note => note.note);
        if (expectedKeys.length > 0) {
            this.pianoView.setExpectedKeys(expectedKeys);
        } else {
            this.pianoView.clearExpectedKeys();
        }
    }

    // Generate random chord for practice
    generateRandomChord() {
        const chords = [
            // Basic Triads
            { name: 'C Major', notes: [60, 64, 67], formula: '1 - 3 - 5' },
            { name: 'D Major', notes: [62, 66, 69], formula: '1 - 3 - 5' },
            { name: 'E Major', notes: [64, 68, 71], formula: '1 - 3 - 5' },
            { name: 'F Major', notes: [65, 69, 72], formula: '1 - 3 - 5' },
            { name: 'G Major', notes: [67, 71, 74], formula: '1 - 3 - 5' },
            { name: 'A Major', notes: [69, 73, 76], formula: '1 - 3 - 5' },
            { name: 'B Major', notes: [71, 75, 78], formula: '1 - 3 - 5' },
            { name: 'C Minor', notes: [60, 63, 67], formula: '1 - ♭3 - 5' },
            { name: 'D Minor', notes: [62, 65, 69], formula: '1 - ♭3 - 5' },
            { name: 'E Minor', notes: [64, 67, 71], formula: '1 - ♭3 - 5' },
            { name: 'F Minor', notes: [65, 68, 72], formula: '1 - ♭3 - 5' },
            { name: 'G Minor', notes: [67, 70, 74], formula: '1 - ♭3 - 5' },
            { name: 'A Minor', notes: [69, 72, 76], formula: '1 - ♭3 - 5' },
            { name: 'B Minor', notes: [71, 74, 78], formula: '1 - ♭3 - 5' },

            // 7th Chords
            { name: 'C7', notes: [60, 64, 67, 70], formula: '1 - 3 - 5 - ♭7' },
            { name: 'Dm7', notes: [62, 65, 69, 72], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'Em7', notes: [64, 67, 71, 74], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'F Major7', notes: [65, 69, 72, 76], formula: '1 - 3 - 5 - 7' },
            { name: 'G7', notes: [67, 71, 74, 77], formula: '1 - 3 - 5 - ♭7' },
            { name: 'Am7', notes: [69, 72, 76, 79], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'Bdim7', notes: [71, 74, 77, 80], formula: '1 - ♭3 - ♭5 - ♭♭7' },

            // Suspended Chords
            { name: 'Csus2', notes: [60, 62, 67], formula: '1 - 2 - 5' },
            { name: 'Dsus4', notes: [62, 67, 69], formula: '1 - 4 - 5' },
            { name: 'Esus4', notes: [64, 69, 71], formula: '1 - 4 - 5' },
            { name: 'Fsus2', notes: [65, 67, 72], formula: '1 - 2 - 5' },
            { name: 'Gsus4', notes: [67, 72, 74], formula: '1 - 4 - 5' },
            { name: 'Asus2', notes: [69, 71, 76], formula: '1 - 2 - 5' },

            // Added Tone Chords
            { name: 'C6', notes: [60, 64, 67, 69], formula: '1 - 3 - 5 - 6' },
            { name: 'Dm6', notes: [62, 65, 69, 71], formula: '1 - ♭3 - 5 - 6' },
            { name: 'E7', notes: [64, 68, 71, 74], formula: '1 - 3 - 5 - ♭7' },
            { name: 'F9', notes: [65, 69, 72, 76, 79], formula: '1 - 3 - 5 - ♭7 - 9' },
            { name: 'G6', notes: [67, 71, 74, 76], formula: '1 - 3 - 5 - 6' },
            { name: 'A7', notes: [69, 73, 76, 79], formula: '1 - 3 - 5 - ♭7' },

            // Other Common Chords
            { name: 'C Augmented', notes: [60, 64, 68], formula: '1 - 3 - ♯5' },
            { name: 'D Diminished', notes: [62, 65, 68], formula: '1 - ♭3 - ♭5' },
            { name: 'E Augmented', notes: [64, 68, 72], formula: '1 - 3 - ♯5' },
            { name: 'F Diminished', notes: [65, 68, 71], formula: '1 - ♭3 - ♭5' }
        ];

        this.currentChord = chords[Math.floor(Math.random() * chords.length)];
        this.chordNotes = [];

        // Update chord chart panel
        this.updateChordChart();

        // Handle learning vs testing mode
        if (this.chordLearningMode) {
            // Learning mode: Show chord name and highlight notes
            this.pianoView.highlightChord(this.currentChord.notes);
            document.getElementById('notificationText').textContent =
                `Play the ${this.currentChord.name} chord. Notes: ${this.currentChord.notes.map(n =>
                    this.midiHandler.getNoteNameFromMIDI(n)).join(', ')}`;
        } else {
            // Testing mode: Show chord name but don't highlight notes
            this.pianoView.clearAllKeys();
            document.getElementById('notificationText').textContent =
                `🎯 Find and play the ${this.currentChord.name} chord`;
        }
    }

    // Update chord chart panel
    updateChordChart() {
        if (!this.currentChord) return;

        // Update chord name
        const chordNameElement = document.getElementById('chordName');
        if (chordNameElement) {
            chordNameElement.textContent = this.currentChord.name;
        }

        // Update chord notes
        const chordNotesElement = document.getElementById('chordNotes');
        if (chordNotesElement) {
            chordNotesElement.textContent = this.currentChord.notes.map(n =>
                this.midiHandler.getNoteNameFromMIDI(n)).join(', ');
        }

        // Update chord formula
        const chordFormulaElement = document.getElementById('chordFormula');
        if (chordFormulaElement) {
            chordFormulaElement.textContent = this.currentChord.formula;
        }

        // Draw chord diagram
        this.drawChordDiagram();
    }

    // Draw chord diagram on canvas
    drawChordDiagram() {
        const canvas = document.getElementById('chordDiagramCanvas');
        if (!canvas || !this.currentChord) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        // Clear canvas
        ctx.clearRect(0, 0, width, height);

        // Draw 2 octaves (14 white keys) to show all chord notes
        const keyWidth = width / 14; // 14 white keys in 2 octaves
        const keyHeight = height - 10;

        // Draw white keys
        for (let i = 0; i < 14; i++) {
            ctx.fillStyle = '#f8f8f8';
            ctx.fillRect(i * keyWidth, 5, keyWidth - 1, keyHeight);
            ctx.strokeStyle = '#ccc';
            ctx.lineWidth = 1;
            ctx.strokeRect(i * keyWidth, 5, keyWidth - 1, keyHeight);
        }

        // Draw black keys at correct positions for 2 octaves
        // Pattern repeats every 7 white keys: C#, D#, F#, G#, A#
        const blackKeyPattern = [1, 2, 4, 5, 6]; // Relative to each group of 7 whites
        for (let octave = 0; octave < 2; octave++) {
            const octaveOffset = octave * 7;
            blackKeyPattern.forEach(pos => {
                const absolutePos = octaveOffset + pos;
                const x = absolutePos * keyWidth - keyWidth / 4;
                ctx.fillStyle = '#333';
                ctx.fillRect(x, 5, keyWidth / 2, keyHeight * 0.6);
                ctx.strokeStyle = '#000';
                ctx.strokeRect(x, 5, keyWidth / 2, keyHeight * 0.6);
            });
        }

        // Highlight chord notes - find their actual positions
        this.currentChord.notes.forEach(note => {
            // Find the octave and note within octave
            const octave = Math.floor(note / 12) - 1; // C4 = 60, so octave 0 for C4-C5, octave 1 for C5-C6
            const noteInOctave = note % 12;

            // Map to visual position (0-13 for 14 white keys)
            let visualPosition;

            if (noteInOctave === 0) { // C
                visualPosition = octave * 7;
            } else if (noteInOctave === 1) { // C#
                visualPosition = octave * 7 + 1;
            } else if (noteInOctave === 2) { // D
                visualPosition = octave * 7 + 1;
            } else if (noteInOctave === 3) { // D#
                visualPosition = octave * 7 + 2;
            } else if (noteInOctave === 4) { // E
                visualPosition = octave * 7 + 2;
            } else if (noteInOctave === 5) { // F
                visualPosition = octave * 7 + 3;
            } else if (noteInOctave === 6) { // F#
                visualPosition = octave * 7 + 4;
            } else if (noteInOctave === 7) { // G
                visualPosition = octave * 7 + 4;
            } else if (noteInOctave === 8) { // G#
                visualPosition = octave * 7 + 5;
            } else if (noteInOctave === 9) { // A
                visualPosition = octave * 7 + 5;
            } else if (noteInOctave === 10) { // A#
                visualPosition = octave * 7 + 6;
            } else if (noteInOctave === 11) { // B
                visualPosition = octave * 7 + 6;
            }

            // Check if it's a black key
            const isBlackKey = [1, 3, 6, 8, 10].includes(noteInOctave);

            if (isBlackKey) {
                // Black key - find the correct position
                const blackKeyIndex = [1, 3, 6, 8, 10].indexOf(noteInOctave);
                const blackPositions = [1, 2, 4, 5, 6, 8, 9, 11, 12, 13]; // All black key positions in 2 octaves
                const actualPos = octave * 7 + blackPositions[blackKeyIndex + octave * 5];

                const x = actualPos * keyWidth - keyWidth / 4;
                ctx.fillStyle = '#667eea';
                ctx.fillRect(x, 5, keyWidth / 2, keyHeight * 0.6);
                ctx.strokeStyle = '#4a5ac7';
                ctx.lineWidth = 2;
                ctx.strokeRect(x, 5, keyWidth / 2, keyHeight * 0.6);
            } else {
                // White key
                const x = visualPosition * keyWidth;
                ctx.fillStyle = '#667eea';
                ctx.fillRect(x, 5, keyWidth - 1, keyHeight);
                ctx.strokeStyle = '#4a5ac7';
                ctx.lineWidth = 2;
                ctx.strokeRect(x, 5, keyWidth - 1, keyHeight);
            }
        });

        // Add octave labels
        ctx.fillStyle = '#666';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('C4', 3.5 * keyWidth, height - 2);
        ctx.fillText('C5', 10.5 * keyWidth, height - 2);
    }

    // Song completed
    songComplete() {
        this.stop();
        this.showSuccessMessage(`🎉 Song completed! Score: ${Math.round(this.score)}`);
        console.log('Song completed!');
    }

    // Update MIDI status display
    updateMIDIStatus(status, message) {
        const statusElement = document.getElementById('midiStatus');
        const statusText = document.getElementById('midiStatusText');
        const statusIcon = document.getElementById('midiStatusIcon');
        const keyboardLayout = document.getElementById('keyboardLayout');

        if (statusElement && statusText) {
            statusText.textContent = message;
            statusElement.className = `midi-status ${status}`;

            // Update icon based on status
            if (statusIcon) {
                const icons = {
                    'connecting': '⚡',
                    'connected': '🎹',
                    'keyboard': '⌨️',
                    'error': '❌',
                    'disconnected': '🔌'
                };
                statusIcon.textContent = icons[status] || '⚡';
            }
        }

        // Show/hide keyboard layout based on input method
        if (keyboardLayout) {
            if (status === 'keyboard') {
                keyboardLayout.classList.remove('hidden');
            } else if (status === 'connected') {
                keyboardLayout.classList.add('hidden');
            }
            // For other statuses (error, disconnected), keep current visibility
        }
    }

    // Update UI elements
    updateUI() {
        document.getElementById('scoreValue').textContent = Math.round(this.score);
        document.getElementById('comboValue').textContent = this.combo + 'x';
        
        const accuracy = this.totalNotes > 0 ? 
            ((this.correctNotes / this.totalNotes) * 100).toFixed(1) : 100;
        document.getElementById('accuracyValue').textContent = accuracy + '%';
    }

    // Update instructions based on mode
    updateInstructions() {
        const notificationText = document.getElementById('notificationText');

        switch (this.currentMode) {
            case 'free-play':
                notificationText.textContent = 'Free Play Mode: Press any keys to play!';
                break;
            case 'guided-lessons':
                notificationText.textContent = 'Guided Lessons: Select a song to begin.';
                break;
            case 'chord-practice':
                notificationText.textContent = 'Chord Practice: Play all the highlighted notes simultaneously.';
                break;
        }
    }

    // Show success message
    showSuccessMessage(message) {
        const notificationText = document.getElementById('notificationText');
        notificationText.textContent = message;
        notificationText.style.color = '#4CAF50';

        setTimeout(() => {
            this.updateInstructions();
            notificationText.style.color = '';
        }, 3000);
    }

    // Show error message
    showErrorMessage(message) {
        const notificationText = document.getElementById('notificationText');
        notificationText.textContent = message;
        notificationText.style.color = '#F44336';

        setTimeout(() => {
            this.updateInstructions();
            notificationText.style.color = '';
        }, 2000);
    }

    // Start a random chord progression
    startRandomProgression() {
        this.currentProgression = this.chordProgressions[Math.floor(Math.random() * this.chordProgressions.length)];
        this.progressionIndex = 0;

        console.log(`Starting progression: ${this.currentProgression.name}`);

        // Start with the first chord
        this.setCurrentProgressionChord();

        // Show progression info
        if (this.chordLearningMode) {
            document.getElementById('notificationText').textContent =
                `${this.currentProgression.name}: Play ${this.currentChord.name} (1/${this.currentProgression.chords.length})`;
        } else {
            document.getElementById('notificationText').textContent =
                `🎯 ${this.currentProgression.name}: Find chord ${this.progressionIndex + 1}/${this.currentProgression.chords.length}`;
        }
    }

    // Move to the next chord in the progression
    nextProgressionChord() {
        this.progressionIndex++;

        if (this.progressionIndex >= this.currentProgression.chords.length) {
            // Progression completed!
            this.score += 200; // Bonus for completing progression
            this.showSuccessMessage(`🎉 Progression completed! +200 bonus points!`);

            // Start a new random progression after delay
            setTimeout(() => {
                this.startRandomProgression();
            }, 3000);
        } else {
            // Move to next chord
            this.setCurrentProgressionChord();

            // Update notification
            if (this.chordLearningMode) {
                document.getElementById('notificationText').textContent =
                    `${this.currentProgression.name}: Play ${this.currentChord.name} (${this.progressionIndex + 1}/${this.currentProgression.chords.length})`;
            } else {
                document.getElementById('notificationText').textContent =
                    `🎯 ${this.currentProgression.name}: Find chord ${this.progressionIndex + 1}/${this.currentProgression.chords.length}`;
            }
        }
    }

    // Set the current chord for the progression
    setCurrentProgressionChord() {
        const chordName = this.currentProgression.chords[this.progressionIndex];
        this.currentChord = this.getChordByName(chordName);
        this.chordNotes = [];

        // Update chord chart
        this.updateChordChart();

        // Handle learning vs testing mode
        if (this.chordLearningMode) {
            this.pianoView.highlightChord(this.currentChord.notes);
        } else {
            this.pianoView.clearAllKeys();
        }
    }

    // Get chord data by name
    getChordByName(chordName) {
        const allChords = [
            // Basic Triads
            { name: 'C Major', notes: [60, 64, 67], formula: '1 - 3 - 5' },
            { name: 'D Major', notes: [62, 66, 69], formula: '1 - 3 - 5' },
            { name: 'E Major', notes: [64, 68, 71], formula: '1 - 3 - 5' },
            { name: 'F Major', notes: [65, 69, 72], formula: '1 - 3 - 5' },
            { name: 'G Major', notes: [67, 71, 74], formula: '1 - 3 - 5' },
            { name: 'A Major', notes: [69, 73, 76], formula: '1 - 3 - 5' },
            { name: 'B Major', notes: [71, 75, 78], formula: '1 - 3 - 5' },
            { name: 'C Minor', notes: [60, 63, 67], formula: '1 - ♭3 - 5' },
            { name: 'D Minor', notes: [62, 65, 69], formula: '1 - ♭3 - 5' },
            { name: 'E Minor', notes: [64, 67, 71], formula: '1 - ♭3 - 5' },
            { name: 'F Minor', notes: [65, 68, 72], formula: '1 - ♭3 - 5' },
            { name: 'G Minor', notes: [67, 70, 74], formula: '1 - ♭3 - 5' },
            { name: 'A Minor', notes: [69, 72, 76], formula: '1 - ♭3 - 5' },
            { name: 'B Minor', notes: [71, 74, 78], formula: '1 - ♭3 - 5' },

            // 7th Chords
            { name: 'C7', notes: [60, 64, 67, 70], formula: '1 - 3 - 5 - ♭7' },
            { name: 'Dm7', notes: [62, 65, 69, 72], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'Em7', notes: [64, 67, 71, 74], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'F Major7', notes: [65, 69, 72, 76], formula: '1 - 3 - 5 - 7' },
            { name: 'G7', notes: [67, 71, 74, 77], formula: '1 - 3 - 5 - ♭7' },
            { name: 'Am7', notes: [69, 72, 76, 79], formula: '1 - ♭3 - 5 - ♭7' },
            { name: 'Bdim7', notes: [71, 74, 77, 80], formula: '1 - ♭3 - ♭5 - ♭♭7' }
        ];

        return allChords.find(chord => chord.name === chordName);
    }

    // Start theory quiz
    startTheoryQuiz() {
        this.theoryQuestionsAnswered = 0;
        this.theoryCorrectAnswers = 0;
        this.nextTheoryQuestion();
    }

    // Load next theory question
    nextTheoryQuestion() {
        // Select random question
        this.currentTheoryQuestion = this.theoryQuestions[Math.floor(Math.random() * this.theoryQuestions.length)];

        // Update UI
        this.updateTheoryQuestion();

        // Enable buttons
        document.getElementById('nextTheoryBtn').disabled = true;
        document.getElementById('playIntervalBtn').disabled = false;

        // Clear any previous highlights
        document.querySelectorAll('.theory-option-btn').forEach(btn => {
            btn.classList.remove('correct', 'incorrect');
        });

        // Hide explanation
        document.getElementById('theoryExplanation').classList.add('hidden');
    }

    // Update theory question UI
    updateTheoryQuestion() {
        if (!this.currentTheoryQuestion) return;

        document.getElementById('theoryQuestion').textContent = this.currentTheoryQuestion.question;

        const optionsContainer = document.getElementById('theoryOptions');
        optionsContainer.innerHTML = '';

        this.currentTheoryQuestion.options.forEach((option, index) => {
            const button = document.createElement('button');
            button.className = 'theory-option-btn';
            button.textContent = option;
            button.setAttribute('data-answer', index);
            button.addEventListener('click', () => this.handleTheoryAnswer(index));
            optionsContainer.appendChild(button);
        });
    }

    // Handle theory answer selection
    handleTheoryAnswer(selectedIndex) {
        if (!this.currentTheoryQuestion) return;

        this.theoryQuestionsAnswered++;

        const isCorrect = selectedIndex === this.currentTheoryQuestion.correct;
        if (isCorrect) {
            this.theoryCorrectAnswers++;
            this.score += 100;
            this.showSuccessMessage('Correct! 🎉');
        } else {
            this.score -= 25;
            this.showErrorMessage('Incorrect. Try again!');
        }

        // Update UI
        this.updateUI();

        // Highlight correct/incorrect answers
        document.querySelectorAll('.theory-option-btn').forEach((btn, index) => {
            if (index === this.currentTheoryQuestion.correct) {
                btn.classList.add('correct');
            } else if (index === selectedIndex && !isCorrect) {
                btn.classList.add('incorrect');
            }
        });

        // Show explanation
        document.getElementById('explanationText').textContent = this.currentTheoryQuestion.explanation;
        document.getElementById('theoryExplanation').classList.remove('hidden');

        // Enable next button
        document.getElementById('nextTheoryBtn').disabled = false;
    }

    // Play interval for current question
    playInterval() {
        if (!this.currentTheoryQuestion || !this.currentTheoryQuestion.interval) return;

        const [note1, note2] = this.currentTheoryQuestion.interval;

        // Play first note (louder for theory study)
        this.midiHandler.audioSynth.playNote(note1, 0.8, 0.6);

        // Play second note after delay
        setTimeout(() => {
            this.midiHandler.audioSynth.playNote(note2, 0.8, 0.6);
        }, 500);
    }

    // Setup MIDI import event listeners
    setupMIDIImportListeners() {
        const importBtn = document.getElementById('importMidiBtn');
        const fileInput = document.getElementById('midiFileInput');
        const importStatus = document.getElementById('importStatus');

        if (importBtn && fileInput) {
            // Remove existing listeners to avoid duplicates
            importBtn.removeEventListener('click', this.handleImportClick);
            fileInput.removeEventListener('change', this.handleFileSelect);

            // Bind methods to this instance
            this.handleImportClick = () => {
                fileInput.click();
            };

            this.handleFileSelect = async (event) => {
                const file = event.target.files[0];
                if (!file) return;

                // Show processing status
                importStatus.classList.remove('hidden');
                importStatus.textContent = '🔄 Processing MIDI file...';
                importStatus.style.color = '#2196F3';

                try {
                    const song = await this.midiManager.importMIDIFile(file);

                    // Success
                    importStatus.textContent = `✅ Successfully imported "${song.title}" (${song.difficulty})`;
                    importStatus.style.color = '#4CAF50';

                    // Refresh song list with current filter
                    this.showSongSelection(this.currentDifficultyFilter);

                    // Hide status after 3 seconds
                    setTimeout(() => {
                        importStatus.classList.add('hidden');
                    }, 3000);

                } catch (error) {
                    // Error
                    importStatus.textContent = `❌ Import failed: ${error.message}`;
                    importStatus.style.color = '#F44336';
                    console.error('MIDI import error:', error);
                }

                // Clear file input
                fileInput.value = '';
            };

            // Add listeners
            importBtn.addEventListener('click', this.handleImportClick);
            fileInput.addEventListener('change', this.handleFileSelect);
        }
    }

    // Setup difficulty filter event listeners
    setupDifficultyFilterListeners() {
        const difficultyChips = document.querySelectorAll('.difficulty-chip');

        difficultyChips.forEach(chip => {
            // Remove existing listeners to avoid duplicates
            chip.removeEventListener('click', this.handleDifficultyFilter);

            // Bind method to this instance
            this.handleDifficultyFilter = (event) => {
                const selectedDifficulty = event.target.getAttribute('data-difficulty');

                // Update current filter
                this.currentDifficultyFilter = selectedDifficulty;

                // Update active state of chips
                document.querySelectorAll('.difficulty-chip').forEach(c => {
                    c.classList.remove('active');
                });
                event.target.classList.add('active');

                // Refresh song list with new filter
                this.showSongSelection(selectedDifficulty);
            };

            // Add listener
            chip.addEventListener('click', this.handleDifficultyFilter);
        });
    }

    // Toggle song playback for listening
    toggleSongPlayback(song) {
        // If currently playing a different song, stop it first
        if (this.songPlayer.isPlaying && this.songPlayer.currentSong?.id !== song.id) {
            this.songPlayer.stop();
            // Stop falling notes animation for previous song
            this.fallingNotesEngine.stop();
        }

        // If the same song is playing, pause it
        if (this.songPlayer.isPlaying && this.songPlayer.currentSong?.id === song.id) {
            this.songPlayer.pause();
            // Pause falling notes animation
            this.fallingNotesEngine.pause();
            this.updateListenButton(song.id, 'paused');
            return;
        }

        // If the same song is paused, resume it
        if (this.songPlayer.isPaused && this.songPlayer.currentSong?.id === song.id) {
            this.songPlayer.play();
            // Resume falling notes animation
            this.fallingNotesEngine.start();
            this.updateListenButton(song.id, 'playing');
            return;
        }

        // Load and play the new song (listening mode)
        this.songPlayer.loadSong(song, true); // true = listening mode

        // Calculate how long notes take to fall to piano keys and set timing offset
        const fallDuration = this.fallingNotesEngine.getFallDuration ? this.fallingNotesEngine.getFallDuration() : 4.0;
//        this.songPlayer.timingOffset = fallDuration; // Audio plays after fall duration
        this.songPlayer.timingOffset = 0; // Audio plays after fall duration

        this.songPlayer.setStateChangeCallback((state, status) => {
            this.updateListenButton(song.id, state);
            if (state === 'stopped') {
                // Stop falling notes when song ends
                this.fallingNotesEngine.stop();
                this.showSuccessMessage(`🎵 Finished listening to "${song.title}"`);
            }
        });

        // Start falling notes animation for listening (no delay)
        this.fallingNotesEngine.loadNoteSequence(song.notes, true); // true = listening mode

        // Use shared start time to ensure perfect synchronization
        const sharedStartTime = performance.now();
        this.fallingNotesEngine.start(sharedStartTime);
        this.songPlayer.play(sharedStartTime);

        this.updateListenButton(song.id, 'playing');

        this.showSuccessMessage(`🎵 Listening to "${song.title}" with synchronized falling notes...`);
    }

    // Update listen button appearance based on playback state
    updateListenButton(songId, state) {
        const listenBtn = document.querySelector(`button[data-song-id="${songId}"]`);
        if (!listenBtn) return;

        switch (state) {
            case 'playing':
                listenBtn.textContent = 'Listening...';
                listenBtn.style.background = '#28a745';
                break;
            case 'paused':
                listenBtn.textContent = 'Paused';
                listenBtn.style.background = '#ffc107';
                listenBtn.style.color = '#000';
                break;
            case 'stopped':
                listenBtn.textContent = 'Listen';
                listenBtn.style.background = '';
                listenBtn.style.color = '';
                break;
        }
    }

    // Detect and display chord in learning mode
    detectAndDisplayChord() {
        if (!this.chordDetector || this.currentlyPressedNotes.size < 3) {
            return; // Need at least 3 notes for a chord
        }

        const pressedNotesArray = Array.from(this.currentlyPressedNotes);
        const detectedChord = this.chordDetector.detectChord(pressedNotesArray);

        // Clear any existing timeout
        if (this.chordDisplayTimeout) {
            clearTimeout(this.chordDisplayTimeout);
        }

        if (detectedChord && detectedChord !== this.detectedChord) {
            // New chord detected
            this.detectedChord = detectedChord;
            this.displayChord(detectedChord);

            // Set timeout to clear chord display after 2 seconds of no new detection
            this.chordDisplayTimeout = setTimeout(() => {
                this.clearChordDisplay();
            }, 2000);
        } else if (!detectedChord && this.detectedChord) {
            // No chord detected but we had one before
            this.clearChordDisplay();
        }
    }

    // Display detected chord in the falling notes canvas
    displayChord(chord) {
        if (this.fallingNotesEngine) {
            this.fallingNotesEngine.displayChord(chord.name);
        }
    }

    // Clear chord display
    clearChordDisplay() {
        this.detectedChord = null;
        if (this.fallingNotesEngine) {
            this.fallingNotesEngine.clearChordDisplay();
        }
        if (this.chordDisplayTimeout) {
            clearTimeout(this.chordDisplayTimeout);
            this.chordDisplayTimeout = null;
        }
    }

    // Update warmup panel display
    updateWarmupPanel() {
        if (!this.warmupEngine) return;

        const phaseText = document.getElementById('warmupPhaseText');
        const timeText = document.getElementById('warmupTimeText');
        const startBtn = document.getElementById('startWarmupBtn');
        const stopBtn = document.getElementById('stopWarmupBtn');

        if (this.warmupEngine.isActive) {
            // Update phase
            const phase = this.warmupEngine.phases[this.warmupEngine.currentPhase];
            phaseText.textContent = phase ? phase.name : 'Unknown';

            // Update time remaining
            const timeRemaining = Math.max(0, this.warmupEngine.totalDuration - (performance.now() - this.warmupEngine.startTime) / 1000);
            const minutes = Math.floor(timeRemaining / 60);
            const seconds = Math.floor(timeRemaining % 60);
            timeText.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;

            // Update button states
            startBtn.disabled = true;
            stopBtn.disabled = false;
        } else {
            phaseText.textContent = 'Not Started';
            timeText.textContent = '0:00';
            startBtn.disabled = false;
            stopBtn.disabled = true;
        }
    }

    // Get game statistics
    getStats() {
        return {
            score: Math.round(this.score),
            combo: this.combo,
            maxCombo: this.maxCombo,
            totalNotes: this.totalNotes,
            correctNotes: this.correctNotes,
            wrongNotes: this.wrongNotes,
            accuracy: this.totalNotes > 0 ?
                ((this.correctNotes / this.totalNotes) * 100).toFixed(1) : 100
        };
    }
}

// Export for use in other modules
window.GameEngine = GameEngine;
