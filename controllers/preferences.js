// Preferences actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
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
    },

    saveNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea && this.tournament) {
            const notes = notesTextarea.value;
            localStorage.setItem('tournament-notes', notes);
        }
    },

    loadNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea) {
            const savedNotes = localStorage.getItem('tournament-notes');
            if (savedNotes) {
                notesTextarea.value = savedNotes;
            }
        }
    },

    clearNotes() {
        const notesTextarea = document.getElementById('tournament-notes');
        if (notesTextarea) {
            notesTextarea.value = '';
            localStorage.removeItem('tournament-notes');
        }
    },

    setupPersistentCategoryHandlers() {
        const addBtn = document.getElementById('add-persistent-category-btn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                this.addPersistentCategory();
            });
        }

        // Add enter key support for category name input
        const nameInput = document.getElementById('persistent-category-name');
        if (nameInput) {
            nameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.addPersistentCategory();
                }
            });
        }

        // Handle default skill category selection
        const defaultCategorySelect = document.getElementById('default-skill-category-select');
        if (defaultCategorySelect) {
            defaultCategorySelect.addEventListener('change', () => {
                this.defaultSkillCategoryId = defaultCategorySelect.value || null;
                storage.saveDefaultSkillCategory(this.defaultSkillCategoryId);
                ui.showNotification('Default skill category updated');
            });
        }
    },

    addPersistentCategory() {
        const nameInput = document.getElementById('persistent-category-name');
        const colorInput = document.getElementById('persistent-category-color');

        const categoryName = nameInput.value.trim();
        const categoryColor = colorInput.value;

        if (!categoryName) {
            ui.showNotification('Please enter a category name');
            return;
        }

        // Check for duplicate names
        const duplicate = this.persistentSkillCategories.find(c =>
            c.name.toLowerCase() === categoryName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A category with this name already exists');
            return;
        }

        // Create new persistent category
        const category = {
            id: generateId(),
            name: categoryName,
            color: categoryColor
        };

        this.persistentSkillCategories.push(category);
        storage.saveSkillCategories(this.persistentSkillCategories);

        // Clear inputs
        nameInput.value = '';
        colorInput.value = '#8b5cf6';

        // Update UI
        this.renderPersistentCategories();
        if (this.currentPhase) {
            // Add to current phase too
            this.currentPhase.skillCategories.push({ ...category });
            this.updateSkillCategorySelects();
            ui.renderPlayersList(this.currentPhase);
        }

        ui.showNotification(`Persistent category "${categoryName}" created`);
    },

    editPersistentCategory(categoryId) {
        const category = this.persistentSkillCategories.find(c => c.id === categoryId);
        if (!category) return;

        const newName = prompt('Enter new category name:', category.name);
        if (!newName || newName.trim() === '') return;

        const trimmedName = newName.trim();

        // Check for duplicate names
        const duplicate = this.persistentSkillCategories.find(c =>
            c.id !== categoryId && c.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (duplicate) {
            ui.showNotification('A category with this name already exists');
            return;
        }

        category.name = trimmedName;
        storage.saveSkillCategories(this.persistentSkillCategories);

        // Update in current phase if it exists there
        if (this.currentPhase) {
            const phaseCategory = this.currentPhase.skillCategories.find(c => c.id === categoryId);
            if (phaseCategory) {
                phaseCategory.name = trimmedName;
                this.updateSkillCategorySelects();
                ui.renderPlayersList(this.currentPhase);
            }
        }

        this.renderPersistentCategories();
        ui.showNotification(`Category renamed to "${trimmedName}"`);
    },

    deletePersistentCategory(categoryId) {
        const category = this.persistentSkillCategories.find(c => c.id === categoryId);
        if (!category) return;

        if (!confirm(`Delete persistent category "${category.name}"? This will remove it from all future tournaments.`)) {
            return;
        }

        // Remove from persistent storage
        this.persistentSkillCategories = this.persistentSkillCategories.filter(c => c.id !== categoryId);
        storage.saveSkillCategories(this.persistentSkillCategories);

        // Remove from current phase if it exists
        if (this.currentPhase) {
            this.currentPhase.removeSkillCategory(categoryId);
            this.updateSkillCategorySelects();
            ui.renderPlayersList(this.currentPhase);
        }

        this.renderPersistentCategories();
        ui.showNotification(`Persistent category "${category.name}" deleted`);
    },

    renderPersistentCategories() {
        const list = document.getElementById('persistent-categories-list');
        if (!list) return;

        if (this.persistentSkillCategories.length === 0) {
            list.innerHTML = '<p style="color: var(--text-light); text-align: center; padding: 1rem;">No persistent categories created yet. Create one above!</p>';
            this.updateDefaultCategoryDropdown();
            return;
        }

        list.innerHTML = '';
        this.persistentSkillCategories.forEach(category => {
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: rgba(255,255,255,0.05); border-radius: 8px; border-left: 4px solid ' + category.color + ';';

            card.innerHTML = `
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                    <span class="badge" style="background: ${category.color};">${ui.escapeHtml(category.name)}</span>
                    <span style="color: var(--text-light); font-size: 0.9rem;">${category.color}</span>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-secondary btn-small" onclick="app.editPersistentCategory('${category.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="app.deletePersistentCategory('${category.id}')">Delete</button>
                </div>
            `;
            list.appendChild(card);
        });

        // Update default category dropdown
        this.updateDefaultCategoryDropdown();
    },

    updateDefaultCategoryDropdown() {
        const select = document.getElementById('default-skill-category-select');
        if (!select) return;

        // Get currently selected value
        const currentValue = select.value;

        // Clear and rebuild options
        select.innerHTML = '<option value="">None (leave untagged)</option>';

        this.persistentSkillCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            if (category.id === currentValue || category.id === this.defaultSkillCategoryId) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    },

    applyDefaultSkillCategory() {
        if (!this.currentPhase || !this.defaultSkillCategoryId) return;

        // Find the default category in persistent categories
        const defaultCategory = this.persistentSkillCategories.find(c => c.id === this.defaultSkillCategoryId);
        if (!defaultCategory) return;

        // Ensure the category exists in the phase's skill categories
        if (!this.currentPhase.skillCategories.find(c => c.id === this.defaultSkillCategoryId)) {
            this.currentPhase.skillCategories.push({ ...defaultCategory });
        }

        // Get all active players
        const activePlayers = this.currentPhase.getActivePlayers();

        // Assign default category to untagged players
        let assignedCount = 0;
        activePlayers.forEach(player => {
            if (!player.skillCategory) {
                player.skillCategory = this.defaultSkillCategoryId;
                assignedCount++;
            }
        });

        if (assignedCount > 0) {
            console.log(`Applied default skill category to ${assignedCount} untagged player(s)`);
        }
    },

    setupUIPreferenceHandlers() {
        // Dark mode toggle
        const darkModeToggle = document.getElementById('dark-mode-toggle');
        if (darkModeToggle) {
            console.log('Dark mode toggle button found, attaching listener');
            darkModeToggle.addEventListener('click', () => {
                console.log('Dark mode toggle clicked');
                this.toggleDarkMode();
            });
        } else {
            console.warn('Dark mode toggle button not found!');
        }

        // Sound toggle
        const soundToggle = document.getElementById('sound-toggle');
        if (soundToggle) {
            console.log('Sound toggle button found, attaching listener');
            soundToggle.addEventListener('click', () => {
                console.log('Sound toggle clicked');
                this.toggleTimerSound();
            });
        } else {
            console.warn('Sound toggle button not found!');
        }
    },

    toggleDarkMode() {
        this.darkModeEnabled = !this.darkModeEnabled;
        storage.saveDarkModeSetting(this.darkModeEnabled);
        this.applyDarkMode();
    },

    applyDarkMode() {
        const body = document.body;
        const icon = document.getElementById('dark-mode-icon');

        if (this.darkModeEnabled) {
            body.classList.add('dark-mode');
            if (icon) icon.textContent = '☀️';
        } else {
            body.classList.remove('dark-mode');
            if (icon) icon.textContent = '🌙';
        }
    },

    toggleTimerSound() {
        this.timerSoundEnabled = !this.timerSoundEnabled;
        storage.saveTimerSoundSetting(this.timerSoundEnabled);
        this.updateSoundIcon();
        ui.showNotification(this.timerSoundEnabled ? 'Timer sound enabled' : 'Timer sound disabled');
    },

    updateSoundIcon() {
        const icon = document.getElementById('sound-icon');
        if (icon) {
            icon.textContent = this.timerSoundEnabled ? '🔔' : '🔕';
        }
    },

    refreshStandings() {
        if (!this.tournament || !this.currentPhase) return;

        this.currentPhase.updateStandings();
        ui.renderStandings(this.currentPhase);
    }
});
