// Tournament Controller - UI Rendering

class UIManager {
    constructor() {
        this.currentTab = 'setup';
        this.draggedElement = null;
        this.draggedPairingId = null;
        this.draggedSlot = null;
    }

    // Format points to remove unnecessary decimal places
    formatPoints(points) {
        if (typeof points !== 'number') {
            points = parseFloat(points) || 0;
        }
        // If it's a whole number, show without decimals
        // Otherwise show with up to 2 decimal places, removing trailing zeros
        return points % 1 === 0 ? points.toString() : points.toFixed(2).replace(/\.?0+$/, '');
    }

    // Get player badges (skill category + group name)
    getPlayerBadges(player, phase) {
        let badges = '';

        // Add skill category badge
        if (player.skillCategory) {
            const category = phase.getSkillCategory(player.skillCategory);
            if (category) {
                badges += ` <span class="badge" style="background: ${category.color}; color: white; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; margin-left: 0.3rem;">${this.escapeHtml(category.name)}</span>`;
            }
        }

        // Add group badge
        const playerGroup = phase.getPlayerGroup(player.id);
        if (playerGroup) {
            badges += ` <span class="badge" style="background: #3b82f6; color: white; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.75rem; margin-left: 0.3rem;">${this.escapeHtml(playerGroup.name)}</span>`;
        }

        return badges;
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
        const pageTitle = document.getElementById('page-title');

        if (tournament) {
            tournamentInfo.style.display = 'flex';

            // Hide tournament name display, only show phase info
            if (nameDisplay) {
                nameDisplay.style.display = 'none';
            }

            // Update page title
            const titleText = `${tournament.name} Tournament Controller`;
            if (pageTitle) {
                pageTitle.textContent = titleText;
            }
            document.title = titleText;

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
            // Reset to default title
            if (pageTitle) {
                pageTitle.textContent = 'Tournament Controller';
            }
            document.title = 'Tournament Controller';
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
                    <h4>${phase.name}</h4>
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
                            <option value="roundrobin" ${phase.type === 'roundrobin' ? 'selected' : ''}>Round Robin (1v1)</option>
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
                        <label for="phase-rounds-${index}">Rounds</label>
                        <input id="phase-rounds-${index}" aria-describedby="phase-rounds-help-${index}" type="number" min="1" value="${phase.numberOfRounds}" onchange="app.updatePhaseRounds(${index}, this.value)" ${!canEdit || phase.type !== 'swiss' ? 'disabled' : ''} />
                        <small id="phase-rounds-help-${index}" class="phase-field-help">${phase.type === 'swiss' ? 'Choose the number of rounds.' : 'Calculated automatically from players and format.'}</small>
                    </div>
                    <div class="form-group">
                        <label>Round Timer (minutes)</label>
                        <input type="number" min="1" max="300" value="${phase.roundTimerDuration || 50}" onchange="app.updatePhaseTimerDuration(${index}, this.value)" ${!canEdit ? 'disabled' : ''} />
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
        this.renderBulkAssignPlayers(phase);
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

            // Get player badges (skill category + group)
            const badges = this.getPlayerBadges(player, phase);

            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}${badges}</span>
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

            // Get player badges (skill category + group)
            const badges = this.getPlayerBadges(player, phase);

            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}${badges}</span>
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

