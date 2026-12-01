// Main application entry point
class PianoLearningApp {
    constructor() {
        this.gameEngine = null;
        this.panelStates = {
            leftPanel: true,
            middlePanel: true,
            rightPanel: true
        };
        this.keyboardRange = true; // true = 88-key, false = 66-key
        this.initialize();
    }

    async initialize() {
        console.log('🎹 Piano Learning App initializing...');

        try {
            // Load panel preferences
            this.loadPanelPreferences();

            // Initialize panel toggles
            this.initializePanelToggles();

            // Initialize the game engine FIRST
            this.gameEngine = new GameEngine();

            // Wait for MIDI initialization
            await this.gameEngine.midiHandler.initialize();

            // Now that game engine is ready, apply keyboard range
            this.updateKeyboardRange();

    // Initialize header controls AFTER game engine is ready
    this.initializeHeaderControls();

    // Initialize volume control
    this.initializeVolumeControl();

    console.log('✅ App initialized successfully!');

    // Show welcome message
    this.showWelcomeMessage();

        } catch (error) {
            console.error('❌ Failed to initialize app:', error);
            this.showError('Failed to initialize the piano learning app. Please refresh and try again.');
        }
    }

    showWelcomeMessage() {
        const notificationText = document.getElementById('notificationText');
        notificationText.textContent = '🎹 Welcome to Piano Learning App! Connect your USB MIDI keyboard and start playing!';

        setTimeout(() => {
            this.gameEngine.updateInstructions();
        }, 3000);
    }

    showError(message) {
        const notificationText = document.getElementById('notificationText');
        notificationText.textContent = `❌ Error: ${message}`;
        notificationText.style.color = '#F44336';
    }

    // Panel toggle functionality
    initializePanelToggles() {
        // Load keyboard range preference
        this.loadKeyboardRangePreference();

        // Set initial checkbox states
        document.getElementById('leftPanelToggle').checked = this.panelStates.leftPanel;
        document.getElementById('middlePanelToggle').checked = this.panelStates.middlePanel;
        document.getElementById('rightPanelToggle').checked = this.panelStates.rightPanel;
        document.getElementById('keyboardRangeToggle').checked = !this.keyboardRange; // Invert: true (88-key) = unchecked, false (66-key) = checked

        // Apply initial visibility
        this.updatePanelVisibility();

        // Note: Keyboard range will be applied after GameEngine is created

        // Add event listeners
        document.getElementById('leftPanelToggle').addEventListener('change', (e) => {
            this.panelStates.leftPanel = e.target.checked;
            this.updatePanelVisibility();
            this.savePanelPreferences();
        });

        document.getElementById('middlePanelToggle').addEventListener('change', (e) => {
            this.panelStates.middlePanel = e.target.checked;
            this.updatePanelVisibility();
            this.savePanelPreferences();
        });

        document.getElementById('rightPanelToggle').addEventListener('change', (e) => {
            this.panelStates.rightPanel = e.target.checked;
            this.updatePanelVisibility();
            this.savePanelPreferences();
        });

        document.getElementById('keyboardRangeToggle').addEventListener('change', (e) => {
            this.keyboardRange = !e.target.checked; // Invert: checked = 66-key (false), unchecked = 88-key (true)
            this.updateKeyboardRange();
            this.saveKeyboardRangePreference();
            this.updateKeyboardRangeDisplay();
        });

        // Learning mode toggle
        document.getElementById('learningModeToggle').addEventListener('change', (e) => {
            if (this.gameEngine && this.gameEngine.fallingNotesEngine) {
                this.gameEngine.fallingNotesEngine.learningMode = e.target.checked;
                console.log('Learning mode:', e.target.checked ? 'ON' : 'OFF');
            }
        });

        // Chord practice mode toggle
        document.getElementById('chordPracticeModeToggle').addEventListener('change', (e) => {
            if (this.gameEngine) {
                this.gameEngine.chordLearningMode = e.target.checked;
                console.log('Chord visual guide:', e.target.checked ? 'ON' : 'OFF');

                // Update toggle text
                const toggleText = e.target.nextElementSibling;
                toggleText.textContent = e.target.checked ? '🎨 Show Visual Guide' : '🧠 Test Mode';

                // If currently in chord practice mode, regenerate chord to apply new mode
                if (this.gameEngine.currentMode === 'chord-practice' && this.gameEngine.currentChord) {
                    this.gameEngine.generateRandomChord();
                }
            }
        });

        // Progression mode toggle
        document.getElementById('progressionModeToggle').addEventListener('change', (e) => {
            if (this.gameEngine) {
                this.gameEngine.progressionMode = e.target.checked;
                console.log('Progression mode:', e.target.checked ? 'ON' : 'OFF');

                // If currently in chord practice mode, start new progression or chord
                if (this.gameEngine.currentMode === 'chord-practice') {
                    if (e.target.checked) {
                        this.gameEngine.startRandomProgression();
                    } else {
                        this.gameEngine.generateRandomChord();
                    }
                }
            }
        });

        // Theory buttons
        document.getElementById('nextTheoryBtn').addEventListener('click', () => {
            if (this.gameEngine) {
                this.gameEngine.nextTheoryQuestion();
            }
        });

        document.getElementById('playIntervalBtn').addEventListener('click', () => {
            if (this.gameEngine) {
                this.gameEngine.playInterval();
            }
        });
    }

