// Tournament Controller - Main Application Logic

class TournamentApp {
    constructor() {
        this.tournament = null;
        this.currentPhase = null;
        this.timerInterval = null;
    }

    // Initialize the application
    init() {
        console.log('Tournament Controller initializing...');

        // Setup tab navigation
        this.setupTabNavigation();

        // Setup tournament setup handlers
        this.setupTournamentSetupHandlers();

        // Setup player management handlers
        this.setupPlayerManagementHandlers();

        // Setup pairing handlers
        this.setupPairingHandlers();

        // Setup results and timer handlers
        this.setupResultsHandlers();

        // Setup tournament notes handlers
        this.setupNotesHandlers();

        // Check for saved state
        this.checkForSavedState();

        console.log('Tournament Controller ready!');
    }

    // Setup tab navigation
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

    // Check for saved tournament state
    checkForSavedState() {
        if (storage.hasSavedState()) {
            ui.showModal('recovery-modal');

            document.getElementById('continue-tournament-btn').onclick = () => {
                this.loadSavedTournament();
                ui.hideAllModals();
            };

            document.getElementById('start-new-tournament-btn').onclick = () => {
                storage.clear();
                ui.hideAllModals();
            };
        }
    }

    // Load saved tournament from localStorage
    loadSavedTournament() {
        this.tournament = storage.load();

        if (this.tournament) {
            this.currentPhase = this.tournament.getCurrentPhase();
            console.log('Loaded tournament:', this.tournament.name);

            // Update UI
            this.refreshUI();
        }
    }

