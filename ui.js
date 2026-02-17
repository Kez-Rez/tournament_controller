// Tournament Controller - UI Rendering

class UIManager {
    constructor() {
        this.currentTab = 'setup';
        this.draggedElement = null;
        this.draggedPairingId = null;
        this.draggedSlot = null;
    }

    // Tab Management
    switchTab(tabName) {
        // Hide all tabs
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });

        // Deactivate all tab buttons
        document.querySelectorAll('.tab-button').forEach(button => {
            button.classList.remove('active');
        });

        // Show selected tab
        const tabContent = document.getElementById(`${tabName}-tab-content`) || document.getElementById(`${tabName}-tab`);
        if (tabContent) {
            tabContent.classList.add('active');
        }

        // Activate selected tab button
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.classList.add('active');
        }

        this.currentTab = tabName;
    }

    enableTab(tabName) {
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.disabled = false;
        }
    }

    disableTab(tabName) {
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.disabled = true;
        }
    }

    // Render Tournament Header
    renderTournamentHeader(tournament) {
        const tournamentInfo = document.getElementById('tournament-info');
        const nameDisplay = document.getElementById('tournament-name-display');
        const phaseIndicator = document.getElementById('phase-indicator');

        if (tournament) {
            tournamentInfo.style.display = 'flex';
            nameDisplay.textContent = tournament.name;

            const currentPhase = tournament.getCurrentPhase();
            if (currentPhase) {
                const phaseNum = tournament.currentPhaseIndex + 1;
                const roundNum = currentPhase.currentRound;
                if (roundNum > 0) {
                    phaseIndicator.textContent = `Phase ${phaseNum}: Round ${roundNum}`;
                } else {
                    phaseIndicator.textContent = `Phase ${phaseNum}`;
                }
            }
        } else {
            tournamentInfo.style.display = 'none';
        }
    }

    // Render Phase Configuration
    renderPhasesList(phases, canEdit = true) {
        const list = document.getElementById('phases-list');
        list.innerHTML = '';

        if (phases.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No phases configured. Click "Add Phase" to begin.</p>';
            return;
        }

        phases.forEach((phase, index) => {
            const card = document.createElement('div');
            card.className = 'phase-card';
            card.innerHTML = `
                <div class="phase-header">
                    <h4>Phase ${index + 1}: ${phase.name}</h4>
                    ${canEdit ? `<button class="btn btn-danger btn-small" onclick="app.removePhase(${index})">Remove</button>` : ''}
                </div>
                <div class="phase-controls">
                    <div class="form-group">
                        <label>Phase Name</label>
                        <input type="text" value="${phase.name}" onchange="app.updatePhaseName(${index}, this.value)" ${!canEdit ? 'disabled' : ''} />
                    </div>
                    <div class="form-group">
                        <label>Type</label>
                        <select onchange="app.updatePhaseType(${index}, this.value)" ${!canEdit ? 'disabled' : ''}>
                            <option value="swiss" ${phase.type === 'swiss' ? 'selected' : ''}>Swiss</option>
                            <option value="roundrobin" ${phase.type === 'roundrobin' ? 'selected' : ''}>Round Robin</option>
                            <option value="elimination" ${phase.type === 'elimination' ? 'selected' : ''}>Elimination</option>
                        </select>
                    </div>
                    ${phase.type === 'elimination' ? `
                    <div class="form-group">
                        <label>Elimination Type</label>
                        <select onchange="app.updateEliminationType(${index}, this.value)" ${!canEdit ? 'disabled' : ''}>
                            <option value="single" ${phase.eliminationType === 'single' ? 'selected' : ''}>Single</option>
                            <option value="double" ${phase.eliminationType === 'double' ? 'selected' : ''}>Double</option>
                        </select>
                    </div>
                    ` : ''}
                    <div class="form-group">
                        <label>Format</label>
                        <select onchange="app.updatePhaseFormat(${index}, this.value)" ${!canEdit ? 'disabled' : ''}>
                            <option value="bo1" ${phase.format === 'bo1' ? 'selected' : ''}>Best of 1</option>
                            <option value="bo3" ${phase.format === 'bo3' ? 'selected' : ''}>Best of 3</option>
                            <option value="bo5" ${phase.format === 'bo5' ? 'selected' : ''}>Best of 5</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Number of Rounds</label>
                        <input type="number" min="1" value="${phase.numberOfRounds}" onchange="app.updatePhaseRounds(${index}, this.value)" ${!canEdit ? 'disabled' : ''} />
                    </div>
                    ${index > 0 ? `
                    <div class="form-group">
                        <label>Players for this Phase</label>
                        <select onchange="app.updatePhasePlayerSelection(${index}, this.value)" ${!canEdit ? 'disabled' : ''}>
                            <option value="all" ${phase.playerSelection === 'all' ? 'selected' : ''}>All from previous phase</option>
                            <option value="top2" ${phase.playerSelection === 'top2' ? 'selected' : ''}>Top 2</option>
                            <option value="top4" ${phase.playerSelection === 'top4' ? 'selected' : ''}>Top 4</option>
                            <option value="top8" ${phase.playerSelection === 'top8' ? 'selected' : ''}>Top 8</option>
                            <option value="top16" ${phase.playerSelection === 'top16' ? 'selected' : ''}>Top 16</option>
                            <option value="manual" ${phase.playerSelection === 'manual' ? 'selected' : ''}>Choose when transitioning</option>
                        </select>
                    </div>
                    ` : ''}
                </div>
            `;
            list.appendChild(card);
        });
    }

    // Render Players List
    renderPlayersList(phase) {
        this.renderActivePlayers(phase);
        this.renderDroppedPlayers(phase);
    }

    renderActivePlayers(phase) {
        const list = document.getElementById('active-players-list');
        const count = document.getElementById('active-players-count');
        const activePlayers = phase.getActivePlayers();

        count.textContent = activePlayers.length;

        if (activePlayers.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No players added yet.</p>';
            return;
        }

        list.innerHTML = '';
        activePlayers.forEach(player => {
            const card = document.createElement('div');
            card.className = 'player-card';
            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}</span>
                    ${player.lockedTable !== null ? `<span class="badge badge-locked">Table ${player.lockedTable}</span>` : ''}
                    <span class="player-meta">Joined Round ${player.joinedRound}</span>
                </div>
                <div class="player-actions">
                    <button class="btn btn-secondary btn-small" onclick="app.editPlayer('${player.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.dropPlayer('${player.id}')">Drop</button>
                </div>
            `;
            list.appendChild(card);
        });
    }

    renderDroppedPlayers(phase) {
        const list = document.getElementById('dropped-players-list');
        const droppedPlayers = phase.getDroppedPlayers();

        if (droppedPlayers.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No dropped players.</p>';
            return;
        }

        list.innerHTML = '';
        droppedPlayers.forEach(player => {
            const card = document.createElement('div');
            card.className = 'player-card';
            card.style.opacity = '0.7';

            const phaseText = player.droppedAfterPhase ? `Phase ${player.droppedAfterPhase}: Round ${player.droppedAfterRound}` : `Round ${player.droppedAfterRound}`;

            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}</span>
                    <span class="badge badge-dropped">Dropped after ${phaseText}</span>
                </div>
                <div class="player-actions">
                    <button class="btn-icon" onclick="app.readdPlayer('${player.id}')" title="Re-add player">
                        ↩️
                    </button>
                </div>
            `;
            list.appendChild(card);
        });
    }

    // Render Pairings Preview
    renderPairingsPreview(round, warnings = []) {
        const previewMode = document.getElementById('pairing-preview-mode');
        const generateMode = document.getElementById('pairing-generate-mode');
        const warningsContainer = document.getElementById('pairing-warnings');
        const pairingsList = document.getElementById('pairings-preview-list');
        const roundNumber = document.getElementById('current-round-number');

        previewMode.style.display = 'block';
        generateMode.style.display = 'none';
        roundNumber.textContent = round.roundNumber;

        // Display warnings
        warningsContainer.innerHTML = '';
        warnings.forEach(warning => {
            const div = document.createElement('div');
            div.className = 'warning';
            div.textContent = warning;
            warningsContainer.appendChild(div);
        });

        // Display pairings
        pairingsList.innerHTML = '';
        round.pairings.forEach(pairing => {
            const card = this.createPairingCard(pairing, true);
            pairingsList.appendChild(card);
        });

        this.attachDragAndDropHandlers();
    }

    createPairingCard(pairing, draggable = false) {
        const card = document.createElement('div');
        card.className = `pairing-card ${pairing.locked ? 'locked' : ''}`;
        card.setAttribute('data-pairing-id', pairing.id);

        const player1Name = pairing.player1 ? this.escapeHtml(pairing.player1.name) : 'BYE';
        const player2Name = pairing.player2 ? this.escapeHtml(pairing.player2.name) : 'BYE';

        // Make player slots draggable if in preview mode
        const draggableAttr = draggable ? 'draggable="true"' : '';
        const cursorStyle = draggable ? 'cursor: grab;' : '';

        card.innerHTML = `
            <div class="pairing-header">
                <span class="table-number">Table ${pairing.tableNumber}</span>
                <span class="lock-icon" onclick="app.togglePairingLock('${pairing.id}')" style="cursor: pointer;">
                    ${pairing.locked ? '🔒' : '🔓'}
                </span>
            </div>
            <div class="pairing-matchup">
                <div class="player-slot ${!pairing.player1 ? 'bye-indicator' : ''}"
                     ${draggableAttr}
                     data-pairing-id="${pairing.id}"
                     data-slot="player1"
                     style="${cursorStyle}">${player1Name}</div>
                <span class="vs-text">vs</span>
                <div class="player-slot ${!pairing.player2 ? 'bye-indicator' : ''}"
                     ${draggableAttr}
                     data-pairing-id="${pairing.id}"
                     data-slot="player2"
                     style="${cursorStyle}">${player2Name}</div>
            </div>
        `;

        return card;
    }

    // Render Active Pairings for Editing
    renderActivePairings(round) {
        const container = document.getElementById('active-pairings-list');
        if (!container) return;

        container.innerHTML = '';
        round.pairings.forEach(pairing => {
            const card = this.createPairingCard(pairing, true); // draggable = true
            container.appendChild(card);
        });

        this.attachDragAndDropHandlers();
    }

    // Render Results Entry
    renderResults(round, phase) {
        const resultsList = document.getElementById('results-list');
        const roundNumber = document.getElementById('results-round-number');
        const endRoundBtn = document.getElementById('end-round-btn');

        roundNumber.textContent = round.roundNumber;

        resultsList.innerHTML = '';
        round.pairings.forEach(pairing => {
            if (pairing.isBye()) return; // Skip byes

            const card = document.createElement('div');
            card.className = `result-card ${pairing.result.confirmed ? 'completed' : ''}`;

            // Check if result is a draw (1-1-1)
            const isDraw = pairing.result.player1Games === 1 && pairing.result.player2Games === 1 && pairing.result.draws === 1;

            card.innerHTML = `
                <div class="result-header">
                    <span class="table-number">Table ${pairing.tableNumber}</span>
                    <span>${pairing.result.confirmed ? '✓ Confirmed' : 'Pending'}</span>
                </div>
                <div style="margin-bottom: 1rem;">
                    <strong>${this.escapeHtml(pairing.player1.name)}</strong> vs <strong>${this.escapeHtml(pairing.player2.name)}</strong>
                </div>
                <div class="result-inputs">
                    <div class="form-group">
                        <label>${this.escapeHtml(pairing.player1.name)} Games Won</label>
                        <input type="number" min="0" value="${pairing.result.player1Games}"
                               id="p1-games-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                    </div>
                    <div class="form-group">
                        <label>${this.escapeHtml(pairing.player2.name)} Games Won</label>
                        <input type="number" min="0" value="${pairing.result.player2Games}"
                               id="p2-games-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                    </div>
                    <div class="form-group">
                        <label>Draw</label>
                        <button class="btn ${isDraw ? 'btn-primary' : 'btn-secondary'}"
                                onclick="app.setDrawResult('${pairing.id}')"
                                style="width: 100%;">
                            ${isDraw ? '✓ Draw (1-1-1)' : 'Set as Draw (1-1-1)'}
                        </button>
                    </div>
                </div>
                ${isDraw ? `<button class="btn btn-secondary" onclick="app.clearDrawResult('${pairing.id}')" style="margin-bottom: 0.5rem;">Clear Draw</button>` : ''}
                <button class="btn btn-primary" onclick="app.submitResult('${pairing.id}', '${phase.format}')">
                    ${pairing.result.confirmed ? 'Update Result' : 'Submit Result'}
                </button>
            `;
            resultsList.appendChild(card);
        });

        // Enable end round button if all results are confirmed
        endRoundBtn.disabled = !round.allResultsConfirmed();
    }

    // Render Standings
    renderStandings(phase) {
        const container = document.getElementById('standings-table-container');
        const editPastResultsBtn = document.getElementById('edit-past-results-btn');
        const exportCsvBtn = document.getElementById('export-standings-csv-btn');

        if (phase.standings.length === 0) {
            container.innerHTML = '<p style="color: #6c757d; text-align: center;">No standings available yet.</p>';
            if (editPastResultsBtn) editPastResultsBtn.style.display = 'none';
            if (exportCsvBtn) exportCsvBtn.style.display = 'none';
            return;
        }

        // Show action buttons
        if (editPastResultsBtn) editPastResultsBtn.style.display = 'inline-block';
        if (exportCsvBtn) exportCsvBtn.style.display = 'inline-block';

        const table = document.createElement('table');
        table.className = 'standings-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Points</th>
                    <th>Match Record</th>
                    <th>Game Record</th>
                    <th>OMW%</th>
                    <th>GW%</th>
                    <th>OGW%</th>
                </tr>
            </thead>
            <tbody>
                ${phase.standings.map((standing, index) => `
                    <tr>
                        <td class="rank-cell">${index + 1}</td>
                        <td>${this.escapeHtml(standing.player.name)}</td>
                        <td><strong>${standing.matchPoints}</strong></td>
                        <td>${standing.matchWins}-${standing.matchLosses}-${standing.matchDraws}</td>
                        <td>${standing.gameWins}-${standing.gameLosses}</td>
                        <td>${(standing.opponentMatchWinPercentage * 100).toFixed(1)}%</td>
                        <td>${(standing.gameWinPercentage * 100).toFixed(1)}%</td>
                        <td>${(standing.opponentGameWinPercentage * 100).toFixed(1)}%</td>
                    </tr>
                `).join('')}
            </tbody>
        `;

        container.innerHTML = '';
        container.appendChild(table);
    }

    // Render Past Results for Editing
    renderPastResults(phase) {
        const container = document.getElementById('past-results-list');
        container.innerHTML = '';

        // Get all completed rounds
        const completedRounds = phase.rounds.filter(r => r.status === 'completed');

        if (completedRounds.length === 0) {
            container.innerHTML = '<p style="color: #6c757d; text-align: center;">No completed rounds to edit.</p>';
            return;
        }

        completedRounds.forEach(round => {
            const roundSection = document.createElement('div');
            roundSection.style.marginBottom = '2rem';

            const roundHeader = document.createElement('h4');
            roundHeader.textContent = `Round ${round.roundNumber}`;
            roundHeader.style.marginBottom = '1rem';
            roundSection.appendChild(roundHeader);

            round.pairings.forEach(pairing => {
                if (pairing.isBye()) return; // Skip byes

                const card = document.createElement('div');
                card.className = 'result-card completed';
                card.style.marginBottom = '1rem';

                // Check if result is a draw
                const isDraw = pairing.result.player1Games === 1 && pairing.result.player2Games === 1 && pairing.result.draws === 1;

                card.innerHTML = `
                    <div class="result-header">
                        <span class="table-number">Table ${pairing.tableNumber}</span>
                    </div>
                    <div style="margin-bottom: 1rem;">
                        <strong>${this.escapeHtml(pairing.player1.name)}</strong> vs <strong>${this.escapeHtml(pairing.player2.name)}</strong>
                    </div>
                    <div class="result-inputs">
                        <div class="form-group">
                            <label>${this.escapeHtml(pairing.player1.name)} Games Won</label>
                            <input type="number" min="0" value="${pairing.result.player1Games}"
                                   id="past-p1-games-${round.roundNumber}-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                        </div>
                        <div class="form-group">
                            <label>${this.escapeHtml(pairing.player2.name)} Games Won</label>
                            <input type="number" min="0" value="${pairing.result.player2Games}"
                                   id="past-p2-games-${round.roundNumber}-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                        </div>
                        <div class="form-group">
                            <label>Draw</label>
                            <button class="btn ${isDraw ? 'btn-primary' : 'btn-secondary'}"
                                    onclick="app.setPastDrawResult(${round.roundNumber}, '${pairing.id}')"
                                    style="width: 100%;">
                                ${isDraw ? '✓ Draw (1-1-1)' : 'Set as Draw (1-1-1)'}
                            </button>
                        </div>
                    </div>
                    ${isDraw ? `<button class="btn btn-secondary" onclick="app.clearPastDrawResult(${round.roundNumber}, '${pairing.id}')" style="margin-bottom: 0.5rem;">Clear Draw</button>` : ''}
                    <button class="btn btn-primary" onclick="app.updatePastResult(${round.roundNumber}, '${pairing.id}', '${phase.format}')">
                        Update Result
                    </button>
                `;
                roundSection.appendChild(card);
            });

            container.appendChild(roundSection);
        });
    }

    // Timer Display
    updateTimerDisplay(seconds, isWarning = false) {
        const display = document.getElementById('timer-display');
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        display.textContent = `${minutes}:${secs.toString().padStart(2, '0')}`;

        if (isWarning) {
            display.classList.add('warning');
        } else {
            display.classList.remove('warning');
        }
    }

    updateTimerButton(isRunning) {
        const btn = document.getElementById('pause-timer-btn');
        btn.textContent = isRunning ? 'Pause' : 'Resume';
    }

    // Modal Management
    showModal(modalId) {
        const overlay = document.getElementById('modal-overlay');
        const modal = document.getElementById(modalId);

        overlay.style.display = 'flex';
        modal.style.display = 'block';

        // Ensure modal is not minimized when shown
        overlay.classList.remove('minimized');
        modal.classList.remove('minimized');

        // Setup minimize button if not already done
        this.setupModalMinimize(modal);
    }

    hideModal(modalId) {
        const overlay = document.getElementById('modal-overlay');
        const modal = document.getElementById(modalId);

        overlay.style.display = 'none';
        modal.style.display = 'none';

        // Clear minimized state
        overlay.classList.remove('minimized');
        modal.classList.remove('minimized');
    }

    hideAllModals() {
        const overlay = document.getElementById('modal-overlay');
        overlay.style.display = 'none';
        overlay.classList.remove('minimized');

        document.querySelectorAll('.modal').forEach(modal => {
            modal.style.display = 'none';
            modal.classList.remove('minimized');
        });
    }

    setupModalMinimize(modal) {
        // Check if already setup
        if (modal.hasAttribute('data-minimize-setup')) return;
        modal.setAttribute('data-minimize-setup', 'true');

        // Find the h3 (title)
        const title = modal.querySelector('h3');
        if (!title) return;

        // Create header wrapper
        const header = document.createElement('div');
        header.className = 'modal-header';

        // Create minimize button
        const minimizeBtn = document.createElement('button');
        minimizeBtn.className = 'modal-minimize-btn';
        minimizeBtn.innerHTML = '−';
        minimizeBtn.title = 'Minimize';
        minimizeBtn.setAttribute('type', 'button');

        // Move title into header
        title.parentNode.insertBefore(header, title);
        header.appendChild(title);
        header.appendChild(minimizeBtn);

        // Wrap remaining content
        const contentWrapper = document.createElement('div');
        contentWrapper.className = 'modal-content';
        while (header.nextSibling) {
            contentWrapper.appendChild(header.nextSibling);
        }
        modal.appendChild(contentWrapper);

        // Add event listeners
        minimizeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleModalMinimize(modal);
        });

        header.addEventListener('click', () => {
            if (modal.classList.contains('minimized')) {
                this.toggleModalMinimize(modal);
            }
        });
    }

    toggleModalMinimize(modal) {
        const overlay = document.getElementById('modal-overlay');
        const minimizeBtn = modal.querySelector('.modal-minimize-btn');

        modal.classList.toggle('minimized');
        overlay.classList.toggle('minimized');

        if (modal.classList.contains('minimized')) {
            minimizeBtn.innerHTML = '□';
            minimizeBtn.title = 'Maximize';
        } else {
            minimizeBtn.innerHTML = '−';
            minimizeBtn.title = 'Minimize';
        }
    }

    // Drag and Drop Handlers
    attachDragAndDropHandlers() {
        const playerSlots = document.querySelectorAll('.player-slot[draggable="true"]');

        playerSlots.forEach(slot => {
            slot.addEventListener('dragstart', (e) => this.handleDragStart(e));
            slot.addEventListener('dragover', (e) => this.handleDragOver(e));
            slot.addEventListener('drop', (e) => this.handleDrop(e));
            slot.addEventListener('dragend', (e) => this.handleDragEnd(e));
        });
    }

    handleDragStart(e) {
        this.draggedElement = e.target;
        this.draggedPairingId = this.draggedElement.getAttribute('data-pairing-id');
        this.draggedSlot = this.draggedElement.getAttribute('data-slot');
        this.draggedElement.classList.add('dragging');
        this.draggedElement.style.cursor = 'grabbing';
        e.dataTransfer.effectAllowed = 'move';
    }

    handleDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }

        // Only allow dropping on player slots
        const dropTarget = e.target.closest('.player-slot[draggable="true"]');
        if (dropTarget) {
            e.dataTransfer.dropEffect = 'move';
            dropTarget.style.backgroundColor = 'rgba(203, 108, 230, 0.2)'; // Highlight drop target
        }

        return false;
    }

    handleDrop(e) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }

        // Clear all highlights
        document.querySelectorAll('.player-slot[draggable="true"]').forEach(slot => {
            slot.style.backgroundColor = '';
        });

        const dropTarget = e.target.closest('.player-slot[draggable="true"]');
        if (dropTarget && dropTarget !== this.draggedElement) {
            const dropPairingId = dropTarget.getAttribute('data-pairing-id');
            const dropSlot = dropTarget.getAttribute('data-slot');

            // Call the new swapPlayers function
            app.swapPlayers(this.draggedPairingId, this.draggedSlot, dropPairingId, dropSlot);
        }

        return false;
    }

    handleDragEnd(e) {
        if (this.draggedElement) {
            this.draggedElement.classList.remove('dragging');
            this.draggedElement.style.cursor = 'grab';
        }

        // Clear all highlights
        document.querySelectorAll('.player-slot[draggable="true"]').forEach(slot => {
            slot.style.backgroundColor = '';
        });

        this.draggedElement = null;
        this.draggedPairingId = null;
        this.draggedSlot = null;
    }

    // Render Round Navigation Tabs
    renderRoundTabs(phase, tournament) {
        const roundsNav = document.getElementById('rounds-nav');
        roundsNav.innerHTML = '';

        if (!tournament) return;

        // Show rounds from ALL phases - include pending, active, and completed rounds
        tournament.phases.forEach((ph, phaseIndex) => {
            const visibleRounds = ph.rounds.filter(r => r.status === 'pending' || r.status === 'preview' || r.status === 'active' || r.status === 'completed');

            visibleRounds.forEach(round => {
                const button = document.createElement('button');
                button.className = 'round-nav-button';
                button.textContent = `P${phaseIndex + 1}R${round.roundNumber}`;
                button.setAttribute('data-phase', phaseIndex);
                button.setAttribute('data-round', round.roundNumber);
                button.onclick = () => app.showRoundDetail(phaseIndex, round.roundNumber);

                // Highlight current active round
                if (round.status === 'active' && phaseIndex === tournament.currentPhaseIndex) {
                    button.style.fontWeight = '700';
                    button.style.boxShadow = '0 0 0 2px var(--accent-purple)';
                }

                // Style pending rounds differently
                if (round.status === 'pending') {
                    button.style.border = '2px dashed var(--accent-purple)';
                }

                roundsNav.appendChild(button);
            });
        });
    }

    // Render Round Detail View
    renderRoundDetail(round, phase, tournament, phaseIndex) {
        const template = document.getElementById('round-detail-template');
        const phaseNum = phaseIndex + 1;
        let roundTab = document.getElementById(`round-p${phaseNum}r${round.roundNumber}-tab`);

        // Create tab if it doesn't exist
        if (!roundTab) {
            roundTab = template.cloneNode(true);
            roundTab.id = `round-p${phaseNum}r${round.roundNumber}-tab`;
            roundTab.removeAttribute('style'); // Remove the display:none inline style
            document.querySelector('main').appendChild(roundTab);

            // Setup sub-tab navigation (only once when creating)
            this.setupRoundSubTabs(roundTab, round.roundNumber);
        }

        // Update round number displays to show "Phase X: Round Y"
        roundTab.querySelectorAll('.round-number-display').forEach(el => {
            el.textContent = `${phaseNum}: Round ${round.roundNumber}`;
        });

        // Show/hide Results sub-tab based on round status
        const resultsSubTab = roundTab.querySelector('.round-sub-tab[data-subtab="results"]');
        if (resultsSubTab) {
            if (round.status === 'active') {
                resultsSubTab.style.display = 'block';
            } else {
                resultsSubTab.style.display = 'none';
            }
        }

        // Render pairings
        this.renderRoundDetailPairings(roundTab, round, phase);

        // Render results (if active)
        if (round.status === 'active') {
            this.renderRoundDetailResults(roundTab, round, phase);
        }

        // Render standings at that point
        this.renderRoundDetailStandings(roundTab, phase, round.roundNumber);

        // Render TV display
        this.renderTVDisplay(roundTab, round, tournament, phaseIndex);

        return roundTab;
    }

    // Setup Round Sub-Tab Navigation
    setupRoundSubTabs(roundTab, roundNumber) {
        const subTabs = roundTab.querySelectorAll('.round-sub-tab');
        const subTabContents = roundTab.querySelectorAll('.round-subtab-content');

        subTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const subtabName = tab.getAttribute('data-subtab');

                // Deactivate all sub-tabs
                subTabs.forEach(t => t.classList.remove('active'));
                subTabContents.forEach(c => c.classList.remove('active'));

                // Activate clicked sub-tab
                tab.classList.add('active');
                const targetContent = roundTab.querySelector(`.round-${subtabName}-view`);
                if (targetContent) {
                    targetContent.classList.add('active');
                }
            });
        });
    }

    // Render Round Detail Pairings
    renderRoundDetailPairings(roundTab, round, phase) {
        // Get the three different sections
        const generateSection = roundTab.querySelector('.round-pairing-generate-section');
        const previewSection = roundTab.querySelector('.round-pairing-preview-section');
        const confirmedContainer = roundTab.querySelector('.round-pairings-list');

        // Hide all sections initially
        if (generateSection) generateSection.style.display = 'none';
        if (previewSection) previewSection.style.display = 'none';
        if (confirmedContainer) confirmedContainer.style.display = 'none';

        // Determine which section to show based on round status
        if (round.status === 'pending' && round.pairings.length === 0) {
            // GENERATE MODE: Show player list and generate button
            if (generateSection) {
                generateSection.style.display = 'block';
                this.renderRoundPlayersPreview(roundTab, phase);

                // Setup generate button handler
                const generateBtn = roundTab.querySelector('.generate-round-pairings-btn');
                if (generateBtn) {
                    // Store round number as data attribute for reliable access
                    generateBtn.setAttribute('data-round-number', round.roundNumber);
                    generateBtn.onclick = () => {
                        const roundNum = parseInt(generateBtn.getAttribute('data-round-number'));

                        if (app.currentPhase) {
                            const currentRound = app.currentPhase.rounds.find(r => r.roundNumber === roundNum);
                            if (currentRound) {
                                app.generateRoundPairings(currentRound);
                            } else {
                                ui.showNotification('Error: Could not find round');
                            }
                        } else {
                            ui.showNotification('Error: No current phase');
                        }
                    };
                }
            }
        } else if (round.status === 'preview') {
            // PREVIEW MODE: Show drag-drop preview with regenerate/confirm
            if (previewSection) {
                previewSection.style.display = 'block';
                this.renderRoundPairingsPreview(roundTab, round, phase);
            }
        } else {
            // CONFIRMED MODE: Show final pairings (active or completed)
            if (confirmedContainer) {
                confirmedContainer.style.display = 'block';
                this.renderRoundPairingsConfirmed(roundTab, round);
            }
        }
    }

    // Render player list for round generation
    renderRoundPlayersPreview(roundTab, phase) {
        const playersList = roundTab.querySelector('.round-players-list');
        if (!playersList) return;

        const activePlayers = phase.getActivePlayers();
        playersList.innerHTML = '';

        activePlayers.forEach(player => {
            const playerCard = document.createElement('div');
            playerCard.className = 'player-card';
            playerCard.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}</span>
                    ${player.lockedTable !== null ? `<span class="badge badge-locked">Table ${player.lockedTable}</span>` : ''}
                </div>
            `;
            playersList.appendChild(playerCard);
        });
    }

    // Render pairings preview (with drag-drop)
    renderRoundPairingsPreview(roundTab, round, phase) {
        const warningsContainer = roundTab.querySelector('.round-pairing-warnings');
        const pairingsContainer = roundTab.querySelector('.round-pairings-preview-list');

        // Show warnings
        if (warningsContainer) {
            const engine = new PairingEngine(phase);
            const warnings = engine.getWarnings();
            const validationWarnings = engine.validatePairings(round.pairings);
            const allWarnings = [...warnings, ...validationWarnings];

            warningsContainer.innerHTML = '';
            allWarnings.forEach(warning => {
                const div = document.createElement('div');
                div.className = 'warning';
                div.textContent = warning;
                warningsContainer.appendChild(div);
            });
        }

        // Show pairings with drag-drop
        if (pairingsContainer) {
            pairingsContainer.innerHTML = '';
            round.pairings.forEach(pairing => {
                const card = this.createPairingCard(pairing, true);
                pairingsContainer.appendChild(card);
            });
            this.attachDragAndDropHandlers();
        }

        // Setup button handlers
        const regenerateBtn = roundTab.querySelector('.regenerate-round-pairings-btn');
        if (regenerateBtn) {
            regenerateBtn.setAttribute('data-round-number', round.roundNumber);
            regenerateBtn.onclick = () => {
                const roundNum = parseInt(regenerateBtn.getAttribute('data-round-number'));
                const currentRound = phase.rounds.find(r => r.roundNumber === roundNum);
                if (currentRound) {
                    app.regenerateRoundPairings(currentRound);
                }
            };
        }

        const confirmBtn = roundTab.querySelector('.confirm-round-pairings-btn');
        if (confirmBtn) {
            confirmBtn.setAttribute('data-round-number', round.roundNumber);
            confirmBtn.onclick = () => {
                const roundNum = parseInt(confirmBtn.getAttribute('data-round-number'));
                const currentRound = phase.rounds.find(r => r.roundNumber === roundNum);
                if (currentRound) {
                    app.confirmRoundPairings(currentRound);
                }
            };
        }
    }

    // Render confirmed pairings (active or completed rounds)
    renderRoundPairingsConfirmed(roundTab, round) {
        const container = roundTab.querySelector('.round-pairings-list');
        if (!container) return;

        container.innerHTML = '';

        // Make pairings draggable if round is active
        const isDraggable = round.status === 'active';

        round.pairings.forEach(pairing => {
            const card = document.createElement('div');
            card.className = 'pairing-card';

            const player1Name = pairing.player1 ? this.escapeHtml(pairing.player1.name) : 'BYE';
            const player2Name = pairing.player2 ? this.escapeHtml(pairing.player2.name) : 'BYE';

            // Determine result display
            let resultDisplay = '';
            if (pairing.result.confirmed) {
                const p1Games = pairing.result.player1Games;
                const p2Games = pairing.result.player2Games;
                const draws = pairing.result.draws;

                if (draws > 0) {
                    resultDisplay = `<div style="text-align: center; margin-top: 1rem; color: var(--text-light); font-weight: 600;">Draw (${p1Games}-${p2Games}-${draws})</div>`;
                } else {
                    const winner = p1Games > p2Games ? player1Name : player2Name;
                    resultDisplay = `<div style="text-align: center; margin-top: 1rem; color: var(--success-green); font-weight: 600;">Winner: ${winner} (${p1Games}-${p2Games})</div>`;
                }
            }

            // Make player slots draggable if round is active
            const draggableAttr = isDraggable ? 'draggable="true"' : '';
            const cursorStyle = isDraggable ? 'cursor: grab;' : '';

            card.innerHTML = `
                <div class="pairing-header">
                    <span class="table-number">Table ${pairing.tableNumber}</span>
                    ${isDraggable ? '<span style="color: var(--text-light); font-size: 0.85rem;">(Drag to swap)</span>' : ''}
                </div>
                <div class="pairing-matchup">
                    <div class="player-slot ${!pairing.player1 ? 'bye-indicator' : ''}"
                         ${draggableAttr}
                         data-pairing-id="${pairing.id}"
                         data-slot="player1"
                         style="${cursorStyle}">${player1Name}</div>
                    <span class="vs-text">vs</span>
                    <div class="player-slot ${!pairing.player2 ? 'bye-indicator' : ''}"
                         ${draggableAttr}
                         data-pairing-id="${pairing.id}"
                         data-slot="player2"
                         style="${cursorStyle}">${player2Name}</div>
                </div>
                ${resultDisplay}
            `;
            container.appendChild(card);
        });

        // Attach drag handlers if draggable
        if (isDraggable) {
            this.attachDragAndDropHandlers();
        }
    }

    // Render Round Detail Results (for active rounds)
    renderRoundDetailResults(roundTab, round, phase) {
        const container = roundTab.querySelector('.round-results-container');
        if (!container) return;

        container.innerHTML = '';

        // Render results entry for each pairing
        round.pairings.forEach(pairing => {
            if (pairing.isBye()) return; // Skip byes

            const card = document.createElement('div');
            card.className = `result-card ${pairing.result.confirmed ? 'completed' : ''}`;

            const isDraw = pairing.result.player1Games === 1 && pairing.result.player2Games === 1 && pairing.result.draws === 1;

            card.innerHTML = `
                <div class="result-header">
                    <span class="table-number">Table ${pairing.tableNumber}</span>
                    <span>${pairing.result.confirmed ? '✓ Confirmed' : 'Pending'}</span>
                </div>
                <div style="margin-bottom: 1rem;">
                    <strong>${this.escapeHtml(pairing.player1.name)}</strong> vs <strong>${this.escapeHtml(pairing.player2.name)}</strong>
                </div>
                <div class="result-inputs">
                    <div class="form-group">
                        <label>${this.escapeHtml(pairing.player1.name)} Games Won</label>
                        <input type="number" min="0" value="${pairing.result.player1Games}"
                               id="p1-games-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                    </div>
                    <div class="form-group">
                        <label>${this.escapeHtml(pairing.player2.name)} Games Won</label>
                        <input type="number" min="0" value="${pairing.result.player2Games}"
                               id="p2-games-${pairing.id}" ${isDraw ? 'disabled' : ''} />
                    </div>
                    <div class="form-group">
                        <label>Draw</label>
                        <button class="btn ${isDraw ? 'btn-primary' : 'btn-secondary'}"
                                onclick="app.setDrawResult('${pairing.id}')"
                                style="width: 100%;">
                            ${isDraw ? '✓ Draw (1-1-1)' : 'Set as Draw (1-1-1)'}
                        </button>
                    </div>
                </div>
                ${isDraw ? `<button class="btn btn-secondary" onclick="app.clearDrawResult('${pairing.id}')" style="margin-bottom: 0.5rem;">Clear Draw</button>` : ''}
                <button class="btn btn-primary" onclick="app.submitResult('${pairing.id}', '${phase.format}')">
                    ${pairing.result.confirmed ? 'Update Result' : 'Submit Result'}
                </button>
            `;
            container.appendChild(card);
        });

        // Add End Round button at the bottom
        const endRoundSection = document.createElement('div');
        endRoundSection.className = 'actions';
        endRoundSection.style.marginTop = '2rem';

        const endRoundBtn = document.createElement('button');
        endRoundBtn.id = 'end-round-detail-btn';
        endRoundBtn.className = 'btn btn-primary';
        endRoundBtn.disabled = !round.allResultsConfirmed();
        endRoundBtn.textContent = 'End Round';
        endRoundBtn.onclick = () => {
            app.endRound();
        };

        endRoundSection.appendChild(endRoundBtn);
        container.appendChild(endRoundSection);
    }

    // Render Round Detail Standings (as they were at that point)
    renderRoundDetailStandings(roundTab, phase, upToRound) {
        const container = roundTab.querySelector('.round-standings-container');

        // Calculate standings up to this round
        const tempPhase = this.clonePhaseUpToRound(phase, upToRound);
        tempPhase.updateStandings();

        if (tempPhase.standings.length === 0) {
            container.innerHTML = '<p style="color: #6c757d; text-align: center;">No standings available.</p>';
            return;
        }

        const table = document.createElement('table');
        table.className = 'standings-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Points</th>
                    <th>Record</th>
                    <th>OMW%</th>
                </tr>
            </thead>
            <tbody>
                ${tempPhase.standings.map((standing, index) => `
                    <tr>
                        <td class="rank-cell">${index + 1}</td>
                        <td>${this.escapeHtml(standing.player.name)}</td>
                        <td><strong>${standing.matchPoints}</strong></td>
                        <td>${standing.matchWins}-${standing.matchLosses}-${standing.matchDraws}</td>
                        <td>${(standing.opponentMatchWinPercentage * 100).toFixed(1)}%</td>
                    </tr>
                `).join('')}
            </tbody>
        `;

        container.innerHTML = '';
        container.appendChild(table);
    }

    // Clone phase up to a specific round (for historical standings)
    clonePhaseUpToRound(phase, upToRound) {
        const tempPhase = new Phase(phase.name, phase.type, phase.format, phase.numberOfRounds);

        // Clone players
        phase.players.forEach(player => {
            const tempPlayer = new Player(player.name, player.lockedTable);
            tempPlayer.id = player.id;
            tempPlayer.stats = { ...player.stats };
            tempPhase.players.push(tempPlayer);
        });

        // Reset all player stats
        tempPhase.players.forEach(p => p.resetStats());

        // Create player map
        const playerMap = new Map();
        tempPhase.players.forEach(p => playerMap.set(p.id, p));

        // Replay rounds up to target round
        phase.rounds.filter(r => r.roundNumber <= upToRound && r.status === 'completed').forEach(round => {
            round.pairings.forEach(pairing => {
                if (pairing.result.confirmed) {
                    const p1 = playerMap.get(pairing.player1?.id);
                    const p2 = playerMap.get(pairing.player2?.id);

                    if (p1) {
                        const result = this.calculateMatchResult(
                            pairing.result.player1Games,
                            pairing.result.player2Games,
                            pairing.result.draws,
                            true
                        );
                        p1.updateStats(result);
                    }

                    if (p2) {
                        const result = this.calculateMatchResult(
                            pairing.result.player2Games,
                            pairing.result.player1Games,
                            pairing.result.draws,
                            false
                        );
                        p2.updateStats(result);
                    }
                }
            });
        });

        return tempPhase;
    }

    calculateMatchResult(playerGames, opponentGames, draws, isPlayer1) {
        let matchWins = 0;
        let matchLosses = 0;
        let matchDraws = 0;

        if (playerGames > opponentGames) {
            matchWins = 1;
        } else if (playerGames < opponentGames) {
            matchLosses = 1;
        } else {
            matchDraws = 1;
        }

        return {
            matchWins,
            matchLosses,
            matchDraws,
            gameWins: playerGames,
            gameLosses: opponentGames
        };
    }

    // Render TV Display
    renderTVDisplay(roundTab, round, tournament, phaseIndex) {
        const tvHeader = roundTab.querySelector('.tv-tournament-name');
        const tvRoundNumber = roundTab.querySelector('.tv-round-number');
        const tvGrid = roundTab.querySelector('.tv-pairings-grid');

        if (tvHeader) tvHeader.textContent = tournament.name;
        if (tvRoundNumber) {
            const phaseNum = (phaseIndex !== undefined) ? phaseIndex + 1 : '';
            tvRoundNumber.textContent = phaseNum ? `Phase ${phaseNum}: Round ${round.roundNumber}` : round.roundNumber;
        }

        if (!tvGrid) return;

        tvGrid.innerHTML = '';

        round.pairings.forEach(pairing => {
            const card = document.createElement('div');
            card.className = 'tv-pairing-card';

            const player1Name = pairing.player1 ? this.escapeHtml(pairing.player1.name) : 'BYE';
            const player2Name = pairing.player2 ? this.escapeHtml(pairing.player2.name) : 'BYE';

            card.innerHTML = `
                <div class="tv-table-number">Table ${pairing.tableNumber}</div>
                <div class="tv-matchup">
                    <div class="tv-player">${player1Name}</div>
                    <div class="tv-vs">VS</div>
                    <div class="tv-player">${player2Name}</div>
                </div>
            `;
            tvGrid.appendChild(card);
        });

        // Setup fullscreen button
        const fullscreenBtn = roundTab.querySelector('.open-fullscreen-btn');
        if (fullscreenBtn) {
            fullscreenBtn.onclick = () => {
                const tvDisplay = roundTab.querySelector('.tv-pairings-display');
                if (tvDisplay.requestFullscreen) {
                    tvDisplay.requestFullscreen();
                } else if (tvDisplay.webkitRequestFullscreen) {
                    tvDisplay.webkitRequestFullscreen();
                } else if (tvDisplay.msRequestFullscreen) {
                    tvDisplay.msRequestFullscreen();
                }
            };
        }
    }

    // Utility Functions
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-AU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    showNotification(message, type = 'info') {
        // Simple notification (can be enhanced with a toast library)
        alert(message);
    }
}

// Create singleton instance
const ui = new UIManager();