    updatePanelVisibility() {
        const leftPanel = document.querySelector('.left-panel');
        const gameArea = document.querySelector('.game-area');
        const rightPanel = document.querySelector('.right-panel');

        // Update visibility
        leftPanel.style.display = this.panelStates.leftPanel ? 'flex' : 'none';
        gameArea.style.display = this.panelStates.middlePanel ? 'flex' : 'none';
        rightPanel.style.display = this.panelStates.rightPanel ? 'flex' : 'none';

        // Update layout when panels are hidden
        const gameLayout = document.querySelector('.game-layout');
        const visiblePanels = [this.panelStates.leftPanel, this.panelStates.middlePanel, this.panelStates.rightPanel].filter(Boolean).length;

        if (visiblePanels === 0) {
            // If all panels are hidden, show a message
            gameLayout.innerHTML = '<div style="text-align: center; padding: 50px; color: #666;">Please enable at least one panel to continue using the app.</div>';
        } else if (visiblePanels === 1) {
            // Single panel - center it
            gameLayout.style.justifyContent = 'center';
        } else {
            // Multiple panels - normal layout
            gameLayout.style.justifyContent = 'space-between';
        }
    }

    loadPanelPreferences() {
        try {
            const saved = localStorage.getItem('pianoApp_panelStates');
            if (saved) {
                const parsed = JSON.parse(saved);
                // Validate the loaded data
                if (typeof parsed === 'object' && parsed !== null) {
                    this.panelStates = { ...this.panelStates, ...parsed };
                }
            }
        } catch (error) {
            console.warn('Failed to load panel preferences, using defaults:', error);
            // Reset to defaults if corrupted
            this.panelStates = {
                leftPanel: true,
                middlePanel: true,
                rightPanel: true
            };
        }
    }

    savePanelPreferences() {
        try {
            localStorage.setItem('pianoApp_panelStates', JSON.stringify(this.panelStates));
        } catch (error) {
            console.warn('Failed to save panel preferences:', error);
            // Could show user notification here
        }
    }

    // Keyboard range functionality
    loadKeyboardRangePreference() {
        try {
            const saved = localStorage.getItem('pianoApp_keyboardRange');
            if (saved !== null) {
                this.keyboardRange = JSON.parse(saved);
                console.log(`🎹 Loaded keyboard range preference: ${this.keyboardRange ? '88-key' : '66-key'}`);
            } else {
                console.log('🎹 No keyboard range preference found, using default: 88-key');
            }
        } catch (error) {
            console.warn('Failed to load keyboard range preference:', error);
            console.log('🎹 Using default keyboard range: 88-key');
        }
    }

    saveKeyboardRangePreference() {
        try {
            localStorage.setItem('pianoApp_keyboardRange', JSON.stringify(this.keyboardRange));
        } catch (error) {
            console.warn('Failed to save keyboard range preference:', error);
        }
    }

    updateKeyboardRange() {
        // Update piano view with new keyboard range
        if (this.gameEngine && this.gameEngine.pianoView) {
            console.log(`🎹 Setting keyboard range: ${this.keyboardRange ? '88-key' : '66-key'}`);
            this.gameEngine.pianoView.setKeyboardRange(this.keyboardRange);
            this.updateKeyboardRangeDisplay();
        } else {
            console.warn('⚠️ GameEngine or PianoView not ready for keyboard range update');
        }
    }

    updateKeyboardRangeDisplay() {
        const textElement = document.getElementById('keyboardRangeText');
        if (textElement) {
            textElement.textContent = this.keyboardRange ? '88-Key (Default)' : '66-Key (Compact)';
            console.log(`🎹 Updated display: ${textElement.textContent}`);
        }
    }

