// Players actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
    setupPlayerManagementHandlers() {
        // Add single player button
        const addPlayerBtn = document.getElementById('add-player-btn');
        if (addPlayerBtn) {
            console.log('Add player button found, attaching listener');
            addPlayerBtn.addEventListener('click', () => {
                console.log('Add player button clicked');
                this.addSinglePlayer();
            });
        } else {
            console.warn('Add player button not found!');
        }

        // Add player on Enter key
        const playerNameInput = document.getElementById('player-name');
        if (playerNameInput) {
            playerNameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    console.log('Enter key pressed in player name input');
                    this.addSinglePlayer();
                }
            });
        } else {
            console.warn('Player name input not found!');
        }

        // Batch add players button
        const batchAddBtn = document.getElementById('batch-add-players-btn');
        if (batchAddBtn) {
            console.log('Batch add players button found, attaching listener');
            batchAddBtn.addEventListener('click', () => {
                console.log('Batch add players button clicked');
                this.batchAddPlayers();
            });
        } else {
            console.warn('Batch add players button not found!');
        }

        // Make Round 1 button (creates round tab without pairings)
        const makeRoundOneBtn = document.getElementById('make-round-one-btn');
        if (makeRoundOneBtn) {
            makeRoundOneBtn.addEventListener('click', () => {
                this.makeRoundOne();
            });
        }

        // Player group handlers (inline creation)
        const addPlayerGroupBtn = document.getElementById('add-player-group-btn');
        if (addPlayerGroupBtn) {
            addPlayerGroupBtn.addEventListener('click', () => {
                this.addPlayerGroupInline();
            });
        }

        const newGroupNameInput = document.getElementById('new-player-group-name');
        if (newGroupNameInput) {
            newGroupNameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.addPlayerGroupInline();
                }
            });
        }

        // Skill category handlers (inline creation)
        const addSkillCategoryBtn = document.getElementById('add-skill-category-btn');
        if (addSkillCategoryBtn) {
            addSkillCategoryBtn.addEventListener('click', () => {
                this.addSkillCategoryInline();
            });
        }

        const newCategoryNameInput = document.getElementById('new-skill-category-name');
        if (newCategoryNameInput) {
            newCategoryNameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.addSkillCategoryInline();
                }
            });
        }

        // Bulk assign handlers
        const bulkAssignBtn = document.getElementById('bulk-assign-btn');
        if (bulkAssignBtn) {
            bulkAssignBtn.addEventListener('click', () => {
                this.bulkAssignCategory();
            });
        }

        const bulkClearBtn = document.getElementById('bulk-clear-btn');
        if (bulkClearBtn) {
            bulkClearBtn.addEventListener('click', () => {
                this.bulkClearCategories();
            });
        }

        const bulkAssignGroupBtn = document.getElementById('bulk-assign-group-btn');
        if (bulkAssignGroupBtn) {
            bulkAssignGroupBtn.addEventListener('click', () => {
                this.bulkAssignGroup();
            });
        }
    },

    addSinglePlayer() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss' && this.currentPhase.rounds.some(round => ['active', 'completed'].includes(round.status))) {
            ui.showNotification('Registration for this format closes when the first round starts.'); return;
        }


        const nameInput = document.getElementById('player-name');
        const skillCategorySelect = document.getElementById('player-skill-category');

        const playerName = nameInput.value.trim();
        const skillCategory = skillCategorySelect.value || null;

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

        // Check if tournament has started (late join)
        // Late join modal is only needed when a round is active or completed
        // In preview mode, just add the player and regenerate pairings
        const currentRound = this.currentPhase.getCurrentRound();
        const isLateJoin = currentRound && (currentRound.status === 'active' || currentRound.status === 'completed');

        if (isLateJoin) {
            this.showLateJoinModal(playerName, null, skillCategory);
        } else {
            // Add player normally (they'll be included in next pairing generation)
            const player = new Player(playerName, null, skillCategory);
            this.currentPhase.addPlayer(player);

            // Clear form
            nameInput.value = '';
            skillCategorySelect.value = '';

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
    },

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
    },

    batchAddPlayers() {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss' && this.currentPhase.rounds.some(round => ['active', 'completed'].includes(round.status))) {
            ui.showNotification('Registration for this format closes when the first round starts.'); return;
        }


        const textarea = document.getElementById('batch-players');
        if (!textarea) {
            console.error('Batch players textarea not found');
            return;
        }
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
    },

    showLateJoinModal(playerName, lockedTable, skillCategory = null) {
        document.getElementById('late-join-player-name').textContent = playerName;

        // Check for existing bye in current active round
        const currentRound = this.currentPhase.getCurrentRound();
        let byePairing = null;
        let byePlayer = null;

        if (currentRound && currentRound.status === 'active') {
            // Find a bye pairing
            byePairing = currentRound.pairings.find(p => p.isBye());
            if (byePairing) {
                byePlayer = byePairing.players[0]; // The player with the bye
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
        this.pendingLateJoinPlayer = { name: playerName, lockedTable, skillCategory, byePairingId: byePairing?.id };

        document.getElementById('confirm-late-join-btn').onclick = () => {
            const option = document.querySelector('input[name="late-join-option"]:checked').value;
            this.addLateJoinPlayer(option);
            ui.hideAllModals();
        };

        document.getElementById('cancel-late-join-btn').onclick = () => {
            this.pendingLateJoinPlayer = null;
            ui.hideAllModals();
        };
    },

    addLateJoinPlayer(option) {
        if (!this.pendingLateJoinPlayer) return;

        const { name, lockedTable, skillCategory, byePairingId } = this.pendingLateJoinPlayer;
        const player = new Player(name, lockedTable, skillCategory);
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
                    const opponentName = byePairing.players[0].name;

                    // Replace the bye with the new player
                    byePairing.players.push(player);
                    TournamentRules.assignNumbers(currentRound.pairings, currentRound.pairings.filter(pod => !pod.isBye() && pod.podNumber != null));

                    // Clear the auto-win result
                    byePairing.result = { confirmed: false, placements: {} };

                    // Update standings (bye player's auto-win needs to be removed)
                    this.currentPhase.updateStandings();
                    this.refreshStandings();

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
                const byePairing = new Pod(null, [player]);
                ResultService.bye(byePairing, this.currentPhase);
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
    },

    editPlayer(playerId) {
        if (!this.currentPhase) return;

        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        // Populate modal with current player data
        document.getElementById('edit-player-name').value = player.name;

        // Populate skill category dropdown
        const skillCategorySelect = document.getElementById('edit-player-skill-category');
        skillCategorySelect.innerHTML = '<option value="">No category</option>';
        this.currentPhase.skillCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = cat.name;
            if (player.skillCategory === cat.id) {
                option.selected = true;
            }
            skillCategorySelect.appendChild(option);
        });

        // Populate player group dropdown
        const groupSelect = document.getElementById('edit-player-group');
        groupSelect.innerHTML = '<option value="">No group</option>';
        this.currentPhase.playerGroups.forEach(group => {
            const option = document.createElement('option');
            option.value = group.id;
            option.textContent = group.name;
            // Check if player is in this group
            if (group.playerIds.includes(player.id)) {
                option.selected = true;
            }
            groupSelect.appendChild(option);
        });

        // Set up table lock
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

        // Add checkbox change listener to enable/disable table number input
        const newCheckbox = editLockCheckbox.cloneNode(true);
        editLockCheckbox.parentNode.replaceChild(newCheckbox, editLockCheckbox);

        newCheckbox.addEventListener('change', () => {
            editTableNumberInput.disabled = !newCheckbox.checked;
            if (!newCheckbox.checked) {
                editTableNumberInput.value = '';
            }
        });

        // Show modal
        ui.showModal('edit-player-modal');

        // Set up save handler (remove any existing listeners by replacing the button)
        const saveBtn = document.getElementById('save-player-edit-btn');
        const newSaveBtn = saveBtn.cloneNode(true);
        saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);

        newSaveBtn.addEventListener('click', () => {
            this.savePlayerEdit(playerId);
        });

        // Set up cancel handler
        const cancelBtn = document.getElementById('cancel-player-edit-btn');
        const newCancelBtn = cancelBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);

        newCancelBtn.addEventListener('click', () => {
            ui.hideModal('edit-player-modal');
        });
    },

    savePlayerEdit(playerId) {
        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        const newName = document.getElementById('edit-player-name').value.trim();
        const skillCategorySelect = document.getElementById('edit-player-skill-category');
        const groupSelect = document.getElementById('edit-player-group');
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

        // Update skill category
        const newSkillCategory = skillCategorySelect.value || null;
        player.skillCategory = newSkillCategory;

        // Update player group
        const newGroupId = groupSelect.value || null;
        const currentGroup = this.currentPhase.getPlayerGroup(playerId);

        // Remove player from current group if they were in one
        if (currentGroup) {
            currentGroup.playerIds = currentGroup.playerIds.filter(id => id !== playerId);
            // Remove group if empty
            if (currentGroup.playerIds.length === 0) {
                this.currentPhase.removePlayerGroup(currentGroup.id);
            }
        }

        // Add player to new group if selected
        if (newGroupId) {
            const newGroup = this.currentPhase.playerGroups.find(g => g.id === newGroupId);
            if (newGroup && !newGroup.playerIds.includes(playerId)) {
                newGroup.playerIds.push(playerId);
            }
        }

        // Update UI
        ui.hideAllModals();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`${player.name} updated successfully`);
    },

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
            // Save state for undo before dropping player
            this.undoManager.saveState(this.tournament, `Drop Player: ${player.name}`);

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
    },

    readdPlayer(playerId) {
        if (!this.currentPhase) return;
        if (this.currentPhase.type !== 'swiss' && this.currentPhase.rounds.some(round => ['active', 'completed'].includes(round.status))) {
            ui.showNotification('Registration for this format closes when the first round starts.'); return;
        }


        const player = this.currentPhase.getPlayer(playerId);
        if (!player) return;

        // Save state for undo before re-adding player
        this.undoManager.saveState(this.tournament, `Re-add Player: ${player.name}`);

        this.currentPhase.readdPlayer(playerId);

        ui.renderPlayersList(this.currentPhase);
        this.checkPairingsReadiness();
        this.saveState();

        ui.showNotification(`${player.name} has been re-added to the tournament`);
    },

    addPlayerGroupInline() {
        if (!this.currentPhase) return;

        const nameInput = document.getElementById('new-player-group-name');
        const groupName = nameInput.value.trim();

        if (!groupName) {
            ui.showNotification('Please enter a group name');
            return;
        }

        // Check for duplicate names
        const duplicate = this.currentPhase.playerGroups.find(g =>
            g.name.toLowerCase() === groupName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A group with this name already exists');
            return;
        }

        // Create new empty group (players can be added via bulk assignment)
        this.currentPhase.addPlayerGroup(groupName, []);
        ui.showNotification(`Group "${groupName}" created`);

        // Clear input
        nameInput.value = '';

        // Update UI
        this.renderPlayerGroupsList();
        this.updateSkillCategorySelects();
        this.saveState();
    },

    editPlayerGroup(groupId) {
        if (!this.currentPhase) return;

        const group = this.currentPhase.playerGroups.find(g => g.id === groupId);
        if (!group) return;

        const newName = prompt('Enter new group name:', group.name);
        if (!newName || newName.trim() === '') return;

        const trimmedName = newName.trim();

        // Check for duplicate names
        const duplicate = this.currentPhase.playerGroups.find(g =>
            g.id !== groupId && g.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A group with this name already exists');
            return;
        }

        this.currentPhase.updatePlayerGroup(groupId, trimmedName, group.playerIds);
        this.renderPlayerGroupsList();
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`Group renamed to "${trimmedName}"`);
    },

    renderPlayerGroupsList() {
        const list = document.getElementById('player-groups-list');
        if (!list || !this.currentPhase) return;

        const groups = this.currentPhase.playerGroups || [];

        if (groups.length === 0) {
            list.innerHTML = '<p style="color: var(--text-light); text-align: center; padding: 0.5rem; font-size: 0.9rem;">No groups created yet.</p>';
            return;
        }

        list.innerHTML = '';
        groups.forEach(group => {
            const playerCount = group.playerIds.length;
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: rgba(255,255,255,0.05); border-radius: 8px; border-left: 4px solid var(--primary-blue);';

            card.innerHTML = `
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                    <span class="badge" style="background: var(--primary-blue);">${ui.escapeHtml(group.name)}</span>
                    <span style="color: var(--text-light); font-size: 0.9rem;">${playerCount} player(s)</span>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-secondary btn-small" onclick="app.editPlayerGroup('${group.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.deletePlayerGroup('${group.id}')">Delete</button>
                </div>
            `;
            list.appendChild(card);
        });
    },

    addSkillCategoryInline() {
        if (!this.currentPhase) return;

        const nameInput = document.getElementById('new-skill-category-name');
        const colorInput = document.getElementById('new-skill-category-color');
        const categoryName = nameInput.value.trim();
        const categoryColor = colorInput.value;

        if (!categoryName) {
            ui.showNotification('Please enter a category name');
            return;
        }

        // Check for duplicate names
        const duplicate = this.currentPhase.skillCategories.find(c =>
            c.name.toLowerCase() === categoryName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A category with this name already exists');
            return;
        }

        // Create new category (TEMPORARY - only for this tournament)
        this.currentPhase.addSkillCategory(categoryName, categoryColor);
        ui.showNotification(`Category "${categoryName}" created (temporary)`);

        // Clear inputs
        nameInput.value = '';
        colorInput.value = '#8b5cf6';

        // Update UI
        this.renderSkillCategoriesList();
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();
    },

    editSkillCategory(categoryId) {
        if (!this.currentPhase) return;

        const category = this.currentPhase.skillCategories.find(c => c.id === categoryId);
        if (!category) return;

        const newName = prompt('Enter new category name:', category.name);
        if (!newName || newName.trim() === '') return;

        const trimmedName = newName.trim();

        // Check for duplicate names
        const duplicate = this.currentPhase.skillCategories.find(c =>
            c.id !== categoryId && c.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A category with this name already exists');
            return;
        }

        this.currentPhase.updateSkillCategory(categoryId, trimmedName, category.color);
        this.renderSkillCategoriesList();
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`Category renamed to "${trimmedName}"`);
    },

    renderSkillCategoriesList() {
        const list = document.getElementById('skill-categories-inline-list');
        if (!list || !this.currentPhase) return;

        const categories = this.currentPhase.skillCategories || [];

        if (categories.length === 0) {
            list.innerHTML = '<p style="color: var(--text-light); text-align: center; padding: 0.5rem; font-size: 0.9rem;">No temporary categories created yet.</p>';
            return;
        }

        list.innerHTML = '';
        categories.forEach(category => {
            const playerCount = this.currentPhase.players.filter(p => p.skillCategory === category.id).length;
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: rgba(255,255,255,0.05); border-radius: 8px; border-left: 4px solid ' + category.color + ';';

            card.innerHTML = `
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                    <span class="badge" style="background: ${category.color};">${ui.escapeHtml(category.name)}</span>
                    <span style="color: var(--text-light); font-size: 0.9rem;">${playerCount} player(s)</span>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-secondary btn-small" onclick="app.editSkillCategory('${category.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.deleteSkillCategory('${category.id}')">Delete</button>
                </div>
            `;
            list.appendChild(card);
        });
    },

    deletePlayerGroup(groupId) {
        if (!this.currentPhase) return;

        const group = this.currentPhase.playerGroups.find(g => g.id === groupId);
        if (!group) return;

        if (!confirm(`Delete player group "${group.name}"?`)) {
            return;
        }

        this.currentPhase.removePlayerGroup(groupId);
        this.renderPlayerGroupsList();
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`Group "${group.name}" deleted`);
    },

    showSkillCategoryModal(categoryId = null) {
        if (!this.currentPhase) return;

        const modal = document.getElementById('skill-category-modal');
        const titleEl = document.getElementById('skill-category-modal-title');
        const nameInput = document.getElementById('skill-category-name');
        const colorInput = document.getElementById('skill-category-color');

        // Set title and clear form
        if (categoryId) {
            titleEl.textContent = 'Edit Skill Category';
            const category = this.currentPhase.skillCategories.find(c => c.id === categoryId);
            if (category) {
                nameInput.value = category.name;
                colorInput.value = category.color;
                this.editingCategoryId = categoryId;
            }
        } else {
            titleEl.textContent = 'Create Skill Category';
            nameInput.value = '';
            colorInput.value = '#6b7280';
            this.editingCategoryId = null;
        }

        ui.showModal('skill-category-modal');
    },

    saveSkillCategory() {
        if (!this.currentPhase) return;

        const nameInput = document.getElementById('skill-category-name');
        const colorInput = document.getElementById('skill-category-color');
        const categoryName = nameInput.value.trim();
        const categoryColor = colorInput.value;

        if (!categoryName) {
            ui.showNotification('Please enter a category name');
            return;
        }

        if (this.editingCategoryId) {
            // Update existing category
            this.currentPhase.updateSkillCategory(this.editingCategoryId, categoryName, categoryColor);
            ui.showNotification(`Category "${categoryName}" updated`);
        } else {
            // Create new category (TEMPORARY - only for this tournament)
            this.currentPhase.addSkillCategory(categoryName, categoryColor);
            ui.showNotification(`Category "${categoryName}" created (temporary)`);
        }

        // DO NOT save to persistent storage - these are tournament-specific categories

        // Update UI
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        ui.hideAllModals();
        this.saveState();
    },

    deleteSkillCategory(categoryId) {
        if (!this.currentPhase) return;

        const category = this.currentPhase.skillCategories.find(c => c.id === categoryId);
        if (!category) return;

        if (!confirm(`Delete skill category "${category.name}"? This will remove the category from all players.`)) {
            return;
        }

        this.currentPhase.removeSkillCategory(categoryId);

        // DO NOT save to persistent storage - these are tournament-specific categories

        this.renderSkillCategoriesList();
        this.updateSkillCategorySelects();
        ui.renderPlayersList(this.currentPhase);
        this.saveState();

        ui.showNotification(`Category "${category.name}" deleted`);
    },

    updateSkillCategorySelects() {
        if (!this.currentPhase) return;

        // Update the add player skill category dropdown
        const addPlayerSelect = document.getElementById('player-skill-category');
        if (addPlayerSelect) {
            addPlayerSelect.innerHTML = '<option value="">No category</option>';
            this.currentPhase.skillCategories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                addPlayerSelect.appendChild(option);
            });
        }

        // Update the bulk assign category dropdown
        const bulkAssignSelect = document.getElementById('bulk-assign-category-select');
        if (bulkAssignSelect) {
            bulkAssignSelect.innerHTML = '<option value="">Select category...</option>';
            this.currentPhase.skillCategories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                option.style.backgroundColor = cat.color;
                option.style.color = '#fff';
                bulkAssignSelect.appendChild(option);
            });
        }

        // Update the bulk assign group dropdown
        const bulkAssignGroupSelect = document.getElementById('bulk-assign-group-select');
        if (bulkAssignGroupSelect) {
            bulkAssignGroupSelect.innerHTML = '<option value="">Select existing group...</option>';
            this.currentPhase.playerGroups.forEach(group => {
                const option = document.createElement('option');
                option.value = group.id;
                option.textContent = group.name;
                bulkAssignGroupSelect.appendChild(option);
            });
        }
    },

    bulkAssignCategory() {
        if (!this.currentPhase) return;

        const categorySelect = document.getElementById('bulk-assign-category-select');
        const categoryId = categorySelect.value;

        if (!categoryId) {
            ui.showNotification('Please select a category');
            return;
        }

        const checkboxes = document.querySelectorAll('#bulk-assign-players-list input[type="checkbox"]:checked');
        const playerIds = Array.from(checkboxes).map(cb => cb.value);

        if (playerIds.length === 0) {
            ui.showNotification('Please select at least one player');
            return;
        }

        // Assign category to selected players
        playerIds.forEach(playerId => {
            const player = this.currentPhase.getPlayer(playerId);
            if (player) {
                player.skillCategory = categoryId;
            }
        });

        const category = this.currentPhase.getSkillCategory(categoryId);
        ui.showNotification(`Assigned ${playerIds.length} player(s) to "${category.name}"`);

        // Refresh UI
        this.renderSkillCategoriesList();
        ui.renderPlayersList(this.currentPhase);
        ui.renderBulkAssignPlayers(this.currentPhase);
        this.saveState();
    },

    bulkClearCategories() {
        if (!this.currentPhase) return;

        const checkboxes = document.querySelectorAll('#bulk-assign-players-list input[type="checkbox"]:checked');
        const playerIds = Array.from(checkboxes).map(cb => cb.value);

        if (playerIds.length === 0) {
            ui.showNotification('Please select at least one player');
            return;
        }

        // Clear category from selected players
        playerIds.forEach(playerId => {
            const player = this.currentPhase.getPlayer(playerId);
            if (player) {
                player.skillCategory = null;
            }
        });

        ui.showNotification(`Cleared categories from ${playerIds.length} player(s)`);

        // Refresh UI
        ui.renderPlayersList(this.currentPhase);
        ui.renderBulkAssignPlayers(this.currentPhase);
        this.saveState();
    },

    bulkAssignGroup() {
        if (!this.currentPhase) return;

        const groupSelect = document.getElementById('bulk-assign-group-select');
        const groupId = groupSelect.value;

        if (!groupId) {
            ui.showNotification('Please select a group');
            return;
        }

        const checkboxes = document.querySelectorAll('#bulk-assign-players-list input[type="checkbox"]:checked');
        const playerIds = Array.from(checkboxes).map(cb => cb.value);

        if (playerIds.length === 0) {
            ui.showNotification('Please select at least one player');
            return;
        }

        const group = this.currentPhase.playerGroups.find(g => g.id === groupId);
        if (!group) {
            ui.showNotification('Group not found');
            return;
        }

        // Remove players from any existing groups first
        playerIds.forEach(playerId => {
            const existingGroup = this.currentPhase.getPlayerGroup(playerId);
            if (existingGroup && existingGroup.id !== groupId) {
                existingGroup.playerIds = existingGroup.playerIds.filter(id => id !== playerId);
            }
        });

        // Add players to selected group (avoid duplicates)
        playerIds.forEach(playerId => {
            if (!group.playerIds.includes(playerId)) {
                group.playerIds.push(playerId);
            }
        });

        // Clean up empty groups
        this.currentPhase.playerGroups = this.currentPhase.playerGroups.filter(g => g.playerIds.length > 0);

        ui.showNotification(`Assigned ${playerIds.length} player(s) to group "${group.name}"`);

        // Refresh UI
        this.renderPlayerGroupsList();
        ui.renderPlayersList(this.currentPhase);
        this.updateSkillCategorySelects();
        this.saveState();
    }
});
