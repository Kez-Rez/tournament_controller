// Presets actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
    setupPresetHandlers() {
        // Save preset button
        const savePresetBtn = document.getElementById('save-preset-btn');
        if (savePresetBtn) {
            savePresetBtn.addEventListener('click', () => {
                this.saveCurrentPreset();
            });
        }

        // Export all presets button
        const exportAllBtn = document.getElementById('export-all-presets-btn');
        if (exportAllBtn) {
            exportAllBtn.addEventListener('click', () => {
                this.exportAllPresets();
            });
        }

        // Import presets file input
        const importPresetsFile = document.getElementById('import-presets-file');
        if (importPresetsFile) {
            importPresetsFile.addEventListener('change', (e) => {
                this.importPresetsFromFile(e.target.files[0], true);
                e.target.value = ''; // Reset file input
            });
        }

        // Import single preset file input
        const importSinglePresetFile = document.getElementById('import-single-preset-file');
        if (importSinglePresetFile) {
            importSinglePresetFile.addEventListener('change', (e) => {
                this.importPresetsFromFile(e.target.files[0], false);
                e.target.value = ''; // Reset file input
            });
        }

        // Load preset from dropdown on Setup page
        const loadPresetBtn = document.getElementById('load-selected-preset-btn');
        if (loadPresetBtn) {
            loadPresetBtn.addEventListener('click', () => {
                const select = document.getElementById('saved-preset-select');
                const presetId = select.value;
                if (presetId) {
                    this.loadPreset(presetId);
                } else {
                    ui.showNotification('Please select a preset to load');
                }
            });
        }
    },

    saveCurrentPreset() {
        const nameInput = document.getElementById('new-preset-name');
        const name = nameInput.value.trim();

        if (!name) {
            ui.showNotification('Please enter a preset name');
            return;
        }

        if (!this.phases || this.phases.length === 0) {
            ui.showNotification('No setup configuration to save');
            return;
        }

        // Capture current setup configuration
        const preset = {
            id: generateId(),
            name: name,
            createdAt: new Date().toISOString(),
            phases: this.phases.map(phase => ({
                name: phase.name,
                type: phase.type,
                format: phase.format,
                numberOfRounds: phase.numberOfRounds,
                eliminationType: phase.eliminationType,
                playerSelection: phase.playerSelection,
                roundTimerDuration: phase.roundTimerDuration,
                podConfig: this.readPodConfig()
            }))
        };

        // Load existing presets
        const presets = storage.loadTournamentPresets();
        presets.push(preset);

        // Save to storage
        storage.saveTournamentPresets(presets);

        // Clear input and refresh list
        nameInput.value = '';
        this.renderPresetsList();

        ui.showNotification(`Preset "${name}" saved successfully!`);
    },

    loadPreset(presetId) {
        const presets = storage.loadTournamentPresets();
        const preset = presets.find(p => p.id === presetId);

        if (!preset) {
            ui.showNotification('Preset not found');
            return;
        }

        // Reconstruct phases from preset data
        this.phases = preset.phases.map(phaseData => {
            const phase = new Phase(
                phaseData.name,
                phaseData.type,
                phaseData.format,
                phaseData.numberOfRounds,
                phaseData.eliminationType,
                phaseData.playerSelection,
                phaseData.podConfig,
                phaseData.roundTimerDuration
            );
            return phase;
        });

        this.populatePodConfig(this.phases[0]?.podConfig);

        // Re-render the setup UI
        ui.renderPhasesList(this.phases);

        ui.showNotification(`Preset "${preset.name}" loaded!`);
    },

    deletePreset(presetId) {
        const presets = storage.loadTournamentPresets();
        const preset = presets.find(p => p.id === presetId);

        if (!preset) return;

        if (!confirm(`Delete preset "${preset.name}"?`)) {
            return;
        }

        const updatedPresets = presets.filter(p => p.id !== presetId);
        storage.saveTournamentPresets(updatedPresets);

        this.renderPresetsList();
        ui.showNotification('Preset deleted');
    },

    editPresetName(presetId) {
        const presets = storage.loadTournamentPresets();
        const preset = presets.find(p => p.id === presetId);

        if (!preset) return;

        const newName = prompt('Enter new preset name:', preset.name);
        if (!newName || newName.trim() === '') return;

        preset.name = newName.trim();
        storage.saveTournamentPresets(presets);

        this.renderPresetsList();
        ui.showNotification('Preset renamed');
    },

    exportSinglePreset(presetId) {
        const presets = storage.loadTournamentPresets();
        const preset = presets.find(p => p.id === presetId);

        if (!preset) {
            ui.showNotification('Preset not found');
            return;
        }

        storage.exportPreset(preset);
        ui.showNotification(`Preset "${preset.name}" exported`);
    },

    exportAllPresets() {
        const presets = storage.loadTournamentPresets();

        if (presets.length === 0) {
            ui.showNotification('No presets to export');
            return;
        }

        storage.exportAllPresets(presets);
        ui.showNotification(`${presets.length} preset(s) exported`);
    },

    importPresetsFromFile(file, isMultiple) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = e.target.result;
                let importedPresets = [];

                if (isMultiple) {
                    importedPresets = storage.importPresetsFromJSON(json);
                } else {
                    const preset = storage.importPresetFromJSON(json);
                    importedPresets = [preset];
                }

                // Load existing presets
                const existingPresets = storage.loadTournamentPresets();

                // Check for duplicates and add new IDs
                importedPresets.forEach(preset => {
                    preset.id = generateId(); // Generate new ID to avoid conflicts
                });

                // Merge and save
                const allPresets = [...existingPresets, ...importedPresets];
                storage.saveTournamentPresets(allPresets);

                this.renderPresetsList();
                ui.showNotification(`${importedPresets.length} preset(s) imported successfully`);
            } catch (error) {
                ui.showNotification('Failed to import preset: ' + error.message);
            }
        };
        reader.readAsText(file);
    },

    renderPresetsList() {
        const presets = storage.loadTournamentPresets();

        // Update Tournament Settings page list
        const container = document.getElementById('saved-presets-list');
        if (container) {
            if (presets.length === 0) {
                container.innerHTML = `
                    <p style="text-align: center; color: var(--text-light); padding: 2rem; font-style: italic;">
                        No presets saved yet. Create your first preset above!
                    </p>
                `;
            } else {
                container.innerHTML = presets.map(preset => {
                    const phasesText = preset.phases.length === 1
                        ? '1 phase'
                        : `${preset.phases.length} phases`;
                    const createdDate = new Date(preset.createdAt).toLocaleDateString();

                    return `
                        <div style="padding: 1rem; background: var(--white); border-radius: 8px; border: 2px solid var(--border-colour);">
                            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.75rem;">
                                <div>
                                    <div style="font-weight: 600; font-size: 1.05rem; color: var(--text-dark); margin-bottom: 0.25rem;">
                                        ${preset.name}
                                    </div>
                                    <div style="font-size: 0.85rem; color: var(--text-light);">
                                        ${phasesText} • Created ${createdDate}
                                    </div>
                                </div>
                                <button onclick="app.loadPreset('${preset.id}')" class="btn btn-primary" style="font-size: 0.9rem; padding: 0.5rem 1rem;">
                                    Load
                                </button>
                            </div>
                            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                                <button onclick="app.editPresetName('${preset.id}')" class="btn btn-secondary" style="font-size: 0.85rem; padding: 0.4rem 0.8rem;">
                                    ✏️ Rename
                                </button>
                                <button onclick="app.exportSinglePreset('${preset.id}')" class="btn btn-secondary" style="font-size: 0.85rem; padding: 0.4rem 0.8rem;">
                                    📤 Export
                                </button>
                                <button onclick="app.deletePreset('${preset.id}')" class="btn btn-danger" style="font-size: 0.85rem; padding: 0.4rem 0.8rem;">
                                    🗑️ Delete
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // Update Setup page dropdown
        const dropdownContainer = document.getElementById('saved-presets-dropdown-container');
        const select = document.getElementById('saved-preset-select');

        if (dropdownContainer && select) {
            if (presets.length === 0) {
                // Hide dropdown if no presets
                dropdownContainer.style.display = 'none';
            } else {
                // Show dropdown and populate options
                dropdownContainer.style.display = 'block';

                const currentValue = select.value;
                select.innerHTML = '<option value="">-- Choose a preset --</option>' +
                    presets.map(preset => {
                        const phasesText = preset.phases.length === 1 ? '1 phase' : `${preset.phases.length} phases`;
                        return `<option value="${preset.id}">${preset.name} (${phasesText})</option>`;
                    }).join('');

                // Restore selection if it still exists
                if (currentValue && presets.find(p => p.id === currentValue)) {
                    select.value = currentValue;
                }
            }
        }
    },

    getOrdinalSuffix(num) {
        const j = num % 10;
        const k = num % 100;
        if (j === 1 && k !== 11) {
            return 'st';
        }
        if (j === 2 && k !== 12) {
            return 'nd';
        }
        if (j === 3 && k !== 13) {
            return 'rd';
        }
        return 'th';
    },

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
});
