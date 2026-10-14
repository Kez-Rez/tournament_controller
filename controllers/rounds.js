// Rounds actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
    addRoundToPhase() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss') { ui.showNotification('This format determines its rounds automatically.'); return; }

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
    },

    addAnotherRound() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss') { ui.showNotification('This format determines its rounds automatically.'); return; }

        document.getElementById('confirm-modal-title').textContent = 'Add Another Round?';
        document.getElementById('confirm-modal-message').textContent =
            `Add Round ${this.currentPhase.numberOfRounds + 1} to "${this.currentPhase.name}"? This will extend the current phase beyond its original ${this.currentPhase.numberOfRounds} rounds.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            ui.hideAllModals();
            this.addRound();
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    },

    confirmAddRound() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss') { ui.showNotification('This format determines its rounds automatically.'); return; }

        document.getElementById('confirm-modal-title').textContent = 'Add Another Round?';
        document.getElementById('confirm-modal-message').textContent =
            `Are you sure you want to add Round ${this.currentPhase.numberOfRounds + 1} to "${this.currentPhase.name}"? This will extend the current phase instead of moving to the next phase.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            ui.hideAllModals();
            this.addRound();
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
            this.startNextPhase(); // Return to next phase modal
        };
    },

    addRound() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss') { ui.showNotification('This format determines its rounds automatically.'); return; }

        if (this.currentPhase.getCurrentRound()?.status !== 'completed') {
            ui.showNotification('Complete the current round before adding another.'); return;
        }
        this.undoManager.saveState(this.tournament, 'Add round');

        // Increment number of rounds
        this.currentPhase.numberOfRounds++;

        // Create the next round
        const nextRound = this.currentPhase.startNextRound();
        nextRound.status = 'pending'; // Needs pairings to be generated

        // Update UI
        ui.renderPhasesList(this.tournament.phases, false);
        ui.renderTournamentHeader(this.tournament);
        ui.renderRoundTabs(this.currentPhase, this.tournament);

        // Switch to the new round tab
        this.showRoundDetail(this.tournament.currentPhaseIndex, nextRound.roundNumber);

        this.saveState();

        ui.showNotification(`Round ${nextRound.roundNumber} ready! Generate pairings to start.`);
    },

    confirmDeleteLastRound() {
        if (!this.currentPhase) return;

        const lastRound = this.currentPhase.rounds[this.currentPhase.rounds.length - 1];
        if (!lastRound) {
            ui.showNotification('No rounds to delete');
            return;
        }

        // Don't allow deleting rounds that have started or completed
        if (lastRound.status === 'active' || lastRound.status === 'completed') {
            ui.showNotification('Cannot delete a round that has started or is completed. End the round first.');
            return;
        }

        document.getElementById('confirm-modal-title').textContent = 'Delete Last Round?';
        document.getElementById('confirm-modal-message').textContent =
            `Are you sure you want to delete Round ${lastRound.roundNumber} from "${this.currentPhase.name}"? This cannot be undone.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            ui.hideAllModals();
            this.deleteLastRound();
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    },

    deleteLastRound() {
        if (!this.currentPhase) return;

        const lastRound = this.currentPhase.rounds[this.currentPhase.rounds.length - 1];
        if (!lastRound || !['pending', 'preview'].includes(lastRound.status)) return;
        this.undoManager.saveState(this.tournament, 'Delete pending round');

        // Remove the round
        this.currentPhase.rounds.pop();
        this.currentPhase.currentRound = this.currentPhase.rounds.length;
        this.currentPhase.numberOfRounds = Math.max(1, this.currentPhase.numberOfRounds - 1);
        this.currentPhase.updateStandings();
        this.clearRoundViews();

        // Update UI
        ui.renderPhasesList(this.tournament.phases, false);
        ui.renderTournamentHeader(this.tournament);
        ui.renderRoundTabs(this.currentPhase, this.tournament);

        // Show the previous round or setup
        if (this.currentPhase.rounds.length > 0) {
            const previousRound = this.currentPhase.rounds[this.currentPhase.rounds.length - 1];
            this.showRoundDetail(this.tournament.currentPhaseIndex, previousRound.roundNumber);
        } else {
            ui.switchTab('setup');
        }

        this.saveState();

        ui.showNotification(`Round ${lastRound.roundNumber} deleted from "${this.currentPhase.name}"`);
    },

    confirmDeleteRound(phaseIndex, roundNumber) {
        const phase = this.tournament.phases[phaseIndex];
        if (!phase) return;

        const round = phase.rounds.find(r => r.roundNumber === roundNumber);
        if (!round) return;

        // Only allow deleting pending/preview rounds (not completed or active)
        if (round.status === 'active') {
            ui.showNotification('Cannot delete an active round. End the round first.');
            return;
        }

        if (round.status === 'completed') {
            ui.showNotification('Cannot delete a completed round. Only pending rounds can be deleted.');
            return;
        }

        // Count how many rounds will be deleted
        const subsequentRounds = phase.rounds.filter(r => r.roundNumber >= roundNumber);
        const roundCount = subsequentRounds.length;

        // Update modal content
        document.getElementById('delete-round-message').textContent =
            `You are about to delete Round ${roundNumber} from "${phase.name}".`;

        const targetText = roundCount === 1
            ? 'this round'
            : `this round and ${roundCount - 1} subsequent round(s)`;
        document.getElementById('delete-round-target').textContent = targetText;

        // Get modal elements
        const input = document.getElementById('delete-round-confirm-input');
        const confirmBtn = document.getElementById('confirm-delete-round-btn');
        const cancelBtn = document.getElementById('cancel-delete-round-btn');

        // Reset input
        input.value = '';
        confirmBtn.disabled = true;

        // Set up input validation
        input.oninput = () => {
            if (input.value.trim() === 'delete') {
                confirmBtn.disabled = false;
            } else {
                confirmBtn.disabled = true;
            }
        };

        // Set up confirm button
        confirmBtn.onclick = () => {
            if (input.value.trim() === 'delete') {
                ui.hideAllModals();
                this.deleteRound(phaseIndex, roundNumber);
            }
        };

        // Set up cancel button
        cancelBtn.onclick = () => {
            ui.hideAllModals();
        };

        // Show modal
        ui.showModal('delete-round-modal');

        // Focus input field
        setTimeout(() => input.focus(), 100);
    },

    deleteRound(phaseIndex, roundNumber) {
        const phase = this.tournament.phases[phaseIndex];
        if (!phase) return;

        // Find the index of the round to delete
        const roundIndex = phase.rounds.findIndex(r => r.roundNumber === roundNumber);
        if (roundIndex === -1) return;

        // Count rounds being deleted for notification
        const deletedCount = phase.rounds.length - roundIndex;

        // Save state for undo before deleting
        this.undoManager.saveState(this.tournament, `Delete Round ${roundNumber} (and ${deletedCount} round${deletedCount > 1 ? 's' : ''} total)`);

        // Remove the round and all subsequent rounds
        phase.rounds.splice(roundIndex);

        // Update numberOfRounds and currentRound
        phase.numberOfRounds = Math.max(1, roundIndex); // Number of rounds is now equal to remaining rounds
        if (phase.currentRound > phase.numberOfRounds) {
            phase.currentRound = phase.numberOfRounds;
        }

        phase.currentRound = phase.rounds.length;
        this.clearRoundViews();
        // Recalculate standings based on remaining rounds
        phase.updateStandings();

        // Update UI
        ui.renderPhasesList(this.tournament.phases, false);
        ui.renderTournamentHeader(this.tournament);
        ui.renderRoundTabs(phase, this.tournament);

        this.saveState();

        // Show notification
        const roundText = deletedCount === 1 ? '1 round' : `${deletedCount} rounds`;
        ui.showNotification(`Deleted ${roundText} from "${phase.name}"`);

        // Check if phase is now complete (all rounds done)
        if (phase.currentRound >= phase.numberOfRounds && phase.numberOfRounds > 0) {
            // Phase is complete, show options modal
            setTimeout(() => {
                this.showAfterDeleteOptions(phaseIndex);
            }, 500);
        } else if (phase.rounds.length > 0) {
            // Show the last remaining round
            const lastRound = phase.rounds[phase.rounds.length - 1];
            this.showRoundDetail(phaseIndex, lastRound.roundNumber);
        } else {
            // No rounds left, show options
            this.showAfterDeleteOptions(phaseIndex);
        }
    },

    showAfterDeleteOptions(phaseIndex) {
        const phase = this.tournament.phases[phaseIndex];
        if (!phase) return;

        // Count completed rounds
        const completedRounds = phase.rounds.filter(r => r.status === 'completed').length;

        // Update message
        const message = completedRounds > 0
            ? `Phase "${phase.name}" has ${completedRounds} completed round(s).`
            : `Phase "${phase.name}" has no completed rounds. Standings are based on current data.`;
        document.getElementById('after-delete-message').textContent = message;

        // Check if there's a next phase
        const hasNextPhase = (phaseIndex + 1) < this.tournament.phases.length;
        const nextPhaseBtn = document.getElementById('after-delete-next-phase-btn');

        if (hasNextPhase) {
            nextPhaseBtn.style.display = 'block';
            nextPhaseBtn.onclick = () => {
                ui.hideAllModals();
                this.startNextPhase();
            };
        } else {
            nextPhaseBtn.style.display = 'none';
        }

        // Set up end competition button
        document.getElementById('after-delete-end-comp-btn').onclick = () => {
            ui.hideAllModals();
            this.endCompetitionEarly();
        };

        // Set up cancel button
        document.getElementById('after-delete-cancel-btn').onclick = () => {
            ui.hideAllModals();
            // Show standings or setup depending on what's available
            if (phase.rounds.length > 0) {
                // Show the last round's standings sub-tab
                const lastRound = phase.rounds[phase.rounds.length - 1];
                this.showRoundDetail(phaseIndex, lastRound.roundNumber);

                // Switch to standings sub-tab within that round
                const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${lastRound.roundNumber}-tab`);
                if (roundTab) {
                    const standingsSubTab = roundTab.querySelector('.round-sub-tab[data-subtab="standings"]');
                    if (standingsSubTab) {
                        standingsSubTab.click();
                    }
                }
            } else {
                ui.switchTab('setup');
            }
        };

        // Show modal
        ui.showModal('after-delete-round-modal');
    },

    endCompetitionEarly() {
        this.finishPhaseEarly();
    },

    finishPhaseEarly() {
        if (!this.currentPhase) return;
        const phase = this.currentPhase;
        if (phase.type !== 'swiss' || phase.getCurrentRound()?.status === 'active' || !phase.rounds.some(round => round.status === 'completed')) {
            ui.showNotification('Finish early is available for Swiss phases after a completed round, with no round in progress.');
            return;
        }

        const confirmModal = document.getElementById('confirm-modal');
        document.getElementById('confirm-modal-title').textContent = 'Finish Phase Early?';
        document.getElementById('confirm-modal-message').textContent =
            `End "${this.currentPhase.name}" now after ${this.currentPhase.currentRound} round(s)? This will skip the remaining rounds.`;

        ui.showModal('confirm-modal');

        document.getElementById('confirm-modal-yes-btn').onclick = () => {
            this.undoManager.saveState(this.tournament, 'Finish phase early');
            phase.rounds = phase.rounds.filter(round => round.status === 'completed');
            phase.currentRound = phase.rounds[phase.rounds.length - 1].roundNumber;
            phase.numberOfRounds = phase.currentRound;
            phase.updateStandings();
            this.clearRoundViews();
            ui.renderRoundTabs(phase, this.tournament);

            // Update UI
            ui.renderPhasesList(this.tournament.phases, false);
            ui.renderTournamentHeader(this.tournament);

            // Show next phase button if available
            if (this.tournament.currentPhaseIndex < this.tournament.phases.length - 1) {
                document.getElementById('next-phase-btn').style.display = 'inline-block';
            }

            // Hide finish early button
            document.getElementById('finish-phase-early-btn').style.display = 'none';

            this.saveState();
            ui.hideAllModals();

            ui.showNotification(`Phase "${this.currentPhase.name}" completed early! View final standings.`);
            ui.switchTab('standings');
        };

        document.getElementById('confirm-modal-no-btn').onclick = () => {
            ui.hideAllModals();
        };
    },

    startNextPhase() {
        if (!this.tournament || !this.currentPhase || !this.currentPhase.isComplete()) return;

        // Get next phase
        const nextPhaseIndex = this.tournament.currentPhaseIndex + 1;
        if (nextPhaseIndex >= this.tournament.phases.length) {
            ui.showNotification('No more phases available!');
            return;
        }

        const nextPhase = this.tournament.phases[nextPhaseIndex];

        // Update modal title and description
        const modal = document.getElementById('next-phase-modal');
        const modalTitle = modal.querySelector('h3');
        const modalDesc = modal.querySelector('p');

        modalTitle.textContent = `${this.currentPhase.name} Complete`;
        if (modalDesc) {
            modalDesc.textContent = `Current phase is complete. You can add another round to "${this.currentPhase.name}", or start "${nextPhase.name}".`;
        }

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

        // Set up "Add Another Round" handler with confirmation
        const addRoundInsteadBtn = document.getElementById('add-round-instead-btn');
        if (addRoundInsteadBtn) {
            addRoundInsteadBtn.onclick = () => {
                ui.hideAllModals();
                this.confirmAddRound();
            };
        }
    },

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
    },

    confirmNextPhase() {
        if (!this.currentPhase?.isComplete()) return;
        const selectedOption = document.querySelector('input[name="next-phase-players"]:checked').value;
        const nextPhaseIndex = this.tournament.currentPhaseIndex + 1;
        const nextPhase = this.tournament.phases[nextPhaseIndex];

        let selectedPlayers = [];

        if (selectedOption === 'all') {
            // Include all active players from current phase
            selectedPlayers = this.currentPhase.standings.filter(s => s.player.active && !s.player.dropped).map(s => s.player);
        } else if (selectedOption === 'manual') {
            // Get manually selected players
            const checkboxes = document.querySelectorAll('#manual-player-selection input[type="checkbox"]:checked');
            const selectedIds = Array.from(checkboxes).map(cb => cb.value);
            selectedPlayers = this.currentPhase.players.filter(p => selectedIds.includes(p.id));
        } else {
            // Parse top X selection
            const topCount = parseInt(selectedOption.replace('top', ''));
            selectedPlayers = this.currentPhase.standings.filter(s => s.player.active && !s.player.dropped).slice(0, topCount).map(s => s.player);
        }

        // Validate selection
        if (selectedPlayers.length === 0) {
            ui.showNotification('Error: No players selected!', 'error');
            return;
        }

        selectedPlayers.sort((a, b) => this.currentPhase.standings.findIndex(s => s.player.id === a.id) - this.currentPhase.standings.findIndex(s => s.player.id === b.id));
        // Transfer players to next phase
        selectedPlayers.forEach(player => {
            // Create a copy of the player with reset stats
            const phasePlayer = new Player(player.name, player.lockedTable, player.skillCategory);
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
        this.refreshStandings();

        // Hide next phase button, show finish early button
        document.getElementById('next-phase-btn').style.display = 'none';
        document.getElementById('finish-phase-early-btn').style.display = 'none'; // Only show after round 1 complete

        // Auto-create Round 1 and navigate to it
        if (selectedPlayers.length >= 2 && this.currentPhase.rounds.length === 0) {
            // Create Round 1 (without pairings, status = 'pending')
            const round = this.currentPhase.startNextRound();
            round.status = 'pending';

            // Create round tabs
            ui.renderRoundTabs(this.currentPhase, this.tournament);

            // Navigate to Round 1 Pairings tab
            const phaseIndex = this.tournament.currentPhaseIndex;
            this.showRoundDetail(phaseIndex, round.roundNumber);

            ui.showNotification(`${nextPhase.name} started with ${selectedPlayers.length} player(s)! Generate pairings to begin.`);
        } else {
            // Fallback to players tab if something went wrong
            ui.switchTab('players');
            ui.showNotification(`${nextPhase.name} started with ${selectedPlayers.length} player(s)!`);
        }

        this.saveState();
    }
});