    renderPlayerGroups(phase) {
        const list = document.getElementById('player-groups-list');
        const playerGroups = phase.playerGroups || [];

        if (playerGroups.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No player groups created yet.</p>';
            return;
        }

        list.innerHTML = '';
        playerGroups.forEach(group => {
            const card = document.createElement('div');
            card.className = 'player-card';
            card.style.background = 'rgba(139, 92, 246, 0.1)';
            card.style.borderLeft = '4px solid var(--accent-purple)';

            // Get player names
            const playerNames = group.playerIds
                .map(id => phase.getPlayer(id))
                .filter(p => p)
                .map(p => this.escapeHtml(p.name))
                .join(', ');

            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(group.name)}</span>
                    <span class="player-meta">${group.playerIds.length} players: ${playerNames}</span>
                </div>
                <div class="player-actions">
                    <button class="btn btn-secondary btn-small" onclick="app.showPlayerGroupModal('${group.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.deletePlayerGroup('${group.id}')">Delete</button>
                </div>
            `;
            list.appendChild(card);
        });
    }

    renderSkillCategories(phase) {
        const list = document.getElementById('skill-categories-list');
        const skillCategories = phase.skillCategories || [];

        if (skillCategories.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No skill categories created yet.</p>';
            return;
        }

        list.innerHTML = '';
        skillCategories.forEach(category => {
            const card = document.createElement('div');
            card.className = 'player-card';
            card.style.borderLeft = `4px solid ${category.color}`;

            // Count players in this category
            const playerCount = phase.players.filter(p => p.skillCategory === category.id).length;

            card.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(category.name)}</span>
                    <span class="badge" style="background: ${category.color};">${category.name}</span>
                    <span class="player-meta">${playerCount} player(s)</span>
                </div>
                <div class="player-actions">
                    <button class="btn btn-secondary btn-small" onclick="app.showSkillCategoryModal('${category.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.deleteSkillCategory('${category.id}')">Delete</button>
                </div>
            `;
            list.appendChild(card);
        });
    }

    renderBulkAssignPlayers(phase) {
        const list = document.getElementById('bulk-assign-players-list');
        const activePlayers = phase.getActivePlayers();

        if (activePlayers.length === 0) {
            list.innerHTML = '<p style="color: #6c757d; text-align: center;">No active players available.</p>';
            return;
        }

        list.innerHTML = '';
        activePlayers.forEach(player => {
            const label = document.createElement('label');
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.padding = '0.5rem';
            label.style.cursor = 'pointer';
            label.style.borderRadius = '6px';
            label.style.marginBottom = '0.25rem';

            // Get badges (skill category + group)
            const badges = this.getPlayerBadges(player, phase);

            label.innerHTML = `
                <input type="checkbox" value="${player.id}" style="margin-right: 0.5rem;" />
                <span>${this.escapeHtml(player.name)}${badges}</span>
            `;

            label.addEventListener('mouseenter', () => {
                label.style.background = 'rgba(139, 92, 246, 0.1)';
            });

            label.addEventListener('mouseleave', () => {
                label.style.background = '';
            });

            list.appendChild(label);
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
        this.displayPods(round).forEach(pairing => {
            const card = this.createPairingCard(pairing, true);
            pairingsList.appendChild(card);
        });

        this.attachDragAndDropHandlers();
    }

    displayPods(round) {
        return [...round.pairings].sort((a, b) => Number(b.isBye()) - Number(a.isBye()) || (a.podNumber ?? 0) - (b.podNumber ?? 0));
    }

    createByeCard(pod, draggable = false, tv = false) {
        const card = document.createElement('div');
        card.className = tv ? 'tv-pairing-card' : 'pairing-card' + (pod.locked ? ' locked' : '');
        const player = pod.players[0];
        card.innerHTML = `<div class="pairing-matchup" data-pod-id="${pod.id}">
            <span class="player-slot ${tv ? 'tv-player' : 'table-number'}" data-player-id="${player.id}" data-pod-id="${pod.id}"
                ${draggable && !pod.locked ? 'draggable="true"' : ''}>BYE — ${this.escapeHtml(player.name)}</span>
            ${draggable ? `<button class="btn btn-secondary btn-small" onclick="app.togglePairingLock('${pod.id}')">${pod.locked ? 'Unlock' : 'Lock'}</button>` : ''}
        </div>`;
        return card;
    }

    renderWaitingPlayers(container, phase, round) {
        if (!phase) return;
        const waiting = TournamentRules.waitingPlayers(phase, round);
        if (!waiting.length) return;
        const note = document.createElement('p');
        note.textContent = 'Waiting for the next bracket opponent: ' + waiting.map(player => player.name).join(', ') + '. No extra win is awarded.';
        container.appendChild(note);
    }

    resultInputs(pod, phase, prefix = '', editing = false) {
        const mode = pod.result.confirmed ? ResultService.mode(pod.result, phase) : phase.podConfig.scoringMode || 'placement';
        let html = pod.players.map(player => {
            const id = prefix, key = pod.id + '-' + player.id;
            const label = this.escapeHtml(player.name);
            if (mode === 'manual') return `<div class="form-group"><label for="${id}manual-points-${key}">${label} — points</label>
                <input id="${id}manual-points-${key}" type="number" step="any" value="${pod.result.manualPoints?.[player.id] ?? 0}"></div>`;
            if (mode === 'warhammer') {
                const outcome = pod.result.matchResults?.[player.id] || 'none';
                return `<div class="form-group"><label for="${id}wh-result-${key}">${label} — result</label>
                    <select id="${id}wh-result-${key}">${['none', 'win', 'draw', 'loss'].map(value =>
                        `<option value="${value}" ${outcome === value ? 'selected' : ''}>${value === 'none' ? 'Select result' : value}</option>`).join('')}</select>
                    <label for="${id}wh-bp-${key}">Battle points</label>
                    <input id="${id}wh-bp-${key}" type="number" min="0" max="100" step="1" value="${pod.result.battlePoints?.[player.id] ?? 0}"></div>`;
            }
            if (mode === 'games' && !editing && pod.result.confirmed && pod.players.every(p => pod.result.placements?.[p.id] === 'draw')) {
                const points = ResultService.stats(pod, player, phase).points;
                return `<div class="form-group"><label for="${id}awarded-points-${key}">${label} — points</label>
                    <input id="${id}awarded-points-${key}" type="number" step="any" value="${points}" readonly></div>`;
            }
            if (mode === 'games') return `<div class="form-group"><label for="${id}games-${key}">${label} — games won</label>
                <input id="${id}games-${key}" type="number" min="0" step="1" value="${pod.result.gameScores?.[player.id] ?? 0}"></div>`;
            const current = pod.result.placements?.[player.id] ?? 0;
            const options = [`<option value="0">Select placement</option>`];
            for (let n = 1; n <= pod.players.length; n++) options.push(`<option value="${n}" ${current === n ? 'selected' : ''}>${n}${this.getOrdinalSuffix(n)} place</option>`);
            if (phase.type !== 'elimination') options.push(`<option value="draw" ${current === 'draw' ? 'selected' : ''}>Draw</option>`);
            return `<div class="form-group"><label for="${id}placement-${key}">${label}</label>
                <select id="${id}placement-${key}">${options.join('')}</select></div>`;
        }).join('');
        return html;
    }

    resultCard(pod, phase, roundNumber = null, editing = false) {
        const card = document.createElement('div');
        card.className = 'result-card' + (pod.result.confirmed ? ' completed' : '');
        const past = roundNumber !== null, prefix = past ? 'past-' + roundNumber + '-' : '';
        const action = past ? `app.updatePastResult(${roundNumber}, '${pod.id}')` : `app.submitResult('${pod.id}')`;
        const summary = pod.result.confirmed ? pod.players.map(player => {
            const stats = ResultService.stats(pod, player, phase);
            return this.escapeHtml(player.name) + ': ' + this.formatPoints(stats.points) + ' pts' +
                (ResultService.mode(pod.result, phase) === 'warhammer' ? ' / ' + stats.battlePoints + ' battle pts' : '');
        }).join(' • ') : 'Pending';
        const drawn = pod.result.confirmed && pod.players.every(player => pod.result.placements?.[player.id] === 'draw');
        const showPoints = drawn && ResultService.mode(pod.result, phase) === 'games' && !editing;
        card.innerHTML = `<div class="result-header"><span class="table-number">Table ${pod.podNumber}</span><span>${drawn ? 'Draw' : pod.result.confirmed ? 'Confirmed' : 'Pending'}</span></div>
            <p>${summary}</p><div class="result-inputs">${this.resultInputs(pod, phase, prefix, editing)}</div>
            <button class="btn btn-primary" ${showPoints ? 'data-edit-draw="true"' : `onclick="${action}"`}>${showPoints ? 'Edit Result' : pod.result.confirmed ? 'Update Result' : 'Submit Result'}</button>`;
        if (showPoints) {
            const editButton = card.querySelector('[data-edit-draw]');
            if (editButton) editButton.onclick = () => card.replaceWith(this.resultCard(pod, phase, roundNumber, true));
        }
        if (phase.type !== 'elimination' && pod.players.length === 2 &&
            (pod.result.confirmed ? ResultService.mode(pod.result, phase) : phase.podConfig.scoringMode) === 'games') {
            const draw = document.createElement('button'); draw.className = 'btn btn-secondary';
            draw.textContent = 'Draw'; draw.disabled = showPoints; draw.onclick = () => app.submitGameDraw(pod.id, roundNumber); card.appendChild(draw);
        }
        if (!past && phase.type !== 'elimination' && pod.players.length === 2 &&
            (phase.podConfig.scoringMode || 'placement') === 'placement') {
            const draw = document.createElement('button'); draw.className = 'btn btn-secondary';
            draw.textContent = 'Submit draw'; draw.onclick = () => app.submitDraw(pod.id); card.appendChild(draw);
        }
        return card;
    }

    createPairingCard(pod, draggable = false, phase = null) {
        if (pod.isBye()) return this.createByeCard(pod, draggable);
        const card = document.createElement('div');
        card.className = `pairing-card ${pod.locked ? 'locked' : ''}`;
        card.setAttribute('data-pairing-id', pod.id);
        card.setAttribute('data-pod-number', pod.podNumber);

        // Get phase for group lookup (use app.currentPhase if not provided)
        const currentPhase = phase || (app && app.currentPhase);

        // Build player list for pod - players are individually draggable
        let playersHtml = '';
        if (pod.players.length === 0) {
            // Empty pod - show placeholder
            playersHtml = `
                <div style="padding: 1rem; text-align: center; color: var(--text-light); font-style: italic;">
                    Empty pod - drag players here
                </div>
            `;
        } else {
            pod.players.forEach((player) => {
                const playerDraggable = draggable && !pod.locked;

                // Get player badges (skill + group)
                const badges = currentPhase ? this.getPlayerBadges(player, currentPhase) : '';

                playersHtml += `
                    <div class="player-slot"
                         data-player-id="${player.id}"
                         data-pod-id="${pod.id}"
                         ${playerDraggable ? 'draggable="true"' : ''}
                         style="padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 6px; cursor: ${playerDraggable ? 'grab' : 'default'};">
                        ${this.escapeHtml(player.name)}${badges}
                    </div>
                `;
            });
        }

        // Show remove button for empty pods
        const removeButton = (draggable && pod.players.length === 0)
            ? `<button class="btn btn-small btn-danger" onclick="app.removeEmptyPod('${pod.id}')" style="margin-left: 0.5rem; font-size: 0.8rem;">Remove</button>`
            : '';

        card.innerHTML = `
            <div class="pairing-header">
                <span class="table-number">Table ${pod.podNumber}</span>
                <span style="display: flex; align-items: center; gap: 0.5rem;">
                    <span class="lock-icon" onclick="app.togglePairingLock('${pod.id}')" style="cursor: pointer;">
                        ${pod.locked ? '🔒' : '🔓'}
                    </span>
                    ${removeButton}
                </span>
            </div>
            <div class="pairing-matchup"
                 data-pod-id="${pod.id}"
                 style="display: flex; flex-direction: column; gap: 0.5rem; min-height: 50px; ${pod.players.length === 0 ? 'background: rgba(139, 92, 246, 0.05); border: 2px dashed var(--accent-purple);' : ''}">
                ${playersHtml}
            </div>
        `;

        return card;
    }

    // Render Active Pairings for Editing
    renderActivePairings(round) {
        const container = document.getElementById('active-pairings-list');
        if (!container) return;

        container.innerHTML = '';
        this.displayPods(round).forEach(pairing => {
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
        this.displayPods(round).forEach(pairing => {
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
                    <th>Pts</th>
                    <th>Match Record</th>
                    <th title="Opponent Match Win Percentage - Average win percentage of all opponents you've faced">OMW%</th>
                </tr>
            </thead>
            <tbody>
                ${phase.standings.map((standing, index) => `
                    <tr>
                        <td class="rank-cell">${index + 1}</td>
                        <td>${this.escapeHtml(standing.player.name)}</td>
                        <td><strong>${this.formatPoints(standing.points)}</strong></td>
                        <td>${standing.matchWins}-${standing.matchLosses}-${standing.matchDraws}</td>
                        <td>${(standing.opponentMatchWinPercentage * 100).toFixed(1)}%</td>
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
        const rounds = phase.rounds.filter(round => round.status === 'completed');
        if (!rounds.length) { container.textContent = 'No completed rounds to edit.'; return; }
        rounds.forEach(round => {
            const heading = document.createElement('h4');
            heading.textContent = 'Round ' + round.roundNumber;
            container.appendChild(heading);
            this.displayPods(round).filter(pod => !pod.isBye()).forEach(pod =>
                container.appendChild(this.resultCard(pod, phase, round.roundNumber)));
        });
    }

    updateTimerDisplay(seconds, isPaused = false, isCritical = false) {
        const display = document.getElementById('timer-display');

        // Handle negative time for overtime
        const absSeconds = Math.abs(seconds);
        const minutes = Math.floor(absSeconds / 60);
        const secs = absSeconds % 60;
        const isOvertime = seconds < 0;
        const timeString = `${isOvertime ? '-' : ''}${minutes}:${secs.toString().padStart(2, '0')}`;

        display.textContent = timeString;

        // Remove all state classes first
        display.classList.remove('paused', 'critical', 'warning');

        // Apply appropriate class
        if (isPaused) {
            display.classList.add('paused');
        } else if (isCritical) {
            display.classList.add('critical');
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

    // Drag and Drop Handlers (for individual players)
    attachDragAndDropHandlers() {
        const playerSlots = document.querySelectorAll('.player-slot[draggable="true"]');
        const podMatchups = document.querySelectorAll('.pairing-matchup');

        // Attach handlers to draggable players
        playerSlots.forEach(slot => {
            // Desktop drag events
            slot.addEventListener('dragstart', (e) => this.handlePlayerDragStart(e));
            slot.addEventListener('dragend', (e) => this.handlePlayerDragEnd(e));

            // Mobile touch events
            slot.addEventListener('touchstart', (e) => this.handlePlayerTouchStart(e), { passive: false });
            slot.addEventListener('touchmove', (e) => this.handlePlayerTouchMove(e), { passive: false });
            slot.addEventListener('touchend', (e) => this.handlePlayerTouchEnd(e), { passive: false });
        });

        // Attach drop handlers to pod matchup areas
        podMatchups.forEach(matchup => {
            matchup.addEventListener('dragover', (e) => this.handlePlayerDragOver(e));
            matchup.addEventListener('drop', (e) => this.handlePlayerDrop(e));
            matchup.addEventListener('dragleave', (e) => this.handlePlayerDragLeave(e));
        });
    }

    handlePlayerDragStart(e) {
        const slot = e.currentTarget;
        this.draggedPlayer = slot;
        this.draggedPlayerId = slot.getAttribute('data-player-id');
        this.draggedSourcePodId = slot.getAttribute('data-pod-id');

        slot.classList.add('dragging');
        slot.style.opacity = '0.4';
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', this.draggedPlayerId);
    }

    clearPlayerDropHighlight() {
        this.highlightedDropPlayer?.classList.remove('swap-target');
        this.highlightedDropPlayer = null;
    }

    highlightPlayerDrop(element, targetPodId) {
        this.clearPlayerDropHighlight();
        const player = element?.closest?.('[data-player-id]');
        if (player && targetPodId && targetPodId !== this.draggedSourcePodId && player.getAttribute('draggable') === 'true') {
            player.classList.add('swap-target');
            this.highlightedDropPlayer = player;
        }
    }

    handlePlayerDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        const targetPodId = e.currentTarget.getAttribute('data-pod-id');
        this.highlightPlayerDrop(e.target, targetPodId);
        e.dataTransfer.dropEffect = targetPodId !== this.draggedSourcePodId ? 'move' : 'none';
        return false;
    }

    handlePlayerDragLeave(e) {
        if (!e.currentTarget.contains(e.relatedTarget)) this.clearPlayerDropHighlight();
    }

    handlePlayerDrop(e) {
        e.preventDefault();
        e.stopPropagation();

        const dropTarget = e.currentTarget;
        const targetPodId = dropTarget.getAttribute('data-pod-id');

        // Clear all highlights
        this.clearPlayerDropHighlight();

        // Only move if dropping in a different pod
        if (targetPodId && targetPodId !== this.draggedSourcePodId) {
            const targetPlayerId = e.target?.closest?.('[data-player-id]')?.getAttribute('data-player-id');
            if (targetPlayerId) app.swapPodPlayers(this.draggedPlayerId, targetPlayerId);
            else app.movePlayerBetweenPods(this.draggedPlayerId, this.draggedSourcePodId, targetPodId);
        }

        return false;
    }

    handlePlayerDragEnd(e) {
        if (this.draggedPlayer) {
            this.draggedPlayer.classList.remove('dragging');
            this.draggedPlayer.style.opacity = '';
        }

        // Clear all highlights
        this.clearPlayerDropHighlight();

        this.draggedPlayer = null;
        this.draggedPlayerId = null;
        this.draggedSourcePodId = null;
    }

    // Touch event handlers for mobile drag-and-drop
    handlePlayerTouchStart(e) {
        e.preventDefault();

        const slot = e.currentTarget;
        this.draggedPlayer = slot;
        this.draggedPlayerId = slot.getAttribute('data-player-id');
        this.draggedSourcePodId = slot.getAttribute('data-pod-id');

        slot.classList.add('dragging');
        slot.style.opacity = '0.4';

        // Store initial touch position
        const touch = e.touches[0];
        this.touchStartX = touch.clientX;
        this.touchStartY = touch.clientY;

        // Create visual feedback - clone element that follows finger
        this.createTouchClone(slot, touch.clientX, touch.clientY);
    }

    handlePlayerTouchMove(e) {
        if (!this.draggedPlayer) return;
        e.preventDefault();

        const touch = e.touches[0];

        // Update clone position
        if (this.touchClone) {
            this.touchClone.style.left = (touch.clientX - 50) + 'px';
            this.touchClone.style.top = (touch.clientY - 20) + 'px';
        }

        // Find element under finger
        const elementUnderFinger = document.elementFromPoint(touch.clientX, touch.clientY);
        this.touchTargetPlayerId = elementUnderFinger?.closest?.('[data-player-id]')?.getAttribute('data-player-id') || null;

        // Clear previous highlights
        this.clearPlayerDropHighlight();

        // Find closest pairing-matchup parent
        let matchup = elementUnderFinger;
        while (matchup && !matchup.classList.contains('pairing-matchup')) {
            matchup = matchup.parentElement;
        }

        // Highlight drop target if valid
        if (matchup) {
            const targetPodId = matchup.getAttribute('data-pod-id');
            if (targetPodId && targetPodId !== this.draggedSourcePodId) {
                this.highlightPlayerDrop(elementUnderFinger, targetPodId);
                this.currentDropTarget = matchup;
            } else {
                this.currentDropTarget = null;
            }
        } else {
            this.currentDropTarget = null;
        }
    }

    handlePlayerTouchEnd(e) {
        e.preventDefault();

        // Remove touch clone
        if (this.touchClone) {
            this.touchClone.remove();
            this.touchClone = null;
        }

        // Handle drop if there's a valid target
        if (this.currentDropTarget) {
            const targetPodId = this.currentDropTarget.getAttribute('data-pod-id');
            if (targetPodId && targetPodId !== this.draggedSourcePodId) {
                if (this.touchTargetPlayerId) app.swapPodPlayers(this.draggedPlayerId, this.touchTargetPlayerId);
                else app.movePlayerBetweenPods(this.draggedPlayerId, this.draggedSourcePodId, targetPodId);
            }
        }

        // Reset dragged player appearance
        if (this.draggedPlayer) {
            this.draggedPlayer.classList.remove('dragging');
            this.draggedPlayer.style.opacity = '';
        }

        // Clear all highlights
        this.clearPlayerDropHighlight();

        // Reset state
        this.touchTargetPlayerId = null;
        this.draggedPlayer = null;
        this.draggedPlayerId = null;
        this.draggedSourcePodId = null;
        this.currentDropTarget = null;
    }

    // Create a visual clone that follows the finger during touch drag
    createTouchClone(element, x, y) {
        // Remove existing clone if any
        if (this.touchClone) {
            this.touchClone.remove();
        }

        // Create clone
        const clone = element.cloneNode(true);
        clone.style.position = 'fixed';
        clone.style.left = (x - 50) + 'px';
        clone.style.top = (y - 20) + 'px';
        clone.style.pointerEvents = 'none';
        clone.style.opacity = '0.8';
        clone.style.zIndex = '10000';
        clone.style.transform = 'scale(1.1)';
        clone.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.3)';

        document.body.appendChild(clone);
        this.touchClone = clone;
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

        // Show/hide Delete Round button (only for pending/preview rounds, NOT completed or active)
        const deleteRoundBtn = roundTab.querySelector('.delete-round-btn');
        if (deleteRoundBtn) {
            // Only show for pending or preview rounds (not completed or active)
            if (round.status === 'pending' || round.status === 'preview') {
                deleteRoundBtn.style.display = 'inline-block';
                // Set up click handler
                deleteRoundBtn.onclick = () => {
                    app.confirmDeleteRound(phaseIndex, round.roundNumber);
                };
            } else {
                deleteRoundBtn.style.display = 'none';
            }
        }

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
                this.renderRoundPairingsConfirmed(roundTab, round, phase);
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

            // Add skill category badge
            let skillBadge = '';
            if (player.skillCategory) {
                const category = phase.getSkillCategory(player.skillCategory);
                if (category) {
                    skillBadge = `<span class="badge" style="background: ${category.color};">${this.escapeHtml(category.name)}</span>`;
                }
            }

            playerCard.innerHTML = `
                <div class="player-info">
                    <span class="player-name">${this.escapeHtml(player.name)}</span>
                    ${skillBadge}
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
            const engine = new PodPairingEngine(phase);
            const warnings = round.warnings || [];
            const validationWarnings = engine.validatePods(round.pairings);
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
            this.displayPods(round).forEach(pairing => {
                const card = this.createPairingCard(pairing, true, phase);
                pairingsContainer.appendChild(card);
            });
            this.attachDragAndDropHandlers();
        }

        // Setup button handlers
        const addEmptyPodBtn = roundTab.querySelector('.add-empty-pod-btn');
        if (addEmptyPodBtn) {
            addEmptyPodBtn.setAttribute('data-round-number', round.roundNumber);
            addEmptyPodBtn.onclick = () => {
                const roundNum = parseInt(addEmptyPodBtn.getAttribute('data-round-number'));
                const currentRound = phase.rounds.find(r => r.roundNumber === roundNum);
                if (currentRound) {
                    app.addEmptyPod(currentRound);
                }
            };
        }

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
    renderRoundPairingsConfirmed(roundTab, round, phase = null) {
        const container = roundTab.querySelector('.round-pairings-list');
        if (!container) return;

        container.innerHTML = '';

        // Get phase for group lookup (use app.currentPhase if not provided)
        const currentPhase = phase || (app && app.currentPhase);

        // Reopen explicitly before changing published pairings.
        const isDraggable = false;
        if (round.status === 'active' && currentPhase === app.currentPhase && round === currentPhase.getCurrentRound()) {
            const repair = document.createElement('button');
            repair.className = 'btn btn-secondary';
            repair.textContent = 'Repair pairings';
            repair.onclick = () => app.repairCurrentRound();
            container.appendChild(repair);
        }

        this.displayPods(round).forEach(pod => {
            if (pod.isBye()) { container.appendChild(this.createByeCard(pod)); return; }
            const card = document.createElement('div');
            card.className = 'pairing-card';

            // Build player list based on whether results are confirmed
            let playersHtml = '';
            if (pod.result.confirmed && Object.keys(pod.result.placements).length > 0) {
                // Check if this is a draw result
                const isDraw = Object.values(pod.result.placements).some(p => p === 'draw');

                if (isDraw) {
                    // Show draw result for all players
                    pod.players.forEach(player => {
                        const badges = currentPhase ? this.getPlayerBadges(player, currentPhase) : '';
                        playersHtml += `
                            <div class="player-slot" style="padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 6px;">
                                ${this.escapeHtml(player.name)} - Draw${badges}
                            </div>
                        `;
                    });
                } else {
                    // Show players in placement order with medals
                    const playersByPlacement = {};
                    pod.players.forEach(player => {
                        const placement = pod.result.placements[player.id];
                        if (!playersByPlacement[placement]) {
                            playersByPlacement[placement] = [];
                        }
                        playersByPlacement[placement].push(player);
                    });

                    // Sort placements and build display
                    const sortedPlacements = Object.keys(playersByPlacement).map(Number).sort((a, b) => a - b);
                    sortedPlacements.forEach(placement => {
                        const playersAtPlacement = playersByPlacement[placement];
                    const medal = placement === 1 ? '🥇' : placement === 2 ? '🥈' : placement === 3 ? '🥉' : '';
                    const ordinal = this.getOrdinalSuffix(placement);
                    const tiedText = playersAtPlacement.length > 1 ? ' (Tied)' : '';
                    const isFirst = placement === 1;
                    const textColor = isFirst ? 'color: #004aad; font-weight: bold;' : '';

                    playersAtPlacement.forEach(player => {
                        const badges = currentPhase ? this.getPlayerBadges(player, currentPhase) : '';

                        playersHtml += `
                            <div class="player-slot" style="padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 6px; ${textColor}">
                                ${medal} ${this.escapeHtml(player.name)} - ${placement}${ordinal}${tiedText}${badges}
                            </div>
                        `;
                    });
                });
                }
            } else {
                // Show unsorted list if results not confirmed
                pod.players.forEach((player, index) => {
                    const draggableAttr = isDraggable ? 'draggable="true"' : '';
                    const cursorStyle = isDraggable ? 'cursor: grab;' : '';

                    // Get player badges (skill + group)
                    const badges = currentPhase ? this.getPlayerBadges(player, currentPhase) : '';

                    playersHtml += `
                        <div class="player-slot"
                             ${draggableAttr}
                             data-pairing-id="${pod.id}"
                             data-slot="player${index + 1}"
                             style="padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 6px; ${cursorStyle}">
                            ${this.escapeHtml(player.name)}${badges}
                        </div>
                    `;
                });
            }

            card.innerHTML = `
                <div class="pairing-header">
                    <span class="table-number">Table ${pod.podNumber}</span>
                    ${isDraggable ? '<span style="color: var(--text-light); font-size: 0.85rem;">(Drag to swap)</span>' : ''}
                </div>
                <div class="pairing-matchup" style="display: flex; flex-direction: column; gap: 0.5rem;">
                    ${playersHtml}
                </div>
            `;
            container.appendChild(card);
        });

        // Attach drag handlers if draggable
        if (isDraggable) {
            this.attachDragAndDropHandlers();
        }
    }

    // Render Round Detail Results (for active rounds) - Pod-based
    renderRoundDetailResults(roundTab, round, phase) {
        const container = roundTab.querySelector('.round-results-container');
        if (!container) return;
        container.innerHTML = '';
        if (round.status !== 'active') {
            container.textContent = round.status === 'completed' ? 'This round is complete. Use Edit Past Results to make corrections.' : 'Generate and confirm pairings to enter results.';
            return;
        }
        this.displayPods(round).forEach(pod => container.appendChild(pod.isBye() ? this.createByeCard(pod) : this.resultCard(pod, phase)));
        this.renderWaitingPlayers(container, phase, round);
        const endButton = document.createElement('button');
        endButton.className = 'btn btn-primary';
        endButton.textContent = 'End Round';
        endButton.disabled = !round.allResultsConfirmed();
        endButton.onclick = () => app.endRound();
        container.appendChild(endButton);
    }

    renderRoundDetailStandings(roundTab, phase, upToRound) {
        const container = roundTab.querySelector('.round-standings-container');
        const exportCsvBtn = roundTab.querySelector('.round-export-csv-btn');
        const editPastResultsBtn = roundTab.querySelector('.round-edit-past-results-btn');
        const addRoundBtn = roundTab.querySelector('.round-add-round-btn');

        // Calculate standings up to this round
        const tempPhase = this.clonePhaseUpToRound(phase, upToRound);
        tempPhase.updateStandings();

        if (tempPhase.standings.length === 0) {
            container.innerHTML = '<p style="color: #6c757d; text-align: center;">No standings available.</p>';
            if (exportCsvBtn) exportCsvBtn.style.display = 'none';
            if (editPastResultsBtn) editPastResultsBtn.style.display = 'none';
            if (addRoundBtn) addRoundBtn.style.display = 'none';
            return;
        }

        // Show CSV export button and set up click handler
        if (exportCsvBtn) {
            exportCsvBtn.style.display = 'inline-block';
            exportCsvBtn.onclick = () => {
                this.exportStandingsToCSV(tempPhase.standings, phase.name, upToRound);
            };
        }

        // Show Edit Past Results button and set up click handler
        if (editPastResultsBtn) {
            editPastResultsBtn.style.display = 'inline-block';
            editPastResultsBtn.onclick = () => {
                app.showEditPastResults();
            };
        }

        // Show Add Round button if this is the last round and phase is complete
        if (addRoundBtn) {
            const isLastRound = upToRound === phase.rounds.length;
            const isPhaseComplete = phase.isComplete() && phase.type === 'swiss';

            if (isLastRound && isPhaseComplete) {
                addRoundBtn.style.display = 'inline-block';
                addRoundBtn.onclick = () => {
                    app.addAnotherRound();
                };
            } else {
                addRoundBtn.style.display = 'none';
            }
        }

        const table = document.createElement('table');
        table.className = 'standings-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Pts</th>
                    <th>Match Record</th>
                    <th title="Opponent Match Win Percentage - Average win percentage of all opponents you've faced">OMW%</th>
                </tr>
            </thead>
            <tbody>
                ${tempPhase.standings.map((standing, index) => `
                    <tr>
                        <td class="rank-cell">${index + 1}</td>
                        <td>${this.escapeHtml(standing.player.name)}</td>
                        <td><strong>${this.formatPoints(standing.points)}</strong></td>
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
    /**
     * Creates a temporary clone of a phase with results replayed up to a specific round.
     * This is used for calculating historical standings without modifying the actual phase.
     *
     * Critical for OMW% calculations as it needs to recalculate opponent records from scratch.
     *
     * @param {Phase} phase - The phase to clone
     * @param {number} upToRound - The round number to replay up to (inclusive)
     * @returns {Phase} A new Phase instance with results replayed up to the specified round
     *
     * @example
     * // Get standings as they were after Round 3
     * const historicalPhase = ui.clonePhaseUpToRound(currentPhase, 3);
     * historicalPhase.updateStandings();
     * console.log(historicalPhase.standings);
     */
    clonePhaseUpToRound(phase, upToRound) {
        const data = storage.serializePhase(phase);
        data.rounds = data.rounds.filter(round => round.roundNumber <= upToRound && ['active', 'completed'].includes(round.status));
        data.currentRound = data.rounds.length;
        return storage.deserializePhase(data);
    }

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

        this.displayPods(round).forEach(pod => {
            if (pod.isBye()) { tvGrid.appendChild(this.createByeCard(pod, false, true)); return; }
            const card = document.createElement('div');
            card.className = 'tv-pairing-card';

            // Build player list for pod based on results
            let playersHtml = '';
            if (pod.result.confirmed && Object.keys(pod.result.placements).length > 0) {
                // Check if this is a draw result
                const isDraw = Object.values(pod.result.placements).some(p => p === 'draw');

                if (isDraw) {
                    // Show draw result for all players
                    pod.players.forEach(player => {
                        playersHtml += `<div class="tv-player">${this.escapeHtml(player.name)} - Draw</div>`;
                    });
                } else {
                    // Show players in placement order with medals
                    const playersByPlacement = {};
                    pod.players.forEach(player => {
                        const placement = pod.result.placements[player.id];
                        if (!playersByPlacement[placement]) {
                            playersByPlacement[placement] = [];
                        }
                        playersByPlacement[placement].push(player);
                    });

                    // Sort placements and build display
                    const sortedPlacements = Object.keys(playersByPlacement).map(Number).sort((a, b) => a - b);
                    sortedPlacements.forEach(placement => {
                        const playersAtPlacement = playersByPlacement[placement];
                    const medal = placement === 1 ? '🥇' : placement === 2 ? '🥈' : placement === 3 ? '🥉' : '';
                    const ordinal = this.getOrdinalSuffix(placement);
                    const tiedText = playersAtPlacement.length > 1 ? ' (Tied)' : '';
                    const isFirst = placement === 1;
                    const textStyle = isFirst ? 'color: #004aad; font-weight: bold;' : '';

                    playersAtPlacement.forEach(player => {
                        playersHtml += `<div class="tv-player" style="${textStyle}">${medal} ${this.escapeHtml(player.name)} - ${placement}${ordinal}${tiedText}</div>`;
                    });
                });
                }
            } else {
                // Show unsorted list if results not confirmed
                pod.players.forEach(player => {
                    playersHtml += `<div class="tv-player">${this.escapeHtml(player.name)}</div>`;
                });
            }

            card.innerHTML = `
                <div class="tv-table-number">Table ${pod.podNumber}</div>
                <div class="tv-matchup" style="display: flex; flex-direction: column; gap: 0.5rem;">
                    ${playersHtml}
                </div>
            `;
            tvGrid.appendChild(card);
        });

        this.renderWaitingPlayers(tvGrid, tournament.phases[phaseIndex], round);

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

    // Get ordinal suffix for numbers (1st, 2nd, 3rd, etc.)
    getOrdinalSuffix(num) {
        const j = num % 10;
        const k = num % 100;
        if (j === 1 && k !== 11) return 'st';
        if (j === 2 && k !== 12) return 'nd';
        if (j === 3 && k !== 13) return 'rd';
        return 'th';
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
        // Create non-blocking toast notification
        const container = document.getElementById('toast-container');
        if (!container) return;

        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;

        // Add to container
        container.appendChild(toast);

        // Trigger show animation after a brief delay (for CSS transition)
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            toast.classList.add('hide');

            // Remove from DOM after animation completes
            setTimeout(() => {
                if (toast.parentNode === container) {
                    container.removeChild(toast);
                }
            }, 300);
        }, 4000);
    }

    // Export standings to CSV
    exportStandingsToCSV(standings, phaseName, roundNumber = null) {
        if (!standings || standings.length === 0) {
            this.showNotification('No standings to export', 'warning');
            return;
        }

        // Create CSV header
        const headers = ['Rank', 'Player', 'Points', 'Match Wins', 'Match Losses', 'Match Draws',
                        'Game Wins', 'Game Losses', 'OMW%', 'GW%', 'OGW%'];
        let csv = headers.join(',') + '\n';

        // Add data rows
        standings.forEach((standing, index) => {
            const rank = index + 1;
            const playerName = standing.player.name.replace(/,/g, ';'); // Replace commas with semicolons
            const points = standing.points || 0;
            const matchWins = standing.matchWins || 0;
            const matchLosses = standing.matchLosses || 0;
            const matchDraws = standing.matchDraws || 0;
            const gameWins = standing.gameWins || 0;
            const gameLosses = standing.gameLosses || 0;
            const omwp = ((standing.opponentMatchWinPercentage || 0) * 100).toFixed(1);
            const gwp = ((standing.gameWinPercentage || 0) * 100).toFixed(1);
            const ogwp = ((standing.opponentGameWinPercentage || 0) * 100).toFixed(1);

            csv += `${rank},${playerName},${points},${matchWins},${matchLosses},${matchDraws},${gameWins},${gameLosses},${omwp},${gwp},${ogwp}\n`;
        });

        // Download as file
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;

        // Generate filename
        const timestamp = new Date().toISOString().split('T')[0];
        const roundSuffix = roundNumber ? `_Round${roundNumber}` : '';
        a.download = `standings_${phaseName.replace(/[^a-z0-9]/gi, '_')}${roundSuffix}_${timestamp}.csv`;

        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showNotification('Standings exported to CSV successfully');
    }
}

// Create singleton instance
const ui = new UIManager();