    // Header controls functionality
    initializeHeaderControls() {
        console.log('🎛️ Initializing header controls...');

        try {
            // Mode selector
            const modeSelect = document.getElementById('modeSelect');
            if (modeSelect) {
                modeSelect.addEventListener('change', (e) => {
                    const mode = e.target.value;
                    if (mode && this.gameEngine) {
                        this.gameEngine.setMode(mode);
                        console.log('✅ Mode changed to:', mode);
                    }
                });
            }

            // Hand selector
            const handSelect = document.getElementById('handSelect');
            if (handSelect) {
                handSelect.addEventListener('change', (e) => {
                    const hand = e.target.value;
                    if (hand && this.gameEngine) {
                        this.gameEngine.setHandMode(hand);
                        console.log('✅ Hand mode changed to:', hand);
                    }
                });
            }

            // Warmup controls
            const warmupToggle = document.getElementById('warmupModeToggle');
            const warmupDifficultySelect = document.getElementById('warmupDifficultySelect');

            if (warmupToggle && warmupDifficultySelect) {
                // Warmup mode toggle
                warmupToggle.addEventListener('change', (e) => {
                    const isEnabled = e.target.checked;
                    warmupDifficultySelect.disabled = !isEnabled;

                    if (this.gameEngine) {
                        // Update panel visibility when toggle changes
                        this.gameEngine.setMode('free-play');

                        if (this.gameEngine.warmupEngine) {
                            if (isEnabled) {
                                // Don't auto-start warmup, let user click Start button
                                console.log(`🔥 Warmup mode enabled - click Start to begin`);
                            } else {
                                // Stop warmup if running
                                this.gameEngine.warmupEngine.stop();
                                console.log('🛑 Warmup mode disabled');
                            }
                        }
                    }
                });

                // Warmup difficulty selector
                warmupDifficultySelect.addEventListener('change', (e) => {
                    const difficulty = e.target.value;
                    if (this.gameEngine && this.gameEngine.warmupEngine && this.gameEngine.warmupEngine.isActive) {
                        // Restart warmup with new difficulty
                        this.gameEngine.warmupEngine.start(difficulty);
                        console.log(`🔄 Warmup difficulty changed to: ${difficulty}`);
                    }
                });

                // Warmup control buttons
                const startWarmupBtn = document.getElementById('startWarmupBtn');
                const stopWarmupBtn = document.getElementById('stopWarmupBtn');

                if (startWarmupBtn && stopWarmupBtn) {
                    // Start warmup button
                    startWarmupBtn.addEventListener('click', () => {
                        if (this.gameEngine && this.gameEngine.warmupEngine) {
                            const difficulty = warmupDifficultySelect.value;
                            this.gameEngine.warmupEngine.start(difficulty);
                            console.log(`▶️ Started warmup with ${difficulty} difficulty`);
                        }
                    });

                    // Stop warmup button
                    stopWarmupBtn.addEventListener('click', () => {
                        if (this.gameEngine && this.gameEngine.warmupEngine) {
                            this.gameEngine.warmupEngine.stop();
                            console.log('⏹️ Stopped warmup');
                        }
                    });
                }
            }

            // Settings modal
            const settingsBtn = document.getElementById('settingsBtn');
            const settingsModal = document.getElementById('settingsModal');
            const settingsOverlay = document.getElementById('settingsOverlay');
            const settingsCloseBtn = document.getElementById('settingsCloseBtn');

            if (settingsBtn && settingsModal) {
                // Open settings modal
                settingsBtn.addEventListener('click', () => {
                    settingsModal.classList.remove('hidden');
                });

                // Close settings modal - overlay click
                if (settingsOverlay) {
                    settingsOverlay.addEventListener('click', () => {
                        settingsModal.classList.add('hidden');
                    });
                }

                // Close settings modal - close button
                if (settingsCloseBtn) {
                    settingsCloseBtn.addEventListener('click', () => {
                        settingsModal.classList.add('hidden');
                    });
                }
            }

            console.log('✅ Header controls initialized successfully');
        } catch (error) {
            console.error('❌ Failed to initialize header controls:', error);
        }
    }

    // Volume control functionality
    initializeVolumeControl() {
        console.log('🔊 Initializing volume control...');

        try {
            const volumeSlider = document.getElementById('volumeSlider');
            const volumeValue = document.getElementById('volumeValue');

            if (volumeSlider && volumeValue && this.gameEngine && this.gameEngine.midiHandler) {
                // Load saved volume preference
                const savedVolume = this.loadVolumePreference();
                volumeSlider.value = savedVolume;
                volumeValue.textContent = savedVolume + '%';

                // Apply initial volume
                const normalizedVolume = savedVolume / 100;
                this.gameEngine.midiHandler.audioSynth.setVolume(normalizedVolume);

                // Volume slider event listener
                volumeSlider.addEventListener('input', (e) => {
                    const volumePercent = parseInt(e.target.value);
                    const normalizedVolume = volumePercent / 100;

                    // Update display
                    volumeValue.textContent = volumePercent + '%';

                    // Apply volume to audio synthesizer (affects both piano and song playback)
                    this.gameEngine.midiHandler.audioSynth.setVolume(normalizedVolume);

                    // Save preference
                    this.saveVolumePreference(volumePercent);

                    console.log(`🔊 Volume set to: ${volumePercent}%`);
                });

                console.log('✅ Volume control initialized successfully');
            } else {
                console.warn('⚠️ Volume control elements not found or audio synth not ready');
            }
        } catch (error) {
            console.error('❌ Failed to initialize volume control:', error);
        }
    }

