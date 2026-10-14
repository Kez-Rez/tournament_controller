// Setup actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
    setupTournamentSetupHandlers() {
        // Quick setup preset buttons
        const presetCommanderBtn = document.getElementById('preset-commander-btn');
        if (presetCommanderBtn) {
            presetCommanderBtn.addEventListener('click', () => {
                this.applyCommanderPreset();
            });
        }

        const preset1v1Btn = document.getElementById('preset-1v1-btn');
        if (preset1v1Btn) {
            preset1v1Btn.addEventListener('click', () => {
                this.apply1v1Preset();
            });
        }

        const presetChessBtn = document.getElementById('preset-chess-btn');
        if (presetChessBtn) {
            presetChessBtn.addEventListener('click', () => {
                this.applyChessPreset();
            });
        }

        const presetWarhammerBtn = document.getElementById('preset-warhammer-btn');
        if (presetWarhammerBtn) {
            presetWarhammerBtn.addEventListener('click', () => {
                this.applyWarhammerPreset();
            });
        }

        // Add phase button
        const addPhaseBtn = document.getElementById('add-phase-btn');
        if (addPhaseBtn) {
            addPhaseBtn.addEventListener('click', () => {
                this.addPhase();
            });
        }

        // Launch tournament button
        const launchBtn = document.getElementById('launch-tournament-btn');
        if (launchBtn) {
            launchBtn.addEventListener('click', () => {
                this.launchTournament();
            });
        }

        const updateSettingsBtn = document.getElementById('update-settings-btn');
        if (updateSettingsBtn) {
            updateSettingsBtn.addEventListener('click', () => {
                this.updateTournamentSettings();
            });
        }

        // Add round button
        const addRoundBtn = document.getElementById('add-round-btn');
        if (addRoundBtn) {
            addRoundBtn.addEventListener('click', () => {
                this.addRoundToPhase();
            });
        }

        // Finish phase early button
        const finishPhaseBtn = document.getElementById('finish-phase-early-btn');
        if (finishPhaseBtn) {
            finishPhaseBtn.addEventListener('click', () => {
                this.finishPhaseEarly();
            });
        }

        // Delete last round button
        const deleteLastRoundBtn = document.getElementById('delete-last-round-btn');
        if (deleteLastRoundBtn) {
            deleteLastRoundBtn.addEventListener('click', () => {
                this.confirmDeleteLastRound();
            });
        }

        // Next phase button
        const nextPhaseBtn = document.getElementById('next-phase-btn');
        if (nextPhaseBtn) {
            nextPhaseBtn.addEventListener('click', () => {
                this.startNextPhase();
            });
        }

        // Restart tournament button
        const restartBtn = document.getElementById('restart-tournament-btn');
        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                this.confirmRestart();
            });
        }

        // Pod size change handlers - show/hide placement fields and draw field
        const minPodSizeInput = document.getElementById('pod-min-size');
        const maxPodSizeInput = document.getElementById('pod-max-size');
        const preferredSizeInput = document.getElementById('pod-preferred-size');

        if (minPodSizeInput) {
            minPodSizeInput.addEventListener('input', () => {
                this.updatePlacementFields();
            });
        }
        if (maxPodSizeInput) {
            maxPodSizeInput.addEventListener('input', () => {
                this.updatePlacementFields();
            });
        }
        if (preferredSizeInput) {
            preferredSizeInput.addEventListener('input', () => {
                this.updatePlacementFields();
            });
        }
        // Initialize on page load
        this.updatePlacementFields();

        // Scoring mode change handler - show/hide points per placement section
        const scoringModeSelect = document.getElementById('scoring-mode');
        if (scoringModeSelect) {
            scoringModeSelect.addEventListener('change', () => {
                this.updateScoringModeUI();
            });
            // Initialize on page load
            this.updateScoringModeUI();
        }
    },

    updatePlacementFields() {
        const minPodSize = parseInt(document.getElementById('pod-min-size').value) || 3;
        const maxPodSize = parseInt(document.getElementById('pod-max-size').value) || 4;
        const preferredSize = parseInt(document.getElementById('pod-preferred-size').value) || 4;
        const placementFields = document.querySelectorAll('.placement-field');
        const drawField = document.getElementById('points-draw-field');

        placementFields.forEach(field => {
            const placement = parseInt(field.getAttribute('data-placement'));
            if (placement <= maxPodSize) {
                field.style.display = 'block';
            } else {
                field.style.display = 'none';
            }
        });

        // Show Draw field only when all sizes are 2 (pure 1v1 mode)
        if (drawField) {
            if (minPodSize === 2 && maxPodSize === 2 && preferredSize === 2) {
                drawField.style.display = 'block';
            } else {
                drawField.style.display = 'none';
            }
        }
    },

    updateScoringModeUI() {
        const scoringMode = document.getElementById('scoring-mode').value;
        const pointsSection = document.getElementById('points-per-placement-section');

        if (scoringMode === 'manual') {
            pointsSection.style.display = 'none';
        } else {
            pointsSection.style.display = 'block';
        }
    },

    applyCommanderPreset() {
        // Commander Pods: Min 3, Max 5, Preferred 4
        // Points: 1st=3, 2nd=1, 3rd=1, 4th=0, 5th=0
        // Skill Distribution: Group
        // Scoring: Placement-based
        document.getElementById('pod-min-size').value = '3';
        document.getElementById('pod-max-size').value = '5';
        document.getElementById('pod-preferred-size').value = '4';
        document.getElementById('skill-distribution-mode').value = 'group';
        document.getElementById('scoring-mode').value = 'placement';
        document.getElementById('points-1st').value = '3';
        document.getElementById('points-2nd').value = '1';
        document.getElementById('points-3rd').value = '1';
        document.getElementById('points-4th').value = '0';
        document.getElementById('points-5th').value = '0';

        // Update UI
        this.updatePlacementFields();
        this.updateScoringModeUI();

        // Clear and add default phase
        this.phases = [];
        this.addPhase();
        // Set phase to swiss, best of 1, 1 round
        if (this.phases.length > 0) {
            this.phases[0].type = 'swiss';
            this.phases[0].format = 'bo1';
            this.phases[0].numberOfRounds = 1;
            ui.renderPhasesList(this.phases);
        }

        ui.showNotification('Commander Pods preset applied!');
    },

    apply1v1Preset() {
        // 1v1: Min 2, Max 2, Preferred 2
        // Points: 1st=3, 2nd=0, Draw=1
        // Skill Distribution: None/Ignore
        // Scoring: Placement-based
        document.getElementById('pod-min-size').value = '2';
        document.getElementById('pod-max-size').value = '2';
        document.getElementById('pod-preferred-size').value = '2';
        document.getElementById('skill-distribution-mode').value = 'none';
        document.getElementById('scoring-mode').value = 'games';
        document.getElementById('points-1st').value = '3';
        document.getElementById('points-2nd').value = '0';
        document.getElementById('points-draw').value = '1';

        // Update UI
        this.updatePlacementFields();
        this.updateScoringModeUI();

        // Clear and add default phase
        this.phases = [];
        this.addPhase();
        // Set phase to swiss, best of 3, 3 rounds
        if (this.phases.length > 0) {
            this.phases[0].type = 'swiss';
            this.phases[0].format = 'bo3';
            this.phases[0].numberOfRounds = 3;
            ui.renderPhasesList(this.phases);
        }

        ui.showNotification('1v1 preset applied!');
    },

    applyChessPreset() {
        // Chess: Min 2, Max 2, Preferred 2
        // Points: Win=1, Draw=0.5, Loss=0
        // Skill Distribution: None
        // Scoring: Placement-based with Draw
        document.getElementById('pod-min-size').value = '2';
        document.getElementById('pod-max-size').value = '2';
        document.getElementById('pod-preferred-size').value = '2';
        document.getElementById('skill-distribution-mode').value = 'none';
        document.getElementById('scoring-mode').value = 'placement';
        document.getElementById('points-1st').value = '1';
        document.getElementById('points-2nd').value = '0';
        document.getElementById('points-draw').value = '0.5';

        // Update UI
        this.updatePlacementFields();
        this.updateScoringModeUI();

        // Clear and add default phase
        this.phases = [];
        this.addPhase();
        // Set phase to swiss, best of 1, 5 rounds (typical for casual chess)
        if (this.phases.length > 0) {
            this.phases[0].type = 'swiss';
            this.phases[0].format = 'bo1';
            this.phases[0].numberOfRounds = 5;
            ui.renderPhasesList(this.phases);
        }

        ui.showNotification('Chess preset applied!');
    },

    applyWarhammerPreset() {
        // Warhammer: Min 2, Max 2, Preferred 2
        // Skill Distribution: Ignore
        // Scoring: Warhammer mode (Win/Draw/Loss + Battle Points)
        document.getElementById('pod-min-size').value = '2';
        document.getElementById('pod-max-size').value = '2';
        document.getElementById('pod-preferred-size').value = '2';
        document.getElementById('skill-distribution-mode').value = 'none';
        document.getElementById('scoring-mode').value = 'warhammer';

        // Update UI
        this.updatePlacementFields();
        this.updateScoringModeUI();

        // Clear and add default phase
        this.phases = [];
        this.addPhase();
        // Set phase to swiss, best of 1, 3 rounds
        if (this.phases.length > 0) {
            this.phases[0].type = 'swiss';
            this.phases[0].format = 'bo1';
            this.phases[0].numberOfRounds = 3;
            ui.renderPhasesList(this.phases);
        }

        ui.showNotification('Warhammer preset applied!');
    },

    addPhase() {
        if (!this.phases) {
            this.phases = [];
        }

        const phaseNum = this.phases.length + 1;
        const newPhase = new Phase(`Phase ${phaseNum}`, 'swiss', 'bo1', 1);
        this.phases.push(newPhase);

        ui.renderPhasesList(this.phases);
    },

    removePhase(index) {
        if (this.phases && this.phases.length > 1) {
            this.phases.splice(index, 1);
            ui.renderPhasesList(this.phases);
        } else {
            ui.showNotification('You must have at least one phase');
        }
    },

    updatePhaseName(index, name) {
        const validation = Validators.validatePhaseName(name);
        if (!validation.valid) {
            ui.showNotification(validation.error);
            return;
        }

        if (this.phases && this.phases[index]) {
            this.phases[index].name = name;
        }
    },

    updatePhaseType(index, type) {
        if (this.phases && this.phases[index]) {
            this.phases[index].type = type;
            ui.renderPhasesList(this.phases);
        }
    },

    updateEliminationType(index, eliminationType) {
        if (this.phases && this.phases[index]) {
            this.phases[index].eliminationType = eliminationType;
        }
    },

    updatePhaseFormat(index, format) {
        if (this.phases && this.phases[index]) {
            this.phases[index].format = format;
        }
    },

    updatePhaseRounds(index, rounds) {
        if (this.phases && this.phases[index]) {
            this.phases[index].numberOfRounds = parseInt(rounds) || 1;
        }
    },

    updatePhaseTimerDuration(index, minutes) {
        if (this.phases && this.phases[index]) {
            this.phases[index].roundTimerDuration = parseInt(minutes) || 50;
        }
    },

    updatePhasePlayerSelection(index, selection) {
        if (this.phases && this.phases[index]) {
            this.phases[index].playerSelection = selection;
        }
    },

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

        const podConfig = this.readPodConfig();

        try {
            this.phases.forEach(phase => TournamentRules.validateConfig({ ...phase, podConfig }));
        } catch (error) { ui.showNotification(error.message); return; }
        // Create tournament
        this.tournament = new Tournament(tournamentName);

        // Apply pod configuration and persistent skill categories to all phases
        this.phases.forEach(phase => {
            phase.podConfig = JSON.parse(JSON.stringify(podConfig));
            // Copy persistent skill categories to new tournament
            phase.skillCategories = JSON.parse(JSON.stringify(this.persistentSkillCategories));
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
        document.getElementById('finish-phase-early-btn').style.display = 'none'; // Hidden until at least 1 round is complete
        const deleteLastRoundBtn = document.getElementById('delete-last-round-btn');
        if (deleteLastRoundBtn) deleteLastRoundBtn.style.display = 'none';

        // Render phases as read-only
        ui.renderPhasesList(this.tournament.phases, false);

        // Initialize players list
        ui.renderPlayersList(this.currentPhase);

        // Initialize inline lists
        this.renderPlayerGroupsList();
        this.renderSkillCategoriesList();

        // Initialize skill category dropdowns
        this.updateSkillCategorySelects();

        // Control setup form editability
        this.updateSetupFormState();

        ui.showNotification('Tournament launched! Add players to begin.');
    },

    readPodConfig() {
        const value = id => document.getElementById(id)?.value;
        const config = {
            minSize: Number(value('pod-min-size')), maxSize: Number(value('pod-max-size')),
            preferredSize: Number(value('pod-preferred-size')),
            skillDistributionMode: value('skill-distribution-mode') || 'none',
            scoringMode: value('scoring-mode') || 'placement',
            drawPoints: Number(value('points-draw') ?? 1), pointsPerPlacement: {}
        };
        for (let i = 1; i <= 10; i++) {
            const id = i === 1 ? 'points-1st' : i === 2 ? 'points-2nd' : i === 3 ? 'points-3rd' : 'points-' + i + 'th';
            config.pointsPerPlacement[i] = Number(value(id) ?? 0);
        }
        return config;
    },

    populatePodConfig(config) {
        if (!config) return;
        const fields = {'pod-min-size': config.minSize, 'pod-max-size': config.maxSize,
            'pod-preferred-size': config.preferredSize, 'skill-distribution-mode': config.skillDistributionMode,
            'scoring-mode': config.scoringMode, 'points-draw': config.drawPoints ?? 1};
        for (let i = 1; i <= 10; i++) {
            const id = i === 1 ? 'points-1st' : i === 2 ? 'points-2nd' : i === 3 ? 'points-3rd' : 'points-' + i + 'th';
            fields[id] = config.pointsPerPlacement?.[i] ?? 0;
        }
        Object.entries(fields).forEach(([id,value]) => {
            const input = document.getElementById(id);
            if (input) input.value = value;
        });
        this.updatePlacementFields();
        if (document.getElementById("points-per-placement-section")) this.updateScoringModeUI();
    },

    updateTournamentSettings() {
        if (!this.tournament || !this.currentPhase) return;
        if (this.currentPhase.currentRound > 0) {
            ui.showNotification('Settings are locked once rounds begin. Configure scoring before starting the phase.');
            return;
        }
        const podConfig = this.readPodConfig();
        try { TournamentRules.validateConfig({ ...this.currentPhase, podConfig }); }
        catch (error) { ui.showNotification(error.message); return; }
        this.undoManager.saveState(this.tournament, 'Update settings');
        this.currentPhase.podConfig = podConfig;
        this.saveState();
        ui.showNotification('Tournament settings updated.');
    },

    updateSetupFormState() {
        const hasStartedRounds = this.currentPhase && this.currentPhase.currentRound > 0;

        // Show/hide buttons
        if (this.tournament && !hasStartedRounds) {
            document.getElementById('update-settings-btn').style.display = 'inline-block';
            document.getElementById('launch-tournament-btn').style.display = 'none';
            document.getElementById('setup-locked-message').style.display = 'none';
            this.disableSetupInputs(false);
        } else if (this.tournament && hasStartedRounds) {
            // Lock the rules once results can be recorded.
            document.getElementById('update-settings-btn').style.display = 'none';
            document.getElementById('launch-tournament-btn').style.display = 'none';
            document.getElementById('setup-locked-message').style.display = 'block';

            // Disable only structural settings, keep points editable
            this.disableSetupInputs(true);
        } else {
            document.getElementById('update-settings-btn').style.display = 'none';
            document.getElementById('launch-tournament-btn').style.display = 'inline-block';
            document.getElementById('setup-locked-message').style.display = 'none';
            this.disableSetupInputs(false);
        }
    },

    disableSetupInputs(disabled) {
        // Disable/enable structural settings only (pod sizes, skill distribution)
        document.getElementById('pod-min-size').disabled = disabled;
        document.getElementById('pod-max-size').disabled = disabled;
        document.getElementById('pod-preferred-size').disabled = disabled;
        document.getElementById('skill-distribution-mode').disabled = disabled;

        document.getElementById('scoring-mode').disabled = disabled;
        document.getElementById('points-draw').disabled = disabled;

        // Disable/enable points inputs
        for (let i = 1; i <= 10; i++) {
            const inputId = i === 1 ? 'points-1st' :
                           i === 2 ? 'points-2nd' :
                           i === 3 ? 'points-3rd' :
                           `points-${i}th`;
            const input = document.getElementById(inputId);
            if (input) {
                input.disabled = disabled;
            }
        }
    },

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
    },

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

        this.undoManager.clear();
        this.clearRoundViews();
        document.getElementById('rounds-nav').innerHTML = '';
        document.getElementById('next-phase-btn').style.display = 'none';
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
        document.getElementById('finish-phase-early-btn').style.display = 'none';

        ui.disableTab('players');
        ui.disableTab('round-control');
        ui.disableTab('standings');

        ui.switchTab('setup');
        ui.renderTournamentHeader(null);

        ui.showNotification('Tournament restarted');
    }
});
