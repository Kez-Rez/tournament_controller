// Results actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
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
    },

    collectResult(pod, prefix = '') {
        const mode = pod.result.confirmed ? ResultService.mode(pod.result, this.currentPhase) : (this.currentPhase.podConfig.scoringMode || 'placement');
        const result = { scoringMode: mode, placements: {}, manualPoints: {}, matchResults: {}, battlePoints: {}, gameScores: {} };
        const read = (kind, id) => {
            const input = document.getElementById(prefix + kind + '-' + pod.id + '-' + id);
            if (!input || input.value === '') throw new Error('Enter a result for every player.');
            return input.value;
        };
        pod.players.forEach(player => {
            if (mode === 'manual') result.manualPoints[player.id] = Number(read('manual-points', player.id));
            else if (mode === 'warhammer') {
                result.matchResults[player.id] = read('wh-result', player.id);
                result.battlePoints[player.id] = Number(read('wh-bp', player.id));
            } else if (mode === 'games') result.gameScores[player.id] = Number(read('games', player.id));
            else {
                const value = read('placement', player.id);
                result.placements[player.id] = value === 'draw' ? 'draw' : Number(value);
            }
        });
        if (mode === 'games') result.gameDraws = pod.result.gameDraws ?? 0;
        return result;
    },

    submitResult(podId) {
        const round = this.currentPhase?.getCurrentRound(), pod = round?.getPairing(podId);
        if (!pod || pod.isBye() || round.status !== 'active') return;
        try { this.commitResult(pod, this.collectResult(pod)); }
        catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    commitResult(pod, input) {
        const result = ResultService.build(pod, this.currentPhase, input);
        this.undoManager.saveState(this.tournament, 'Update result');
        pod.result = result;
        this.currentPhase.updateStandings();
        this.refreshStandings();
        const round = this.currentPhase.getCurrentRound();
        ui.renderRoundDetail(round, this.currentPhase, this.tournament, this.tournament.currentPhaseIndex);
        this.saveState();
    },

    submitResultConfirmed(pod, placements) {
        try { this.commitResult(pod, { scoringMode: 'placement', placements }); }
        catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    submitDraw(podId) {
        const pod = this.currentPhase?.getCurrentRound()?.getPairing(podId);
        if (!pod || pod.players.length !== 2 || this.currentPhase.getCurrentRound().status !== 'active') return;
        this.submitResultConfirmed(pod, Object.fromEntries(pod.players.map(player => [player.id, 'draw'])));
    },

    submitGameDraw(podId, roundNumber = null) {
        if (this.currentPhase?.type === 'elimination') return;
        if (roundNumber !== null) { this.updatePastResult(roundNumber, podId, true); return; }
        const round = this.currentPhase?.getCurrentRound(), pod = round?.getPairing(podId);
        if (!pod || pod.isBye() || round.status !== 'active') return;
        try { this.commitResult(pod, { ...this.collectResult(pod), matchDraw: true }); }
        catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    submitWarhammerDraw(podId) {
        const pod = this.currentPhase?.getCurrentRound()?.getPairing(podId);
        if (!pod || pod.players.length !== 2) return;
        try {
            const input = this.collectResult(pod);
            input.matchResults = Object.fromEntries(pod.players.map(player => [player.id, 'draw']));
            this.commitResult(pod, input);
        } catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    validatePlacementSequence(placements) {
        const placementValues = Object.values(placements).map(Number).sort((a, b) => a - b);
        const issues = [];

        // Count how many players have each placement
        const placementCounts = {};
        placementValues.forEach(p => {
            placementCounts[p] = (placementCounts[p] || 0) + 1;
        });

        // Check if placements follow proper tie rules
        let expectedNext = 1;
        const usedPlacements = Object.keys(placementCounts).map(Number).sort((a, b) => a - b);

        usedPlacements.forEach(placement => {
            const count = placementCounts[placement];

            if (placement !== expectedNext) {
                // Found a gap that shouldn't exist
                const skippedPlacements = [];
                for (let i = expectedNext; i < placement; i++) {
                    skippedPlacements.push(i);
                }
                if (skippedPlacements.length > 0) {
                    issues.push(`Placement ${placement}${this.getOrdinalSuffix(placement)} is used, but ${skippedPlacements.map(p => p + this.getOrdinalSuffix(p)).join(', ')} ${skippedPlacements.length === 1 ? 'is' : 'are'} skipped without a tie.`);
                }
            }

            expectedNext = placement + count;
        });

        return {
            valid: issues.length === 0,
            issues: issues
        };
    },

    submitManualPointsConfirmed(pod, manualPoints) {
        try { this.commitResult(pod, { scoringMode: 'manual', manualPoints }); }
        catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    submitWarhammerResultsConfirmed(pod, matchResults, battlePoints) {
        try { this.commitResult(pod, { scoringMode: 'warhammer', matchResults, battlePoints }); }
        catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    showPlacementWarningModal(issues, podId) {
        const content = document.getElementById('placement-warning-content');
        const suppressCheckbox = document.getElementById('suppress-placement-warning');
        const continueBtn = document.getElementById('placement-warning-continue-btn');
        const cancelBtn = document.getElementById('placement-warning-cancel-btn');

        // Build content
        let issuesHtml = '<p><strong>The following issues were detected:</strong></p><ul style="margin-left: 1.5rem;">';
        issues.forEach(issue => {
            issuesHtml += `<li style="margin-bottom: 0.5rem;">${issue}</li>`;
        });
        issuesHtml += '</ul>';
        content.innerHTML = issuesHtml;

        // Reset checkbox
        suppressCheckbox.checked = false;

        // Setup button handlers
        continueBtn.onclick = () => {
            if (suppressCheckbox.checked) {
                this.suppressPlacementWarning = true;
            }
            ui.hideAllModals();
            // Re-submit with validation suppressed
            this.submitResult(podId);
        };

        cancelBtn.onclick = () => {
            ui.hideAllModals();
        };

        ui.showModal('placement-warning-modal');
    },

    showPastResultPlacementWarningModal(issues, roundNumber, podId) {
        const content = document.getElementById('placement-warning-content');
        const suppressCheckbox = document.getElementById('suppress-placement-warning');
        const continueBtn = document.getElementById('placement-warning-continue-btn');
        const cancelBtn = document.getElementById('placement-warning-cancel-btn');

        // Build content
        let issuesHtml = '<p><strong>The following issues were detected:</strong></p><ul style="margin-left: 1.5rem;">';
        issues.forEach(issue => {
            issuesHtml += `<li style="margin-bottom: 0.5rem;">${issue}</li>`;
        });
        issuesHtml += '</ul>';
        content.innerHTML = issuesHtml;

        // Reset checkbox
        suppressCheckbox.checked = false;

        // Setup button handlers
        continueBtn.onclick = () => {
            if (suppressCheckbox.checked) {
                this.suppressPlacementWarning = true;
            }
            ui.hideAllModals();
            // Re-submit with validation suppressed
            this.updatePastResult(roundNumber, podId);
        };

        cancelBtn.onclick = () => {
            ui.hideAllModals();
        };

        ui.showModal('placement-warning-modal');
    },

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
    },

    endRound() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        if (this.currentPhase.type === 'elimination' && round.pairings.some(pod => !ResultService.winnerId(pod))) {
            ui.showNotification('Every elimination pod must have one winner.'); return;
        }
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
            if (this.currentPhase.type === 'elimination' && round.pairings.some(pod => !ResultService.winnerId(pod))) {
                ui.showNotification('Every elimination pod must have one winner.'); return;
            }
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
                if (!player.active && !player.dropped && player.joinedRound === this.currentPhase.currentRound + 1) {
                    player.active = true;
                }
            });

            // Update standings
            this.currentPhase.updateStandings();
            this.refreshStandings();

            // Update round navigation tabs
            ui.renderRoundTabs(this.currentPhase, this.tournament);

            // Update tournament header
            ui.renderTournamentHeader(this.tournament);

            // Check if phase is complete
            if (this.currentPhase.isComplete()) {
                // Phase complete - redirect to last round's standings sub-tab
                const lastRound = this.currentPhase.rounds[this.currentPhase.rounds.length - 1];
                const phaseIndex = this.tournament.currentPhaseIndex;
                this.showRoundDetail(phaseIndex, lastRound.roundNumber);

                // Switch to standings sub-tab within that round
                setTimeout(() => {
                    const roundTab = document.getElementById(`round-p${phaseIndex + 1}r${lastRound.roundNumber}-tab`);
                    if (roundTab) {
                        const standingsSubTab = roundTab.querySelector('.round-sub-tab[data-subtab="standings"]');
                        if (standingsSubTab) {
                            standingsSubTab.click();
                        }
                    }
                }, 100);

                // Hide finish early button (phase complete)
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
                    ui.showNotification(`Tournament complete! Phase "${this.currentPhase.name}" finished. You can add another round or view final standings.`);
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
    },

    showEditPastResults() {
        if (!this.currentPhase) return;

        ui.renderPastResults(this.currentPhase);
        ui.showModal('edit-past-results-modal');
    },

    updatePastResult(roundNumber, podId, matchDraw = false) {
        const round = this.currentPhase?.rounds.find(r => r.roundNumber === roundNumber);
        const pod = round?.getPairing(podId);
        if (!pod || pod.isBye() || round.status !== 'completed') return;
        try {
            const result = ResultService.build(pod, this.currentPhase, { ...this.collectResult(pod, 'past-' + roundNumber + '-'), matchDraw });
            const future = this.currentPhase.rounds.some(r => r.roundNumber > roundNumber);
            if (future && this.currentPhase.type === 'elimination' &&
                !confirm('This correction will remove later rounds and their results so the bracket can be rebuilt. Continue?')) return;
            this.undoManager.saveState(this.tournament, 'Edit past result');
            pod.result = result;
            this.currentPhase.updateStandings();
            if (future && this.currentPhase.type === 'elimination') {
                this.editedRoundNumber = roundNumber;
                this.handleRegenerateFutureRounds();
            } else if (future) {
                this.editedRoundNumber = roundNumber;
                ui.showModal('regenerate-prompt-modal');
            } else {
                this.refreshStandings();
                ui.renderPastResults(this.currentPhase);
            }
            this.saveState();
        } catch (error) { ui.showNotification(error.message, 'warning'); }
    },

    updatePastResultConfirmed(roundNumber, podId, placements) {
        const pod = this.currentPhase?.rounds.find(r => r.roundNumber === roundNumber)?.getPairing(podId);
        if (!pod) return;
        this.submitResultConfirmed(pod, placements);
    },

    handleRegenerateFutureRounds() {
        if (!this.currentPhase || this.editedRoundNumber === undefined) return;

        this.undoManager.saveState(this.tournament, 'Rebuild future rounds');
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = null;
        document.getElementById('timer-header').style.display = 'none';
        this.clearRoundViews();
        // Delete all rounds after the edited round
        this.currentPhase.rounds = this.currentPhase.rounds.filter(r => r.roundNumber <= this.editedRoundNumber);

        // Update current round number
        this.currentPhase.currentRound = this.editedRoundNumber;

        // Recalculate standings
        this.currentPhase.updateStandings();

        if (!this.currentPhase.isComplete()) this.currentPhase.startNextRound();
        ui.renderRoundTabs(this.currentPhase, this.tournament);
        // Clear the edited round number
        this.editedRoundNumber = undefined;

        // Update UI
        this.refreshStandings();
        ui.hideAllModals();

        this.saveState();

        ui.showNotification('Future rounds deleted. Standings updated. Generate new pairings to continue.');

        // Switch to standings tab
        ui.switchTab('standings');
    },

    handleUpdateStandingsOnly() {
        if (!this.currentPhase) return;

        // Just update standings without touching pairings
        this.currentPhase.updateStandings();

        // Clear the edited round number
        this.editedRoundNumber = undefined;

        // Update UI
        this.refreshStandings();
        ui.hideAllModals();

        this.saveState();

        ui.showNotification('Standings updated. Future round pairings remain unchanged.');
    }
});
