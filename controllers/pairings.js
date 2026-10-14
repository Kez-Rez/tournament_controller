// Pairings actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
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
    },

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
    },

    generatePairings() {
        if (!this.currentPhase || this.currentPhase.isComplete()) return;
        this.generateRoundPairings(this.currentPhase.getCurrentRound() || this.currentPhase.startNextRound());
    },

    generateRoundPairings(round) {
        if (!this.currentPhase || round !== this.currentPhase.getCurrentRound() || round.status !== 'pending') return;
        this.buildRoundPairings(round, false);
    },

    regenerateRoundPairings(round) {
        if (!this.currentPhase || round !== this.currentPhase.getCurrentRound() || round.status !== 'preview') return;
        this.buildRoundPairings(round, true);
    },

    buildRoundPairings(round, regenerate) {
        try {
            if (this.currentPhase.getActivePlayers().length < 2) throw new Error('Add at least two active players.');
            if (this.defaultSkillCategoryId) this.applyDefaultSkillCategory();
            const engine = new PodPairingEngine(this.currentPhase);
            const locked = round.pairings.filter(pod => pod.locked);
            const pods = regenerate && this.currentPhase.type !== 'swiss'
                ? TournamentRules.assignNumbers(round.pairings, locked) : engine.generatePods(round, locked);
            if (!pods.length) throw new Error('There are no eligible matches for this round.');
            round.pairings = pods; round.status = 'preview';
            round.warnings = engine.getWarnings();
            this.currentPhase.updateStandings();
            ui.renderRoundDetail(round, this.currentPhase, this.tournament, this.tournament.currentPhaseIndex);
            this.saveState();
            ui.showNotification('Pairings ready. Review them before starting the round.');
        } catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    addEmptyPod(round) {
        if (!this.currentPhase || !round) return;

        if (round.status !== 'preview') {
            ui.showNotification('Can only add pods in preview mode');
            return;
        }

        // Find the highest pod number
        let maxPodNumber = 0;
        round.pairings.forEach(pod => {
            if (pod.podNumber > maxPodNumber) {
                maxPodNumber = pod.podNumber;
            }
        });

        // Create a new empty pod
        const newPod = new Pod(maxPodNumber + 1, []);
        round.addPairing(newPod);

        // Re-render the round detail
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Save state
        this.saveState();

        ui.showNotification(`Empty Pod ${newPod.podNumber} added. Drag players into it.`);
    },

    removeEmptyPod(podId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        const pod = round.getPairing(podId);
        if (!pod) return;

        if (pod.players.length > 0) {
            ui.showNotification('Can only remove empty pods. Remove players first.');
            return;
        }

        // Remove the pod
        round.pairings = round.pairings.filter(p => p.id !== podId);

        // Re-render the round detail
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Save state
        this.saveState();

        ui.showNotification(`Pod ${pod.podNumber} removed.`);
    },

    confirmRoundPairings(round) {
        if (!this.currentPhase || !round) return;

        if (round.status !== 'preview') {
            ui.showNotification('Round must be in preview mode to confirm');
            return;
        }

        // Validate pods
        const engine = new PodPairingEngine(this.currentPhase);
        const validationWarnings = engine.validatePods(round.pairings);

        const ids = round.pairings.flatMap(pod => pod.players.map(player => player.id));
        const critical = !round.pairings.length || new Set(ids).size !== ids.length ||
            round.pairings.some(pod => !pod.players.length || pod.players.length > this.currentPhase.podConfig.maxSize) ||
            validationWarnings.some(warning => /missing|Invalid|duplicate/i.test(warning));
        if (critical) { ui.showNotification('Fix invalid, duplicate or missing players/pods before starting.'); return; }
        if (validationWarnings.length > 0) {
            const proceed = confirm('There are warnings with the current pairings:\n\n' +
                validationWarnings.join('\n') +
                '\n\nDo you want to proceed anyway?');

            if (!proceed) return;
        }

        // Save state for undo before confirming round
        this.undoManager.saveState(this.tournament, `Start Round ${round.roundNumber}`);

        // Activate round
        round.status = 'active';
        this.currentPhase.updateStandings();

        // Set timer to phase's default duration
        const timerDurationSeconds = this.currentPhase.roundTimerDuration * 60;
        round.setTimer(timerDurationSeconds);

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
    },

    regenerateUnlockedPairings() {
        this.regenerateRoundPairings(this.currentPhase?.getCurrentRound());
    },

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
    },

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
            const engine = new PodPairingEngine(this.currentPhase);
            const warnings = engine.getWarnings();
            const validationWarnings = engine.validatePods(round.pairings);
            const allWarnings = [...warnings, ...validationWarnings];

            ui.renderPairingsPreview(round, allWarnings);

            // Save state
            this.saveState();
        }
    },

    swapPods(pod1Id, pod2Id) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        const pod1 = round.getPairing(pod1Id);
        const pod2 = round.getPairing(pod2Id);

        if (!pod1 || !pod2) {
            console.error('Invalid pods for swap');
            return;
        }

        console.log('Swapping pods:', pod1.podNumber, '<->', pod2.podNumber);

        // Swap pod numbers
        const tempPodNum = pod1.podNumber;
        pod1.podNumber = pod2.podNumber;
        pod2.podNumber = tempPodNum;

        // Re-render preview
        const engine = new PodPairingEngine(this.currentPhase);
        const warnings = engine.getWarnings();
        const validationWarnings = engine.validatePods(round.pairings);
        const allWarnings = [...warnings, ...validationWarnings];

        ui.renderPairingsPreview(round, allWarnings);

        // Save state
        this.saveState();
    },

    repairCurrentRound() {
        const round = this.currentPhase?.getCurrentRound();
        if (!round || round.status !== 'active') return;
        if (!confirm('Reopen this round to repair its pairings? Results for this round will be cleared and the timer paused. Earlier rounds will stay unchanged.')) return;
        this.undoManager.saveState(this.tournament, 'Repair round pairings');
        round.pauseTimer();
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = null;
        round.status = 'preview';
        round.pairings.forEach(pod => {
            pod.result = { confirmed: false, placements: {} };
            if (pod.isBye()) ResultService.bye(pod, this.currentPhase);
        });
        this.currentPhase.updateStandings();
        this.refreshUI();
        this.saveState();
        ui.showNotification('Pairings reopened. Swap players or regenerate, then confirm the round.');
    },

    swapPodPlayers(playerId, targetPlayerId) {
        const round = this.currentPhase?.getCurrentRound();
        if (!round || round.status !== 'preview' || !targetPlayerId) return;
        const source = round.pairings.find(pod => pod.players.some(player => player.id === playerId));
        const target = round.pairings.find(pod => pod.players.some(player => player.id === targetPlayerId));
        if (!source || !target || source === target) return;
        if (source.locked || target.locked) { ui.showNotification('Unlock both tables before swapping players.'); return; }
        this.undoManager.saveState(this.tournament, 'Swap players');
        const a = source.players.findIndex(player => player.id === playerId);
        const b = target.players.findIndex(player => player.id === targetPlayerId);
        [source.players[a], target.players[b]] = [target.players[b], source.players[a]];
        [source, target].forEach(pod => {
            pod.result = { confirmed: false, placements: {} };
            if (pod.isBye()) ResultService.bye(pod, this.currentPhase);
        });
        this.currentPhase.updateStandings();
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, this.tournament.currentPhaseIndex);
        this.saveState();
    },

    movePlayerBetweenPods(playerId, sourcePodId, targetPodId) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'preview') return;

        const sourcePod = round.getPairing(sourcePodId);
        const targetPod = round.getPairing(targetPodId);

        if (!sourcePod || !targetPod) {
            console.error('Invalid pods for player move');
            return;
        }

        if (sourcePod.locked || targetPod.locked) { ui.showNotification('Unlock both pods before moving players.'); return; }
        if (targetPod.players.length >= this.currentPhase.podConfig.maxSize) { ui.showNotification('The target pod is full.'); return; }
        // Find the player in source pod
        const playerIndex = sourcePod.players.findIndex(p => p.id === playerId);
        if (playerIndex === -1) {
            console.error('Player not found in source pod');
            return;
        }

        // Remove player from source pod
        const player = sourcePod.players.splice(playerIndex, 1)[0];

        // Add player to target pod
        targetPod.players.push(player);
        [sourcePod, targetPod].forEach(pod => {
            pod.result = { placements: {}, confirmed: false };
            if (pod.isBye()) ResultService.bye(pod, this.currentPhase);
        });
        TournamentRules.assignNumbers(round.pairings, round.pairings.filter(pod => pod.locked));
        this.currentPhase.updateStandings();

        console.log(`Moved ${player.name} from Pod ${sourcePod.podNumber} to Pod ${targetPod.podNumber}`);

        // Re-render the round detail view
        const phaseIndex = this.tournament.currentPhaseIndex;
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, phaseIndex);

        // Save state
        this.saveState();
    },

    swapPlayers(sourcePairingId, sourceSlot, targetPairingId, targetSlot) {
        // For pods, redirect to swapPods
        this.swapPods(sourcePairingId, targetPairingId);
    },

    confirmPairings() {
        this.confirmRoundPairings(this.currentPhase?.getCurrentRound());
    }
});