    // Refresh the entire UI based on current state
    refreshUI() {
        if (!this.tournament) return;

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
            // Show/hide add round and finish early buttons
            const phaseComplete = this.currentPhase.currentRound >= this.currentPhase.numberOfRounds;
            const hasCompletedRounds = this.currentPhase.currentRound > 0;

            document.getElementById('add-round-btn').style.display = phaseComplete ? 'none' : 'inline-block';
            document.getElementById('finish-phase-early-btn').style.display = (phaseComplete || !hasCompletedRounds) ? 'none' : 'inline-block';

            // Show next phase button if phase is complete and there are more phases
            if (phaseComplete && this.tournament.currentPhaseIndex < this.tournament.phases.length - 1) {
                document.getElementById('next-phase-btn').style.display = 'inline-block';
            }

            // Render phases as read-only
            ui.renderPhasesList(this.tournament.phases, false);

            // Update current tab content based on what's active
            ui.renderPlayersList(this.currentPhase);
            this.currentPhase.updateStandings();
            ui.renderStandings(this.currentPhase);
            ui.renderRoundTabs(this.currentPhase, this.tournament);
            this.checkPairingsReadiness();

            // Check if there's an active round and restart timer UI
            const activeRound = this.currentPhase.getCurrentRound();
            if (activeRound && activeRound.status === 'active') {
                this.startTimerUI(activeRound);
            }
        }
    }

    // Save current state to localStorage
    saveState() {
        if (this.tournament) {
            storage.autoSave(this.tournament);
        }
    }

    // ===== TOURNAMENT SETUP =====

    setupTournamentSetupHandlers() {
        // Add phase button
        document.getElementById('add-phase-btn').addEventListener('click', () => {
            this.addPhase();
        });

        // Launch tournament button
        document.getElementById('launch-tournament-btn').addEventListener('click', () => {
            this.launchTournament();
        });

        // Add round button
        document.getElementById('add-round-btn').addEventListener('click', () => {
            this.addRoundToPhase();
        });

        // Finish phase early button
        document.getElementById('finish-phase-early-btn').addEventListener('click', () => {
            this.finishPhaseEarly();
        });

        // Next phase button
        document.getElementById('next-phase-btn').addEventListener('click', () => {
            this.startNextPhase();
        });

        // Restart tournament button
        document.getElementById('restart-tournament-btn').addEventListener('click', () => {
            this.confirmRestart();
        });

        // Initialize with one default phase
        if (!this.tournament) {
            this.phases = [new Phase('Phase 1', 'swiss', 'bo3', 3)];
            ui.renderPhasesList(this.phases);
        }
    }

    addPhase() {
        if (!this.phases) {
            this.phases = [];
        }

        const phaseNum = this.phases.length + 1;
        const newPhase = new Phase(`Phase ${phaseNum}`, 'swiss', 'bo3', 3);
        this.phases.push(newPhase);

        ui.renderPhasesList(this.phases);
    }

    removePhase(index) {
        if (this.phases && this.phases.length > 1) {
            this.phases.splice(index, 1);
            ui.renderPhasesList(this.phases);
        } else {
            ui.showNotification('You must have at least one phase');
        }
    }

    updatePhaseName(index, name) {
        const validation = Validators.validatePhaseName(name);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        if (this.phases && this.phases[index]) {
            this.phases[index].name = name;
        }
    }

    updatePhaseType(index, type) {
        if (this.phases && this.phases[index]) {
            this.phases[index].type = type;
            ui.renderPhasesList(this.phases);
        }
    }

    updateEliminationType(index, eliminationType) {
        if (this.phases && this.phases[index]) {
            this.phases[index].eliminationType = eliminationType;
        }
    }

    updatePhaseFormat(index, format) {
        if (this.phases && this.phases[index]) {
            this.phases[index].format = format;
        }
    }

    updatePhaseRounds(index, rounds) {
        if (this.phases && this.phases[index]) {
            this.phases[index].numberOfRounds = parseInt(rounds) || 1;
        }
    }

    updatePhasePlayerSelection(index, selection) {
        if (this.phases && this.phases[index]) {
            this.phases[index].playerSelection = selection;
        }
    }

    launchTournament() {
        const tournamentName = document.getElementById('tournament-name').value;

        // Validate tournament name
        const validation = Validators.validateTournamentName(tournamentName);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        // Validate phases
        if (!this.phases || this.phases.length === 0) {
            ui.showNotification('Please add at least one phase');
            return;
        }

        // Create tournament
        this.tournament = new Tournament(tournamentName);

        // Add phases to tournament
        this.phases.forEach(phase => {
            this.tournament.addPhase(phase);
        });

        this.currentPhase = this.tournament.getCurrentPhase();

        // Save state
        this.saveState();

        // Update UI
        ui.renderTournamentHeader(this.tournament);
        ui.enableTab('players');
        ui.switchTab('players');

        // Show restart button, hide launch button
        document.getElementById('launch-tournament-btn').style.display = 'none';
        document.getElementById('restart-tournament-btn').style.display = 'inline-block';
        document.getElementById('add-round-btn').style.display = 'inline-block';
        document.getElementById('finish-phase-early-btn').style.display = 'none'; // Hidden until at least 1 round is complete

        // Render phases as read-only
        ui.renderPhasesList(this.tournament.phases, false);

        // Initialize players list
        ui.renderPlayersList(this.currentPhase);

        ui.showNotification('Tournament launched! Add players to begin.');
    }

    confirmRestart() {
        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'Restart Tournament?';
        document.getElementById('confirm-modal-message').textContent =
            'Are you sure you want to restart? All tournament data will be lost.';

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            this.restartTournament();
            ui.hideAllModals();
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    restartTournament() {
        // Clear timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }

        // Restore original title
        if (this.originalTitle) {
            document.title = this.originalTitle;
        }

        // Hide timer
        const timerHeader = document.getElementById('timer-header');
        if (timerHeader) {
            timerHeader.style.display = 'none';
        }

        // Clear all data
        this.tournament = null;
        this.currentPhase = null;
        this.phases = [new Phase('Phase 1', 'swiss', 'bo3', 3)];

        storage.clear();
        this.clearNotes();

        // Reset UI
        document.getElementById('tournament-name').value = '';
        ui.renderPhasesList(this.phases);

        document.getElementById('launch-tournament-btn').style.display = 'inline-block';
        document.getElementById('restart-tournament-btn').style.display = 'none';
        document.getElementById('add-round-btn').style.display = 'none';
        document.getElementById('finish-phase-early-btn').style.display = 'none';

        ui.disableTab('players');
        ui.disableTab('round-control');
        ui.disableTab('standings');

        ui.switchTab('setup');
        ui.renderTournamentHeader(null);

        ui.showNotification('Tournament restarted');
    }

    addRoundToPhase() {
        if (!this.currentPhase) return;

        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'Add Round?';
        document.getElementById('confirm-modal-message').textContent =
            `Add one more round to "${this.currentPhase.name}"? This will extend the phase from ${this.currentPhase.numberOfRounds} to ${this.currentPhase.numberOfRounds + 1} rounds.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            this.currentPhase.numberOfRounds++;

            // Update UI
            ui.renderPhasesList(this.tournament.phases, false);
            ui.renderTournamentHeader(this.tournament);

            this.saveState();
            ui.hideAllModals();

            ui.showNotification(`Round added! Phase now has ${this.currentPhase.numberOfRounds} rounds.`);
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    finishPhaseEarly() {
        if (!this.currentPhase) return;

        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'Finish Phase Early?';
        document.getElementById('confirm-modal-message').textContent =
            `End "${this.currentPhase.name}" now after ${this.currentPhase.currentRound} round(s)? This will skip the remaining rounds.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            // Set currentRound to numberOfRounds to mark phase as complete
            this.currentPhase.numberOfRounds = this.currentPhase.currentRound;

            // Update UI
            ui.renderPhasesList(this.tournament.phases, false);
            ui.renderTournamentHeader(this.tournament);

            // Show next phase button if available
            if (this.tournament.currentPhaseIndex < this.tournament.phases.length - 1) {
                document.getElementById('next-phase-btn').style.display = 'inline-block';
            }

            // Hide add round and finish early buttons
            document.getElementById('add-round-btn').style.display = 'none';
            document.getElementById('finish-phase-early-btn').style.display = 'none';

            this.saveState();
            ui.hideAllModals();

            ui.showNotification(`Phase "${this.currentPhase.name}" completed early! View final standings.`);
            ui.switchTab('standings');
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    startNextPhase() {
        if (!this.tournament || !this.currentPhase) return;

        // Get next phase
        const nextPhaseIndex = this.tournament.currentPhaseIndex + 1;
        if (nextPhaseIndex >= this.tournament.phases.length) {
            ui.showNotification('No more phases available!');
            return;
        }

        const nextPhase = this.tournament.phases[nextPhaseIndex];

        // Update modal title
        const modal = document.getElementById('next-phase-modal');
        modal.querySelector('h3').textContent = `Start ${nextPhase.name}`;

        // Get current standings
        this.currentPhase.updateStandings();

        // Set up radio button handlers
        const radioButtons = document.querySelectorAll('input[name="next-phase-players"]');
        const manualSelectionDiv = document.getElementById('manual-player-selection');

        // Pre-select based on phase's playerSelection property
        const presetSelection = nextPhase.playerSelection || 'all';
        radioButtons.forEach(radio => {
            if (radio.value === presetSelection) {
                radio.checked = true;
            }

            radio.addEventListener('change', (e) => {
                if (e.target.value === 'manual') {
                    this.renderManualPlayerSelection(manualSelectionDiv);
                } else {
                    manualSelectionDiv.style.display = 'none';
                }
            });
        });

        // Show manual selection if preset is manual
        if (presetSelection === 'manual') {
            this.renderManualPlayerSelection(manualSelectionDiv);
        } else {
            manualSelectionDiv.style.display = 'none';
        }

        // Show modal
        ui.showModal('next-phase-modal');

        // Set up confirm handler
        document.getElementById('confirm-next-phase-btn').onclick = () => {
            this.confirmNextPhase();
        };

        // Set up cancel handler
        document.getElementById('cancel-next-phase-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    renderManualPlayerSelection(container) {
        container.style.display = 'block';
        container.innerHTML = '<h4>Select Players:</h4>';

        const checkboxList = document.createElement('div');
        checkboxList.style.cssText = 'max-height: 200px; overflow-y: auto; margin-top: 0.5rem;';

        this.currentPhase.standings.forEach((standing, index) => {
            const label = document.createElement('label');
            label.style.display = 'block';
            label.style.marginBottom = '0.5rem';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = standing.player.id;
            checkbox.checked = true; // Default all checked

            const playerInfo = `${index + 1}. ${standing.player.name} (${standing.matchWins}-${standing.matchLosses}-${standing.matchDraws})`;

            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(` ${playerInfo}`));
            checkboxList.appendChild(label);
        });

        container.appendChild(checkboxList);
    }

    confirmNextPhase() {
        const selectedOption = document.querySelector('input[name="next-phase-players"]:checked').value;
        const nextPhaseIndex = this.tournament.currentPhaseIndex + 1;
        const nextPhase = this.tournament.phases[nextPhaseIndex];

        let selectedPlayers = [];

        if (selectedOption === 'all') {
            // Include all active players from current phase
            selectedPlayers = this.currentPhase.getActivePlayers();
        } else if (selectedOption === 'manual') {
            // Get manually selected players
            const checkboxes = document.querySelectorAll('#manual-player-selection input[type="checkbox"]:checked');
            const selectedIds = Array.from(checkboxes).map(cb => cb.value);
            selectedPlayers = this.currentPhase.players.filter(p => selectedIds.includes(p.id));
        } else {
            // Parse top X selection
            const topCount = parseInt(selectedOption.replace('top', ''));
            selectedPlayers = this.currentPhase.standings.slice(0, topCount).map(s => s.player);
        }

        // Validate selection
        if (selectedPlayers.length === 0) {
            ui.showNotification('Error: No players selected!', 'error');
            return;
        }

        // Transfer players to next phase
        selectedPlayers.forEach(player => {
            // Create a copy of the player with reset stats
            const phasePlayer = new Player(player.name, player.lockedTable);
            phasePlayer.id = player.id; // Keep same ID for consistency
            phasePlayer.active = true;
            phasePlayer.dropped = false;
            phasePlayer.droppedAfterRound = null;
            phasePlayer.joinedRound = 1;
            nextPhase.addPlayer(phasePlayer);
        });

        // Advance to next phase
        this.tournament.nextPhase();
        this.currentPhase = this.tournament.getCurrentPhase();

        // Update UI
        ui.hideAllModals();
        ui.renderPhasesList(this.tournament.phases, false);
        ui.renderTournamentHeader(this.tournament);
        ui.renderPlayersList(this.currentPhase);
        ui.renderStandings(this.currentPhase);

        // Hide next phase button, show add round and finish early buttons
        document.getElementById('next-phase-btn').style.display = 'none';
        document.getElementById('add-round-btn').style.display = 'inline-block';
        document.getElementById('finish-phase-early-btn').style.display = 'none'; // Only show after round 1 complete

        // Check if we can generate pairings
        this.checkPairingsReadiness();

        this.saveState();

        ui.showNotification(`${nextPhase.name} started with ${selectedPlayers.length} player(s)!`);
        ui.switchTab('players');
    }

    // ===== PLAYER MANAGEMENT =====

    setupPlayerManagementHandlers() {
        // Table lock checkbox toggle
        const lockCheckbox = document.getElementById('lock-table-checkbox');
        const tableNumberInput = document.getElementById('locked-table-number');

        lockCheckbox.addEventListener('change', () => {
            tableNumberInput.disabled = !lockCheckbox.checked;
            if (!lockCheckbox.checked) {
                tableNumberInput.value = '';
            }
        });

        // Add single player button
        document.getElementById('add-player-btn').addEventListener('click', () => {
            this.addSinglePlayer();
        });

        // Add player on Enter key
        document.getElementById('player-name').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addSinglePlayer();
            }
        });

        // Batch add players button
        document.getElementById('batch-add-players-btn').addEventListener('click', () => {
            this.batchAddPlayers();
        });

        // Make Round 1 button (creates round tab without pairings)
        const makeRoundOneBtn = document.getElementById('make-round-one-btn');
        if (makeRoundOneBtn) {
            makeRoundOneBtn.addEventListener('click', () => {
                this.makeRoundOne();
            });
        }

        // Edit player modal handlers
        const editLockCheckbox = document.getElementById('edit-lock-table-checkbox');
        const editTableNumberInput = document.getElementById('edit-locked-table-number');

        editLockCheckbox.addEventListener('change', () => {
            editTableNumberInput.disabled = !editLockCheckbox.checked;
            if (!editLockCheckbox.checked) {
                editTableNumberInput.value = '';
            }
        });

        document.getElementById('cancel-player-edit-btn').addEventListener('click', () => {
            ui.hideAllModals();
        });
    }

    addSinglePlayer() {
        if (!this.currentPhase) return;

        const nameInput = document.getElementById('player-name');
        const lockCheckbox = document.getElementById('lock-table-checkbox');
        const tableNumberInput = document.getElementById('locked-table-number');

        const playerName = nameInput.value.trim();

        // Validate player name
        const validation = Validators.validatePlayerName(playerName);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        // Check for duplicate names
        const duplicate = this.currentPhase.players.find(p =>
            p.name.toLowerCase() === playerName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A player with this name already exists');
            return;
        }

        // Get table lock info
        let lockedTable = null;
        if (lockCheckbox.checked) {
            const tableNum = parseInt(tableNumberInput.value);
            const tableValidation = Validators.validateTableNumber(tableNum);
            if (!tableValidation.valid) {
                ui.showNotification(tableValidation.error);
                return;
            }
            lockedTable = tableNum;
        }

        // Check if tournament has started (late join)
        // Late join modal is only needed when a round is active or completed
        // In preview mode, just add the player and regenerate pairings
        const currentRound = this.currentPhase.getCurrentRound();
        const isLateJoin = currentRound && (currentRound.status === 'active' || currentRound.status === 'completed');

        if (isLateJoin) {
            this.showLateJoinModal(playerName, lockedTable);
        } else {
            // Add player normally (they'll be included in next pairing generation)
            const player = new Player(playerName, lockedTable);
            this.currentPhase.addPlayer(player);

            // Clear form
            nameInput.value = '';
            lockCheckbox.checked = false;
            tableNumberInput.value = '';
            tableNumberInput.disabled = true;

            // Update UI
            ui.renderPlayersList(this.currentPhase);
            this.checkPairingsReadiness();
            this.saveState();

            // Show appropriate message
            if (currentRound && currentRound.status === 'preview') {
                ui.showNotification(`${playerName} added! Click "Regenerate Pairings" to include them in this round.`);
            } else {
                ui.showNotification(`${playerName} added successfully`);
            }
        }
    }

    checkPairingsReadiness() {
        if (!this.currentPhase) return;

        const activePlayers = this.currentPhase.getActivePlayers();
        const makeRoundOneBtn = document.getElementById('make-round-one-btn');

        // Show "Make Round 1" button ONLY when no rounds exist yet
        if (activePlayers.length >= 2 && this.currentPhase.rounds.length === 0) {
            if (makeRoundOneBtn) makeRoundOneBtn.style.display = 'inline-block';
            ui.enableTab('round-control');
        } else {
            if (makeRoundOneBtn) makeRoundOneBtn.style.display = 'none';

            // Enable round-control tab if tournament has started
            if (this.currentPhase.rounds.length > 0) {
                ui.enableTab('round-control');
            }
        }
    }

    batchAddPlayers() {
        if (!this.currentPhase) return;

        const textarea = document.getElementById('batch-players');
        const input = textarea.value.trim();

        if (!input) {
            ui.showNotification('Please enter player names');
            return;
        }

        // Parse input - split by comma, tab, or newline
        const rawNames = input.split(/[,\t\n]+/);
        const names = rawNames
            .map(name => name.trim())
            .filter(name => name.length > 0);

        if (names.length === 0) {
            ui.showNotification('No valid player names found');
            return;
        }

        // Check if tournament has started
        // Batch add is only allowed when round is not active or completed
        // In preview mode, players can be batch added and pairings regenerated
        const currentRound = this.currentPhase.getCurrentRound();
        const isLateJoin = currentRound && (currentRound.status === 'active' || currentRound.status === 'completed');

        if (isLateJoin) {
            ui.showNotification('Cannot batch add players during an active round. Please add players individually.');
            return;
        }

        // Validate and add players
        let added = 0;
        let skipped = 0;
        const errors = [];

        names.forEach(name => {
            // Validate name
            const validation = Validators.validatePlayerName(name);
            if (!validation.valid) {
                errors.push(`${name}: ${validation.error}`);
                skipped++;
                return;
            }

            // Check for duplicates
            const duplicate = this.currentPhase.players.find(p =>
                p.name.toLowerCase() === name.toLowerCase()
            );
            if (duplicate) {
                errors.push(`${name}: Already exists`);
                skipped++;
                return;
            }

            // Add player
            const player = new Player(name, null);
            this.currentPhase.addPlayer(player);
            added++;
        });

        // Clear textarea
        textarea.value = '';

        // Update UI
        ui.renderPlayersList(this.currentPhase);
        this.checkPairingsReadiness();
        this.saveState();

        // Show summary
        let message = `Added ${added} player${added !== 1 ? 's' : ''}`;
        if (skipped > 0) {
            message += `, skipped ${skipped}`;
        }
        if (errors.length > 0 && errors.length <= 5) {
            message += '\n\nErrors:\n' + errors.join('\n');
        }

        // Add reminder to regenerate if in preview mode
        if (currentRound && currentRound.status === 'preview') {
            message += '\n\nClick "Regenerate Pairings" to include them in this round.';
        }

        ui.showNotification(message);
    }

    showLateJoinModal(playerName, lockedTable) {
        document.getElementById('late-join-player-name').textContent = playerName;

        // Check for existing bye in current active round
        const currentRound = this.currentPhase.getCurrentRound();
        let byePairing = null;
        let byePlayer = null;

        if (currentRound && currentRound.status === 'active') {
            // Find a bye pairing
            byePairing = currentRound.pairings.find(p => p.isBye());
            if (byePairing) {
                byePlayer = byePairing.player1; // The player with the bye
            }
        }

        // Add or remove the "pair with bye player" option
        const optionsContainer = document.getElementById('late-join-options');
        const existingPairOption = optionsContainer.querySelector('label[data-pair-option]');

        if (existingPairOption) {
            existingPairOption.remove();
        }

        if (byePlayer) {
            const pairLabel = document.createElement('label');
            pairLabel.setAttribute('data-pair-option', 'true');
            pairLabel.innerHTML = `
                <input type="radio" name="late-join-option" value="pair" />
                Pair with <strong>${ui.escapeHtml(byePlayer.name)}</strong> (currently has bye)
            `;
            optionsContainer.insertBefore(pairLabel, optionsContainer.firstChild);

            // Auto-select this option since it's the best choice
            pairLabel.querySelector('input').checked = true;
        } else {
            // No bye player, select "current" as default
            optionsContainer.querySelector('input[value="current"]').checked = true;
        }

        ui.showModal('late-join-modal');

        // Store player info temporarily
        this.pendingLateJoinPlayer = { name: playerName, lockedTable, byePairingId: byePairing?.id };

        document.getElementById('confirm-late-join-btn').onclick = () => {
            const option = document.querySelector('input[name="late-join-option"]:checked').value;
            this.addLateJoinPlayer(option);
            ui.hideAllModals();
        };

        document.getElementById('cancel-late-join-btn').onclick = () => {
            this.pendingLateJoinPlayer = null;
            ui.hideAllModals();
        };
    }

    addLateJoinPlayer(option) {
        if (!this.pendingLateJoinPlayer) return;

        const { name, lockedTable, byePairingId } = this.pendingLateJoinPlayer;
        const player = new Player(name, lockedTable);
        player.joinedRound = this.currentPhase.currentRound;

        if (option === 'pair') {
            // Pair with existing bye player
            player.joinedRound = this.currentPhase.currentRound;
            this.currentPhase.addPlayer(player);

            const currentRound = this.currentPhase.getCurrentRound();
            if (currentRound && currentRound.status === 'active' && byePairingId) {
                // Find the bye pairing
                const byePairing = currentRound.getPairing(byePairingId);
                if (byePairing && byePairing.isBye()) {
                    const opponentName = byePairing.player1.name;

                    // Replace the bye with the new player
                    byePairing.player2 = player;

                    // Clear the auto-win result
                    byePairing.result.player1Games = 0;
                    byePairing.result.player2Games = 0;
                    byePairing.result.draws = 0;
                    byePairing.result.confirmed = false;

                    // Update standings (bye player's auto-win needs to be removed)
                    this.currentPhase.updateStandings();
                    ui.renderStandings(this.currentPhase);

                    // Re-render the round detail if visible
                    const phaseIndex = this.tournament.currentPhaseIndex;
                    const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${currentRound.roundNumber}-tab`);
                    if (roundTab) {
                        ui.renderRoundDetail(currentRound, this.currentPhase, this.tournament, phaseIndex);
                    }

                    ui.showNotification(`${name} paired with ${opponentName}!`);
                }
            }
        } else if (option === 'current') {
            // Join current round with bye
            player.joinedRound = this.currentPhase.currentRound;
            this.currentPhase.addPlayer(player);

            // Add bye pairing to current round if round is active
            const currentRound = this.currentPhase.getCurrentRound();
            if (currentRound && currentRound.status === 'active') {
                const byePairing = new Pairing(currentRound.pairings.length + 1, player, null);
                byePairing.confirmResult(1, 0, 0); // Auto-win
                currentRound.addPairing(byePairing);
            }

            ui.showNotification(`${name} added to current round with bye`);
        } else {
            // Wait until next round
            player.joinedRound = this.currentPhase.currentRound + 1;
            player.active = false; // Inactive until next round
            this.currentPhase.addPlayer(player);

            ui.showNotification(`${name} will join in Round ${player.joinedRound}`);
        }

        // Clear pending player and form
        this.pendingLateJoinPlayer = null;
        document.getElementById('player-name').value = '';
        document.getElementById('lock-table-checkbox').checked = false;
        document.getElementById('locked-table-number').value = '';
        document.getElementById('locked-table-number').disabled = true;

        // Update UI
        ui.renderPlayersList(this.currentPhase);
        this.checkPairingsReadiness();
        this.saveState();
    }

    editPlayer(playerId) {
        if (!this.currentPhase) return;

        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        // Populate modal with current player data
        document.getElementById('edit-player-name').value = player.name;

        const editLockCheckbox = document.getElementById('edit-lock-table-checkbox');
        const editTableNumberInput = document.getElementById('edit-locked-table-number');

        if (player.lockedTable) {
            editLockCheckbox.checked = true;
            editTableNumberInput.disabled = false;
            editTableNumberInput.value = player.lockedTable;
        } else {
            editLockCheckbox.checked = false;
            editTableNumberInput.disabled = true;
            editTableNumberInput.value = '';
        }

        // Show modal
        ui.showModal('edit-player-modal');

        // Set up save handler (remove any existing listeners by replacing the button)
        const saveBtn = document.getElementById('save-player-edit-btn');
        const newSaveBtn = saveBtn.cloneNode(true);
        saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);

        newSaveBtn.addEventListener('click', () => {
            this.savePlayerEdit(playerId);
        });
    }

    savePlayerEdit(playerId) {
        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        const newName = document.getElementById('edit-player-name').value.trim();
        const lockCheckbox = document.getElementById('edit-lock-table-checkbox');
        const tableNumber = document.getElementById('edit-locked-table-number').value;

        // Validate name
        const validation = Validators.validatePlayerName(newName);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        // Check for duplicate names (excluding current player)
        const duplicate = this.currentPhase.players.find(p =>
            p.id !== playerId && p.name.toLowerCase() === newName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A player with this name already exists');
            return;
        }

        // Validate table number if locked
        if (lockCheckbox.checked) {
            const tableValidation = Validators.validateTableNumber(tableNumber);
            if (!tableValidation.valid) {
                ui.showNotification(tableValidation.error);
                return;
            }
        }

        // Update player
        player.name = newName;
        player.lockedTable = lockCheckbox.checked ? parseInt(tableNumber) : null;

        // Update UI
        ui.hideAllModals();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`${player.name} updated successfully`);
    }

    dropPlayer(playerId) {
        if (!this.currentPhase) return;

        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'Drop Player?';
        document.getElementById('confirm-modal-message').textContent =
            `Are you sure you want to drop ${player.name}? They will be excluded from future rounds.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            const phaseNumber = this.tournament.currentPhaseIndex + 1;
            this.currentPhase.dropPlayer(playerId, phaseNumber);

            ui.renderPlayersList(this.currentPhase);
            this.checkPairingsReadiness();
            this.saveState();
            ui.hideAllModals();

            ui.showNotification(`${player.name} has been dropped`);
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    readdPlayer(playerId) {
        if (!this.currentPhase) return;

        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        this.currentPhase.readdPlayer(playerId);

        ui.renderPlayersList(this.currentPhase);
        this.checkPairingsReadiness();
        this.saveState();

        ui.showNotification(`${player.name} has been re-added to the tournament`);
    }

    // ===== PAIRING GENERATION & PREVIEW =====

    setupPairingHandlers() {
        // Generate pairings button
        const generateBtn = document.getElementById('generate-pairings-btn');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => {
                this.generatePairings();
            });
        }

        // Regenerate unlocked pairings button
        const regenerateBtn = document.getElementById('regenerate-pairings-btn');
        if (regenerateBtn) {
            regenerateBtn.addEventListener('click', () => {
                this.regenerateUnlockedPairings();
            });
        }

        // Confirm pairings button
        const confirmBtn = document.getElementById('confirm-pairings-btn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                this.confirmPairings();
            });
        }
    }

    makeRoundOne() {
        if (!this.currentPhase) return;

        // Check if we have players
        const activePlayers = this.currentPhase.getActivePlayers();
        if (activePlayers.length < 2) {
            ui.showNotification('You need at least 2 active players to create a round');
            return;
        }

        // Check if Round 1 already exists
        if (this.currentPhase.rounds.length > 0) {
            ui.showNotification('Round 1 already exists');
            return;
        }

        // Create Round 1 (without pairings, status = 'pending')
        const round = this.currentPhase.startNextRound();
        round.status = 'pending'; // Special status for "created but no pairings yet"

        // Create round tabs
        ui.renderRoundTabs(this.currentPhase, this.tournament);

        // Switch to the new Round 1 tab
        const phaseIndex = this.tournament.currentPhaseIndex;
        this.showRoundDetail(phaseIndex, round.roundNumber);

        // Hide the "Make Round 1" button
        this.checkPairingsReadiness();

        // Save state
        this.saveState();

        ui.showNotification('Round 1 created! Generate pairings to begin.');
    }

    generatePairings() {
        if (!this.currentPhase) return;

        // Check if there's already a round in preview mode
        const currentRound = this.currentPhase.getCurrentRound();
        if (currentRound && currentRound.status === 'preview') {
            ui.showNotification('Pairings are already being previewed. Please confirm or regenerate them.');
            ui.switchTab('round-control');
            return;
        }

        // Check if there's an active round
        if (currentRound && currentRound.status === 'active') {
            ui.showNotification('A round is currently active. Please end it before generating new pairings.');
            return;
        }

        // Check if we have players
        const activePlayers = this.currentPhase.getActivePlayers();
        if (activePlayers.length < 2) {
            ui.showNotification('You need at least 2 active players to generate pairings');
            return;
        }

        // Enable round control tab and switch to it
        ui.enableTab('round-control');
        ui.switchTab('round-control');

        // Create new round
        const round = this.currentPhase.startNextRound();
        round.status = 'preview';

        // Generate pairings using pairing engine
        const engine = new PairingEngine(this.currentPhase);
        const pairings = engine.generatePairings(round, []);

        // Add pairings to round
        pairings.forEach(pairing => {
            round.addPairing(pairing);
        });

        // Get warnings
        const warnings = engine.getWarnings();
        const validationWarnings = engine.validatePairings(pairings);
        const allWarnings = [...warnings, ...validationWarnings];

        // Render preview
        ui.renderPairingsPreview(round, allWarnings);

        // Save state
        this.saveState();
    }

    // Generate pairings for a specific round (used in round detail view)
    generateRoundPairings(round) {
        if (!this.currentPhase || !round) {
            return;
        }

        // Check if pairings already exist
        if (round.pairings.length > 0) {
            ui.showNotification('Pairings already exist for this round');
            return;
        }

        // Change status to preview
        round.status = 'preview';

        // Generate pairings using pairing engine
        const engine = new PairingEngine(this.currentPhase);
        const pairings = engine.generatePairings(round, []);

        // Add pairings to round
        pairings.forEach(pairing => {
            round.addPairing(pairing);
        });

        // Re-render the round detail to show preview mode
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Save state
        this.saveState();

        ui.showNotification('Pairings generated! Review and confirm to start the round.');
    }

    // Regenerate pairings for a specific round (preserving locks)
    regenerateRoundPairings(round) {
        if (!this.currentPhase || !round) return;

        if (round.status !== 'preview') {
            ui.showNotification('Can only regenerate pairings in preview mode');
            return;
        }

        // Get locked pairings
        const lockedPairings = round.pairings.filter(p => p.locked);

        // Clear all pairings
        round.pairings = [];

        // Regenerate with locked pairings preserved
        const engine = new PairingEngine(this.currentPhase);
        const newPairings = engine.generatePairings(round, lockedPairings);

        // Add all pairings back (locked + new)
        newPairings.forEach(pairing => {
            round.addPairing(pairing);
        });

        // Re-render the round detail
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Save state
        this.saveState();

        ui.showNotification('Pairings regenerated!');
    }

    // Confirm pairings for a specific round
    confirmRoundPairings(round) {
        if (!this.currentPhase || !round) return;

        if (round.status !== 'preview') {
            ui.showNotification('Round must be in preview mode to confirm');
            return;
        }

        // Validate pairings
        const engine = new PairingEngine(this.currentPhase);
        const validationWarnings = engine.validatePairings(round.pairings);

        if (validationWarnings.length > 0) {
            const proceed = confirm('There are warnings with the current pairings:\n\n' +
                validationWarnings.join('\n') +
                '\n\nDo you want to proceed anyway?');

            if (!proceed) return;
        }

        // Activate round
        round.status = 'active';

        // Start timer
        round.startTimer();

        // Update round tabs
        ui.renderRoundTabs(this.currentPhase, this.tournament);

        // Enable standings tab
        ui.enableTab('standings');

        // Update tournament header
        ui.renderTournamentHeader(this.tournament);

        // Start timer UI
        this.startTimerUI(round);

        // Re-render the round detail to show active mode
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Make sure the pairings sub-tab is active
        const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${round.roundNumber}-tab`);
        if (roundTab) {
            const pairingsSubTab = roundTab.querySelector('.round-sub-tab[data-subtab="pairings"]');
            if (pairingsSubTab && !pairingsSubTab.classList.contains('active')) {
                pairingsSubTab.click();
            }
        }

        // Save state
        this.saveState();

        ui.showNotification(`Round ${round.roundNumber} started! Enter results or display pairings on TV.`);
    }

    regenerateUnlockedPairings() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        // Get locked pairings
        const lockedPairings = round.pairings.filter(p => p.locked);

        // Clear all pairings
        round.pairings = [];

        // Regenerate with locked pairings preserved
        const engine = new PairingEngine(this.currentPhase);
        const newPairings = engine.generatePairings(round, lockedPairings);

        // Add all pairings back (locked + new)
        newPairings.forEach(pairing => {
            round.addPairing(pairing);
        });

        // Get warnings
        const warnings = engine.getWarnings();
        const validationWarnings = engine.validatePairings(newPairings);
        const allWarnings = [...warnings, ...validationWarnings];

        // Re-render preview
        ui.renderPairingsPreview(round, allWarnings);

        // Save state
        this.saveState();
    }

    togglePairingLock(pairingId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        const pairing = round.getPairing(pairingId);
        if (pairing) {
            pairing.locked = !pairing.locked;

            // Re-render the round detail view
            const phaseIndex = this.tournament.currentPhaseIndex;
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

            // Save state
            this.saveState();
        }
    }

    swapPairings(pairing1Id, pairing2Id) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        const pairing1 = round.getPairing(pairing1Id);
        const pairing2 = round.getPairing(pairing2Id);

        if (pairing1 && pairing2) {
            // Swap table numbers
            const tempTable = pairing1.tableNumber;
            pairing1.tableNumber = pairing2.tableNumber;
            pairing2.tableNumber = tempTable;

            // Re-render preview
            const engine = new PairingEngine(this.currentPhase);
            const warnings = engine.getWarnings();
            const validationWarnings = engine.validatePairings(round.pairings);
            const allWarnings = [...warnings, ...validationWarnings];

            ui.renderPairingsPreview(round, allWarnings);

            // Save state
            this.saveState();
        }
    }

    swapPlayers(sourcePairingId, sourceSlot, targetPairingId, targetSlot) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || (round.status !== 'preview' && round.status !== 'active')) return;

        const sourcePairing = round.getPairing(sourcePairingId);
        const targetPairing = round.getPairing(targetPairingId);

        if (!sourcePairing || !targetPairing) {
            console.error('Invalid pairings for swap');
            return;
        }

        // Get the actual player objects
        const sourcePlayer = sourcePairing[sourceSlot];
        const targetPlayer = targetPairing[targetSlot];

        // Log the swap for debugging
        console.log('Swapping players:', {
            source: sourcePlayer?.name || 'BYE',
            target: targetPlayer?.name || 'BYE',
            sourcePairing: sourcePairingId,
            targetPairing: targetPairingId
        });

        // Perform the swap
        if (sourcePairingId === targetPairingId) {
            // Swapping within the same pairing (swap player1 and player2)
            sourcePairing[sourceSlot] = targetPlayer;
            sourcePairing[targetSlot] = sourcePlayer;
        } else {
            // Swapping between different pairings
            sourcePairing[sourceSlot] = targetPlayer;
            targetPairing[targetSlot] = sourcePlayer;
        }

        // Validate after swap - check for duplicates
        const allPlayers = [];
        round.pairings.forEach(p => {
            if (p.player1) allPlayers.push(p.player1.id);
            if (p.player2) allPlayers.push(p.player2.id);
        });

        const duplicates = allPlayers.filter((id, index) => allPlayers.indexOf(id) !== index);
        if (duplicates.length > 0) {
            console.error('DUPLICATE PLAYERS DETECTED AFTER SWAP!', duplicates);
            ui.showNotification('ERROR: Duplicate players detected! Please refresh and try again.');
            return;
        }

        // If round is active, clear results for affected pairings
        if (round.status === 'active') {
            sourcePairing.result.player1Games = 0;
            sourcePairing.result.player2Games = 0;
            sourcePairing.result.draws = 0;
            sourcePairing.result.confirmed = false;

            if (sourcePairingId !== targetPairingId) {
                targetPairing.result.player1Games = 0;
                targetPairing.result.player2Games = 0;
                targetPairing.result.draws = 0;
                targetPairing.result.confirmed = false;
            }

            // Re-render the round detail view if it exists
            const phaseIndex = this.tournament.currentPhaseIndex;
            const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${round.roundNumber}-tab`);
            if (roundTab) {
                // Re-render the entire round detail to update all views
                ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

                // Make sure to show the pairings sub-tab after re-rendering
                const pairingsSubTab = roundTab.querySelector('.round-sub-tab[data-subtab="pairings"]');
                if (pairingsSubTab && !pairingsSubTab.classList.contains('active')) {
                    pairingsSubTab.click();
                }
            }

            // Also update the edit pairings section if it's visible
            const editSection = document.getElementById('edit-pairings-section');
            if (editSection && editSection.style.display !== 'none') {
                ui.renderActivePairings(round);
            }

            // Update standings
            this.currentPhase.updateStandings();
            ui.renderStandings(this.currentPhase);

            ui.showNotification('Pairings updated. Results for affected tables have been cleared.');
        } else {
            // Re-render the round detail view for preview mode
            const phaseIndex = this.tournament.currentPhaseIndex;
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);
        }

        // Save state
        this.saveState();
    }

    confirmPairings() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        // Validate pairings
        const engine = new PairingEngine(this.currentPhase);
        const validationWarnings = engine.validatePairings(round.pairings);

        if (validationWarnings.length > 0) {
            const proceed = confirm('There are warnings with the current pairings:\n\n' +
                validationWarnings.join('\n') +
                '\n\nDo you want to proceed anyway?');

            if (!proceed) return;
        }

        // Activate round
        round.status = 'active';

        // Start timer
        round.startTimer();

        // Create round tab immediately so TV display is available
        ui.renderRoundTabs(this.currentPhase, this.tournament);

        // Enable standings tab (no longer have main results tab)
        ui.enableTab('standings');

        // Update tournament header
        ui.renderTournamentHeader(this.tournament);

        // Start timer UI
        this.startTimerUI(round);

        // Switch to the round detail view
        const phaseIndex = this.tournament.currentPhaseIndex;
        this.showRoundDetail(phaseIndex, round.roundNumber);

        // Save state
        this.saveState();

        ui.showNotification(`Round ${round.roundNumber} started! View pairings, enter results, or display on TV.`);
    }

    startTimerUI(round) {
        // Clear any existing timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
        }

        // Show header timer
        const timerHeader = document.getElementById('timer-header');
        if (timerHeader) {
            timerHeader.style.display = 'flex';
        }

        // Store original title
        if (!this.originalTitle) {
            this.originalTitle = document.title;
        }

        // Update timer display
        const updateTimer = () => {
            if (round.timerState.running) {
                // Calculate elapsed time
                const elapsed = Math.floor((Date.now() - round.timerState.startedAt) / 1000);
                round.timerState.remaining = Math.max(0, round.timerState.duration - elapsed);

                // Check if time is up
                if (round.timerState.remaining === 0) {
                    round.pauseTimer();
                    this.onTimerExpired(round);
                }
            }

            const isWarning = round.timerState.remaining <= 5 * 60; // 5 minutes
            const minutes = Math.floor(round.timerState.remaining / 60);
            const secs = round.timerState.remaining % 60;
            const timeString = `${minutes}:${secs.toString().padStart(2, '0')}`;

            // Update header timer
            const headerTimerDisplay = document.getElementById('timer-display-header');
            if (headerTimerDisplay) {
                headerTimerDisplay.textContent = timeString;
                if (isWarning) {
                    headerTimerDisplay.classList.add('warning');
                } else {
                    headerTimerDisplay.classList.remove('warning');
                }
            }

            // Update browser tab title
            document.title = `${timeString} - ${this.originalTitle}`;

            // Update pause button text
            const pauseBtn = document.getElementById('pause-timer-header-btn');
            if (pauseBtn) {
                pauseBtn.textContent = round.timerState.running ? 'Pause' : 'Resume';
            }
        };

        // Update immediately
        updateTimer();

        // Update every second
        this.timerInterval = setInterval(() => {
            updateTimer();
            this.saveState();
        }, 1000);
    }

    onTimerExpired(round) {
        // Play alert sound (optional)
        ui.showNotification('Time expired! Please finish entering results.');

        // Could add audio alert here
        // new Audio('alert.mp3').play();
    }

    // ===== RESULTS ENTRY & TIMER =====

    setupResultsHandlers() {
        // Header timer controls
        const pauseHeaderBtn = document.getElementById('pause-timer-header-btn');
        if (pauseHeaderBtn) {
            pauseHeaderBtn.addEventListener('click', () => {
                this.toggleTimer();
            });
        }

        const setTimerHeaderBtn = document.getElementById('set-timer-header-btn');
        if (setTimerHeaderBtn) {
            setTimerHeaderBtn.addEventListener('click', () => {
                this.setCustomTimer();
            });
        }

        // End round button
        const endRoundBtn = document.getElementById('end-round-btn');
        if (endRoundBtn) {
            endRoundBtn.addEventListener('click', () => {
                this.endRound();
            });
        }

        // Edit past results button
        const editPastResultsBtn = document.getElementById('edit-past-results-btn');
        if (editPastResultsBtn) {
            editPastResultsBtn.addEventListener('click', () => {
                this.showEditPastResults();
            });
        }

        // Close past results modal
        const closePastResultsBtn = document.getElementById('close-past-results-btn');
        if (closePastResultsBtn) {
            closePastResultsBtn.addEventListener('click', () => {
                ui.hideAllModals();
            });
        }

        // Regenerate prompt modal buttons
        const regenerateFutureBtn = document.getElementById('regenerate-future-rounds-btn');
        if (regenerateFutureBtn) {
            regenerateFutureBtn.addEventListener('click', () => {
                this.handleRegenerateFutureRounds();
            });
        }

        const updateStandingsOnlyBtn = document.getElementById('update-standings-only-btn');
        if (updateStandingsOnlyBtn) {
            updateStandingsOnlyBtn.addEventListener('click', () => {
                this.handleUpdateStandingsOnly();
            });
        }

        // Export standings as CSV button
        const exportCsvBtn = document.getElementById('export-standings-csv-btn');
        if (exportCsvBtn) {
            exportCsvBtn.addEventListener('click', () => {
                this.exportStandingsCSV();
            });
        }

        // Toggle edit pairings button
        const toggleEditPairingsBtn = document.getElementById('toggle-edit-pairings-btn');
        if (toggleEditPairingsBtn) {
            toggleEditPairingsBtn.addEventListener('click', () => {
                this.toggleEditPairings();
            });
        }
    }

    toggleTimer() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        if (round.timerState.running) {
            round.pauseTimer();
        } else {
            round.resumeTimer();
        }

        ui.updateTimerButton(round.timerState.running);
        this.saveState();
    }

    adjustTimer(seconds) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        round.adjustTimer(seconds);

        // If timer was running, update startedAt to account for adjustment
        if (round.timerState.running) {
            round.timerState.startedAt = Date.now();
        }

        ui.updateTimerDisplay(round.timerState.remaining, round.timerState.remaining <= 5 * 60);
        this.saveState();
    }

    setCustomTimer() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const input = document.getElementById('timer-input-header');
        const minutes = parseInt(input.value);

        if (isNaN(minutes) || minutes < 1) {
            ui.showNotification('Please enter a valid number of minutes');
            return;
        }

        const seconds = minutes * 60;
        round.setTimer(seconds);

        // Always start/resume the timer after setting it
        round.resumeTimer();

        input.value = '';
        this.saveState();
    }

    submitResult(pairingId, format) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Get input values
        const p1Input = document.getElementById(`p1-games-${pairingId}`);
        const p2Input = document.getElementById(`p2-games-${pairingId}`);

        const p1Games = parseInt(p1Input.value) || 0;
        const p2Games = parseInt(p2Input.value) || 0;

        // Check if it's a draw (inputs are disabled when draw is set)
        const draws = p1Input.disabled ? 1 : 0;

        // Validate result
        const validation = Validators.validateMatchResult(format, p1Games, p2Games, draws);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        // Submit or edit result
        if (pairing.result.confirmed) {
            pairing.editResult(p1Games, p2Games, draws);
        } else {
            pairing.confirmResult(p1Games, p2Games, draws);
        }

        // Update standings
        this.currentPhase.updateStandings();

        // Re-render the round detail view
        const phaseIndex = this.tournament.currentPhaseIndex;
        const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${round.roundNumber}-tab`);
        if (roundTab) {
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);
        }

        // Update standings tab
        ui.renderStandings(this.currentPhase);

        // Save state
        this.saveState();
    }

    setDrawResult(pairingId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Set result to 1-1-1 (draw)
        pairing.result.player1Games = 1;
        pairing.result.player2Games = 1;
        pairing.result.draws = 1;

        // Re-render the round detail view
        const phaseIndex = this.tournament.currentPhaseIndex;
        const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${round.roundNumber}-tab`);
        if (roundTab) {
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);
        }

        // Save state
        this.saveState();
    }

    clearDrawResult(pairingId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Clear the draw result
        pairing.result.player1Games = 0;
        pairing.result.player2Games = 0;
        pairing.result.draws = 0;

        // Re-render the round detail view
        const phaseIndex = this.tournament.currentPhaseIndex;
        const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${round.roundNumber}-tab`);
        if (roundTab) {
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);
        }

        // Save state
        this.saveState();
    }

    toggleEditPairings() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const editSection = document.getElementById('edit-pairings-section');
        const toggleBtn = document.getElementById('toggle-edit-pairings-btn');

        if (editSection.style.display === 'none') {
            // Show edit pairings section
            editSection.style.display = 'block';
            toggleBtn.textContent = 'Hide Pairings';
            ui.renderActivePairings(round);
        } else {
            // Hide edit pairings section
            editSection.style.display = 'none';
            toggleBtn.textContent = 'Edit Pairings';
        }
    }

    endRound() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        // Check if all results are confirmed
        if (!round.allResultsConfirmed()) {
            ui.showNotification('Please enter all match results before ending the round');
            return;
        }

        // Confirm end round
        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'End Round?';
        document.getElementById('confirm-modal-message').textContent =
            `End Round ${round.roundNumber} and proceed to the next round? (You can edit results later via the Standings tab if needed.)`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            // Stop timer
            if (this.timerInterval) {
                clearInterval(this.timerInterval);
                this.timerInterval = null;
            }
            round.pauseTimer();

            // Hide header timer
            const timerHeader = document.getElementById('timer-header');
            if (timerHeader) {
                timerHeader.style.display = 'none';
            }

            // Restore original browser title
            if (this.originalTitle) {
                document.title = this.originalTitle;
            }

            // Mark round as completed
            round.status = 'completed';

            // Activate any players waiting to join
            this.currentPhase.players.forEach(player => {
                if (!player.active && player.joinedRound === this.currentPhase.currentRound + 1) {
                    player.active = true;
                }
            });

            // Update standings
            this.currentPhase.updateStandings();
            ui.renderStandings(this.currentPhase);

            // Update round navigation tabs
            ui.renderRoundTabs(this.currentPhase, this.tournament);

            // Update tournament header
            ui.renderTournamentHeader(this.tournament);

            // Check if phase is complete
            if (this.currentPhase.currentRound >= this.currentPhase.numberOfRounds) {
                // Phase complete - switch to standings
                ui.switchTab('standings');

                // Hide add round and finish early buttons (phase complete)
                document.getElementById('add-round-btn').style.display = 'none';
                document.getElementById('finish-phase-early-btn').style.display = 'none';

                // Check if there's a next phase and automatically prompt to start it
                if (this.tournament.currentPhaseIndex < this.tournament.phases.length - 1) {
                    document.getElementById('next-phase-btn').style.display = 'inline-block';
                    ui.showNotification(`Phase "${this.currentPhase.name}" completed!`);

                    // Automatically show the next phase modal
                    setTimeout(() => {
                        this.startNextPhase();
                    }, 500);
                } else {
                    // This was the final phase
                    ui.showNotification(`Tournament complete! Phase "${this.currentPhase.name}" finished. View final standings.`);
                }
            } else {
                // More rounds to play - create/show next round detail
                // Create next round
                const nextRound = this.currentPhase.startNextRound();
                nextRound.status = 'pending'; // Will need pairings generated

                // Update round tabs to show new round
                ui.renderRoundTabs(this.currentPhase, this.tournament);

                // Switch to the new round's detail view
                const phaseIndex = this.tournament.currentPhaseIndex;
                this.showRoundDetail(phaseIndex, nextRound.roundNumber);

                ui.showNotification(`Round ${round.roundNumber} completed! Generate pairings for Round ${nextRound.roundNumber}.`);

                // Show finish early button now that at least one round is complete
                const finishEarlyBtn = document.getElementById('finish-phase-early-btn');
                if (finishEarlyBtn) {
                    finishEarlyBtn.style.display = 'inline-block';
                }
            }

            // Save state
            this.saveState();

            ui.hideAllModals();
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    }

    // ===== EDIT PAST RESULTS =====

    showEditPastResults() {
        if (!this.currentPhase) return;

        ui.renderPastResults(this.currentPhase);
        ui.showModal('edit-past-results-modal');
    }

    setPastDrawResult(roundNumber, pairingId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.rounds.find(r => r.roundNumber === roundNumber);
        if (!round) return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Set result to 1-1-1 (draw)
        pairing.result.player1Games = 1;
        pairing.result.player2Games = 1;
        pairing.result.draws = 1;

        // Re-render past results to update UI
        ui.renderPastResults(this.currentPhase);

        // Save state
        this.saveState();
    }

    clearPastDrawResult(roundNumber, pairingId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.rounds.find(r => r.roundNumber === roundNumber);
        if (!round) return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Clear the draw result
        pairing.result.player1Games = 0;
        pairing.result.player2Games = 0;
        pairing.result.draws = 0;

        // Re-render past results to update UI
        ui.renderPastResults(this.currentPhase);

        // Save state
        this.saveState();
    }

    updatePastResult(roundNumber, pairingId, format) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.rounds.find(r => r.roundNumber === roundNumber);
        if (!round) return;

        const pairing = round.getPairing(pairingId);
        if (!pairing || pairing.isBye()) return;

        // Get input values
        const p1Input = document.getElementById(`past-p1-games-${roundNumber}-${pairingId}`);
        const p2Input = document.getElementById(`past-p2-games-${roundNumber}-${pairingId}`);

        const p1Games = parseInt(p1Input.value) || 0;
        const p2Games = parseInt(p2Input.value) || 0;

        // Check if it's a draw (inputs are disabled when draw is set)
        const draws = p1Input.disabled ? 1 : 0;

        // Validate result
        const validation = Validators.validateMatchResult(format, p1Games, p2Games, draws);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        // Update the result
        pairing.editResult(p1Games, p2Games, draws);

        // Check if there are any future rounds that might be affected
        const hasFutureRounds = this.currentPhase.rounds.some(r => r.roundNumber > roundNumber);

        if (hasFutureRounds) {
            // Store the round number for later use
            this.editedRoundNumber = roundNumber;

            // Show regeneration prompt
            ui.hideModal('edit-past-results-modal');
            ui.showModal('regenerate-prompt-modal');
        } else {
            // No future rounds, just update standings
            this.currentPhase.updateStandings();
            ui.renderStandings(this.currentPhase);
            ui.renderPastResults(this.currentPhase);
            this.saveState();
            ui.showNotification('Result updated and standings recalculated');
        }
    }

    handleRegenerateFutureRounds() {
        if (!this.currentPhase || this.editedRoundNumber === undefined) return;

        // Delete all rounds after the edited round
        this.currentPhase.rounds = this.currentPhase.rounds.filter(r => r.roundNumber <= this.editedRoundNumber);

        // Update current round number
        this.currentPhase.currentRound = this.editedRoundNumber;

        // Recalculate standings
        this.currentPhase.updateStandings();

        // Clear the edited round number
        this.editedRoundNumber = undefined;

        // Update UI
        ui.renderStandings(this.currentPhase);
        ui.hideAllModals();

        this.saveState();

        ui.showNotification('Future rounds deleted. Standings updated. Generate new pairings to continue.');

        // Switch to standings tab
        ui.switchTab('standings');
    }

    handleUpdateStandingsOnly() {
        if (!this.currentPhase) return;

        // Just update standings without touching pairings
        this.currentPhase.updateStandings();

        // Clear the edited round number
        this.editedRoundNumber = undefined;

        // Update UI
        ui.renderStandings(this.currentPhase);
        ui.hideAllModals();

        this.saveState();

        ui.showNotification('Standings updated. Future round pairings remain unchanged.');
    }

    // ===== ROUND DETAIL VIEWS =====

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

    // ===== TOURNAMENT NOTES =====

    setupNotesHandlers() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea) {
            // Load saved notes on startup
            this.loadNotes();

            // Save notes when user types (debounced)
            let notesTimeout = null;
            notesTextarea.addEventListener('input', () => {
                clearTimeout(notesTimeout);
                notesTimeout = setTimeout(() => {
                    this.saveNotes();
                }, 500); // Save after 500ms of inactivity
            });
        }
    }

    saveNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea && this.tournament) {
            const notes = notesTextarea.value;
            localStorage.setItem('tournament-notes', notes);
        }
    }

    loadNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea) {
            const savedNotes = localStorage.getItem('tournament-notes');
            if (savedNotes) {
                notesTextarea.value = savedNotes;
            }
        }
    }

    clearNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea) {
            notesTextarea.value = '';
            localStorage.removeItem('tournament-notes');
        }
    }

    // ===== CSV EXPORT =====

    exportStandingsCSV() {
        if (!this.tournament || !this.currentPhase) return;

        const standings = this.currentPhase.standings;

        if (standings.length === 0) {
            ui.showNotification('No standings to export');
            return;
        }

        // Create CSV header
        const headers = ['Rank', 'Player', 'Points', 'Match Wins', 'Match Losses', 'Match Draws',
                        'Game Wins', 'Game Losses', 'OMW%', 'GW%', 'OGW%'];
        let csv = headers.join(',') + '\n';

        // Add data rows
        standings.forEach((standing, index) => {
            const row = [
                index + 1,
                `"${standing.player.name.replace(/"/g, '""')}"`, // Escape quotes in player names
                standing.matchPoints,
                standing.matchWins,
                standing.matchLosses,
                standing.matchDraws,
                standing.gameWins,
                standing.gameLosses,
                (standing.opponentMatchWinPercentage * 100).toFixed(1),
                (standing.gameWinPercentage * 100).toFixed(1),
                (standing.opponentGameWinPercentage * 100).toFixed(1)
            ];
            csv += row.join(',') + '\n';
        });

        // Generate filename: YYYYMMDD_[Tournament Name].csv
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const tournamentName = this.tournament.name.replace(/[^a-zA-Z0-9]/g, '_'); // Replace non-alphanumeric chars
        const filename = `${year}${month}${day}_${tournamentName}.csv`;

        // Create blob and download
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        ui.showNotification(`Standings exported as ${filename}`);
    }
}

// Create global app instance
const app = new TournamentApp();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
