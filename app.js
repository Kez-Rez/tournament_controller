// Application lifecycle and shared state. Feature handlers live in controllers/.
class TournamentApp {
    constructor() {
        this.tournament = null;
        this.currentPhase = null;
        this.timerInterval = null;
        this.persistentSkillCategories = []; // Categories that persist across tournaments
        this.defaultSkillCategoryId = null; // Default category for untagged players
        this.suppressPlacementWarning = false; // Session flag for placement validation warning
        this.timerSoundEnabled = true; // Timer sound alert enabled by default
        this.darkModeEnabled = false; // Dark mode disabled by default
        this.undoManager = new UndoManager(); // Undo/redo functionality
    }

    init() {
        console.log('Tournament Controller initializing...');

        // Load persistent skill categories and default category
        this.persistentSkillCategories = storage.loadSkillCategories();
        this.defaultSkillCategoryId = storage.loadDefaultSkillCategory();

        // Load UI preferences (sound, dark mode)
        this.timerSoundEnabled = storage.loadTimerSoundSetting();
        this.darkModeEnabled = storage.loadDarkModeSetting();
        this.applyDarkMode();
        this.updateSoundIcon();

        // Enable Tournament Settings tab immediately (contains UI preferences)
        ui.enableTab('round-control');

        // Setup tab navigation
        this.setupTabNavigation();

        // Setup tournament setup handlers
        this.setupTournamentSetupHandlers();

        // Setup player management handlers
        console.log('Setting up player management handlers...');
        this.setupPlayerManagementHandlers();

        // Setup pairing handlers
        console.log('Setting up pairing handlers...');
        this.setupPairingHandlers();

        // Setup results and timer handlers
        console.log('Setting up results handlers...');
        this.setupResultsHandlers();

        // Setup tournament notes handlers
        console.log('Setting up notes handlers...');
        this.setupNotesHandlers();

        // Setup persistent category handlers
        console.log('Setting up persistent category handlers...');
        this.setupPersistentCategoryHandlers();

        // Setup UI preference handlers (dark mode, sound)
        console.log('Setting up UI preference handlers...');
        this.setupUIPreferenceHandlers();

        // Setup preset handlers
        console.log('Setting up preset handlers...');
        this.setupPresetHandlers();

        // Render persistent categories
        this.renderPersistentCategories();

        // Render saved presets
        this.renderPresetsList();

        // Setup browser close confirmation
        this.setupBrowserCloseConfirmation();

        // Setup keyboard shortcuts (undo/redo/save)
        this.setupKeyboardShortcuts();

        // Check for saved state (this will call initializeDefaultPhase if no saved state)
        this.checkForSavedState();

        console.log('Tournament Controller ready!');
    }