    // Load volume preference from localStorage
    loadVolumePreference() {
        try {
            const saved = localStorage.getItem('pianoApp_volume');
            if (saved !== null) {
                const volume = parseInt(saved);
                if (volume >= 0 && volume <= 100) {
                    console.log(`🔊 Loaded volume preference: ${volume}%`);
                    return volume;
                }
            }
        } catch (error) {
            console.warn('Failed to load volume preference:', error);
        }

        // Default volume
        console.log('🔊 No volume preference found, using default: 30%');
        return 30;
    }

    // Save volume preference to localStorage
    saveVolumePreference(volume) {
        try {
            localStorage.setItem('pianoApp_volume', volume.toString());
        } catch (error) {
            console.warn('Failed to save volume preference:', error);
        }
    }
}

// Global error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    // You could show a user-friendly error message here
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    // You could show a user-friendly error message here
});

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.pianoApp = new PianoLearningApp();

    // Resume audio context on first user interaction
    const resumeAudio = async () => {
        if (window.pianoApp && window.pianoApp.gameEngine && window.pianoApp.gameEngine.midiHandler) {
            await window.pianoApp.gameEngine.midiHandler.audioSynth.resume();
        }
        // Remove listeners after first interaction
        document.removeEventListener('click', resumeAudio);
        document.removeEventListener('keydown', resumeAudio);
        document.removeEventListener('touchstart', resumeAudio);
    };

    // Add listeners for user interaction to resume audio
    document.addEventListener('click', resumeAudio);
    document.addEventListener('keydown', resumeAudio);
    document.addEventListener('touchstart', resumeAudio);
});

// Cleanup on page unload to prevent memory leaks
window.addEventListener('beforeunload', () => {
    if (window.pianoApp && window.pianoApp.gameEngine) {
        // Stop any running animations
        if (window.pianoApp.gameEngine.fallingNotesEngine) {
            window.pianoApp.gameEngine.fallingNotesEngine.stop();
        }

        // Stop audio
        if (window.pianoApp.gameEngine.midiHandler && window.pianoApp.gameEngine.midiHandler.audioSynth) {
            window.pianoApp.gameEngine.midiHandler.audioSynth.stopAllNotes();
        }
    }
});

// Keyboard shortcuts for development/testing
document.addEventListener('keydown', (event) => {
    // Only enable shortcuts if no input is focused
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
    }
    
    switch (event.key.toLowerCase()) {
        case ' ': // Spacebar - pause/resume
            event.preventDefault();
            if (window.pianoApp && window.pianoApp.gameEngine) {
                window.pianoApp.gameEngine.pause();
            }
            break;
        case 'r': // R - restart
            event.preventDefault();
            if (window.pianoApp && window.pianoApp.gameEngine) {
                window.pianoApp.gameEngine.restart();
            }
            break;
        case '1': // 1 - Free Play
            event.preventDefault();
            if (window.pianoApp && window.pianoApp.gameEngine) {
                window.pianoApp.gameEngine.setMode('free-play');
            }
            break;
        case '2': // 2 - Guided Lessons
            event.preventDefault();
            if (window.pianoApp && window.pianoApp.gameEngine) {
                window.pianoApp.gameEngine.setMode('guided-lessons');
            }
            break;
        case '3': // 3 - Chord Practice
            event.preventDefault();
            if (window.pianoApp && window.pianoApp.gameEngine) {
                window.pianoApp.gameEngine.setMode('chord-practice');
            }
            break;
    }
});

// Performance monitoring (for development)
if (window.performance && window.performance.memory) {
    setInterval(() => {
        const memInfo = window.performance.memory;
        console.log(`Memory: ${(memInfo.usedJSHeapSize / 1048576).toFixed(2)}MB used, ${(memInfo.totalJSHeapSize / 1048576).toFixed(2)}MB total`);
    }, 5000);
}

// Export for debugging
window.PianoLearningApp = PianoLearningApp;