    setupBrowserCloseConfirmation() {
        window.addEventListener('pagehide', () => { if (this.tournament) storage.save(this.tournament); });
        window.addEventListener('beforeunload', (event) => {
            // Only show warning if there's an active tournament
            if (this.tournament) {
                // Standard way to trigger browser confirmation dialog
                event.preventDefault();
                // Chrome requires returnValue to be set
                event.returnValue = '';

                // Some browsers support custom message (though most modern browsers ignore it)
                return '';
            }
        });
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (event) => {
            // Ctrl+Z or Cmd+Z - Undo
            if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
                event.preventDefault();
                this.performUndo();
            }
            // Ctrl+Y or Cmd+Y or Ctrl+Shift+Z - Redo
            else if ((event.ctrlKey || event.metaKey) && (event.key === 'y' || (event.key === 'z' && event.shiftKey))) {
                event.preventDefault();
                this.performRedo();
            }
            // Ctrl+S or Cmd+S - Manual Save
            else if ((event.ctrlKey || event.metaKey) && event.key === 's') {
                event.preventDefault();
                this.manualSave();
            }
        });
    }

    performUndo() {
        if (!this.undoManager.canUndo()) {
            ui.showNotification('Nothing to undo', 'info');
            return;
        }

        const state = this.undoManager.undo(this.tournament);
        if (state) {
            try {
                // Restore tournament state
                this.tournament = storage.importFromJSON(state.tournament);
                this.currentPhase = this.tournament.getCurrentPhase();

                // Refresh UI
                this.refreshUI();

                // Save restored state
                this.saveState();

                ui.showNotification(`Undone: ${state.description}`, 'success');
            } catch (error) {
                console.error('Failed to undo:', error);
                ui.showNotification('Failed to undo action', 'error');
            }
        }
    }

    performRedo() {
        if (!this.undoManager.canRedo()) {
            ui.showNotification('Nothing to redo', 'info');
            return;
        }

        const state = this.undoManager.redo(this.tournament);
        if (state) {
            try {
                // Restore tournament state
                this.tournament = storage.importFromJSON(state.tournament);
                this.currentPhase = this.tournament.getCurrentPhase();

                // Refresh UI
                this.refreshUI();

                // Save restored state
                this.saveState();

                ui.showNotification(`Redone: ${state.description}`, 'success');
            } catch (error) {
                console.error('Failed to redo:', error);
                ui.showNotification('Failed to redo action', 'error');
            }
        }
    }

    manualSave() {
        if (this.tournament) {
            this.saveState();
            ui.showNotification('Tournament saved', 'success');
        } else {
            ui.showNotification('No tournament to save', 'warning');
        }
    }

    setupTabNavigation() {
        const tabButtons = document.querySelectorAll('.tab-button');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const tabName = button.getAttribute('data-tab');
                if (!button.disabled) {
                    ui.switchTab(tabName);
                }
            });
        });
    }

    checkForSavedState() {
        if (storage.hasSavedState()) {
            ui.showModal('recovery-modal');

            document.getElementById('continue-tournament-btn').onclick = () => {
                this.loadSavedTournament();
                ui.hideAllModals();
            };

            document.getElementById('start-new-tournament-btn').onclick = () => {
                storage.clear();
                this.initializeDefaultPhase();
                ui.hideAllModals();
            };
        } else {
            // No saved state, initialize default phase
            this.initializeDefaultPhase();
        }
    }

    initializeDefaultPhase() {
        if (!this.tournament) {
            this.phases = [new Phase('Phase 1', 'swiss', 'bo1', 1)];
            ui.renderPhasesList(this.phases);
        }
    }

    loadSavedTournament() {
        this.tournament = storage.load();

        if (this.tournament) {
            this.currentPhase = this.tournament.getCurrentPhase();
            console.log('Loaded tournament:', this.tournament.name);

            // Sync persistent skill categories with loaded tournament
            // This ensures new categories created in a previous session are available
            if (this.currentPhase && this.persistentSkillCategories.length > 0) {
                this.currentPhase.skillCategories = JSON.parse(JSON.stringify(this.persistentSkillCategories));
            }

            // Update UI
            this.refreshUI();
        }
    }

    clearRoundViews() {
        document.querySelectorAll('[id^="round-p"][id$="-tab"]').forEach(tab => tab.remove());
    }

    refreshUI() {
        if (!this.tournament) return;
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.clearRoundViews();

        // Enable tabs
        ui.enableTab('players');
        ui.enableTab('round-control');
        ui.enableTab('standings');

        // Update header
        ui.renderTournamentHeader(this.tournament);

        // Update button visibility
        document.getElementById('launch-tournament-btn').style.display = 'none';
        document.getElementById('restart-tournament-btn').style.display = 'inline-block';

        if (this.currentPhase) {
            // Show/hide finish early button
            const phaseComplete = this.currentPhase.isComplete();
            const hasCompletedRounds = this.currentPhase.currentRound > 0;

            document.getElementById('finish-phase-early-btn').style.display = (phaseComplete || !hasCompletedRounds) ? 'none' : 'inline-block';

            // Show/hide delete last round button
            const lastRound = this.currentPhase.rounds[this.currentPhase.rounds.length - 1];
            const canDeleteLastRound = lastRound && (lastRound.status === 'pending' || lastRound.status === 'preview');
            const deleteLastRoundBtn = document.getElementById('delete-last-round-btn');
            if (deleteLastRoundBtn) {
                deleteLastRoundBtn.style.display = canDeleteLastRound ? 'inline-block' : 'none';
            }

            // Show next phase button if phase is complete and there are more phases
            if (phaseComplete && this.tournament.currentPhaseIndex < this.tournament.phases.length - 1) {
                document.getElementById('next-phase-btn').style.display = 'inline-block';
            }

            // Render phases as read-only
            ui.renderPhasesList(this.tournament.phases, false);

            // Update current tab content based on what's active
            ui.renderPlayersList(this.currentPhase);
            this.renderPlayerGroupsList();
            this.renderSkillCategoriesList();
            this.updateSkillCategorySelects();

            this.populatePodConfig(this.currentPhase.podConfig);

            // Update setup form state based on tournament progress
            this.updateSetupFormState();
            this.currentPhase.updateStandings();
            this.refreshStandings();
            ui.renderRoundTabs(this.currentPhase, this.tournament);
            this.checkPairingsReadiness();

            // Check if there's a current round and show it
            const currentRound = this.currentPhase.getCurrentRound();
            if (currentRound) {
                const phaseIndex = this.tournament.currentPhaseIndex;
                this.showRoundDetail(phaseIndex, currentRound.roundNumber);

                // If round is active, start timer UI
                if (currentRound.status === 'active') {
                    this.startTimerUI(currentRound);
                }
            }
        }
    }

    saveState() {
        if (this.tournament) {
            try {
                this.tournament.phases.forEach(phase => phase.updateStandings());
                // Validate before attempting to save
                const validation = storage.validateTournament(this.tournament);
                if (!validation.valid) {
                    console.error('Cannot save tournament - validation errors:', validation.errors);
                    ui.showNotification('Warning: Tournament data has validation errors. Some data may not be saved correctly.', 'warning');
                    // Still attempt to save, but user is warned
                }
                storage.autoSave(this.tournament);
            } catch (error) {
                console.error('Error saving tournament state:', error);
                ui.showNotification('Error: Failed to save tournament data', 'error');
            }
        }
    }

    showRoundDetail(phaseIndex, roundNumber) {
        if (!this.tournament) return;

        const phase = this.tournament.phases[phaseIndex];
        if (!phase) return;

        const round = phase.rounds.find(r => r.roundNumber === roundNumber);
        if (!round) return;

        // Render the round detail view
        ui.renderRoundDetail(round, phase, this.tournament, phaseIndex);

        // Hide all tab panes
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });

        // Deactivate all main tab buttons
        document.querySelectorAll('.tab-button').forEach(button => {
            button.classList.remove('active');
        });

        // Show the round detail tab
        const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${roundNumber}-tab`);
        if (roundTab) {
            roundTab.classList.add('active');
        }

        // Update active state on round nav buttons
        document.querySelectorAll('.round-nav-button').forEach(btn => {
            btn.classList.remove('active');
        });
        const activeBtn = Array.from(document.querySelectorAll('.round-nav-button'))
            .find(btn => btn.getAttribute('data-phase') == phaseIndex && btn.getAttribute('data-round') == roundNumber);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }
    }
}
