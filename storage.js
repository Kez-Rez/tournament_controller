// Tournament Controller - LocalStorage Persistence

const STORAGE_KEY = 'multiplayer_tournament_controller_state';
const LEGACY_STORAGE_KEY = 'tournament_controller_state';
const SKILL_CATEGORIES_KEY = 'tournament_controller_skill_categories';
const DEFAULT_SKILL_CATEGORY_KEY = 'tournament_controller_default_skill_category';
const TIMER_SOUND_KEY = 'tournament_controller_timer_sound';
const DARK_MODE_KEY = 'tournament_controller_dark_mode';
const TOURNAMENT_PRESETS_KEY = 'tournament_controller_presets';
const AUTO_SAVE_DEBOUNCE = 500; // ms

class StorageManager {
    constructor() {
        this.autoSaveTimeout = null;
    }

    // Save skill categories separately (persistent across tournaments)
    saveSkillCategories(categories) {
        try {
            localStorage.setItem(SKILL_CATEGORIES_KEY, JSON.stringify(categories));
            return true;
        } catch (error) {
            console.error('Failed to save skill categories:', error);
            return false;
        }
    }

    // Load persistent skill categories
    loadSkillCategories() {
        try {
            const data = localStorage.getItem(SKILL_CATEGORIES_KEY);
            if (!data) return [];
            return JSON.parse(data);
        } catch (error) {
            console.error('Failed to load skill categories:', error);
            return [];
        }
    }

    // Save default skill category
    saveDefaultSkillCategory(categoryId) {
        try {
            if (categoryId) {
                localStorage.setItem(DEFAULT_SKILL_CATEGORY_KEY, categoryId);
            } else {
                localStorage.removeItem(DEFAULT_SKILL_CATEGORY_KEY);
            }
            return true;
        } catch (error) {
            console.error('Failed to save default skill category:', error);
            return false;
        }
    }

    // Load default skill category
    loadDefaultSkillCategory() {
        try {
            return localStorage.getItem(DEFAULT_SKILL_CATEGORY_KEY) || null;
        } catch (error) {
            console.error('Failed to load default skill category:', error);
            return null;
        }
    }

    // Save timer sound setting
    saveTimerSoundSetting(enabled) {
        try {
            localStorage.setItem(TIMER_SOUND_KEY, enabled ? 'true' : 'false');
            return true;
        } catch (error) {
            console.error('Failed to save timer sound setting:', error);
            return false;
        }
    }

    // Load timer sound setting (default true)
    loadTimerSoundSetting() {
        try {
            const value = localStorage.getItem(TIMER_SOUND_KEY);
            if (value === null) return true; // Default enabled
            return value === 'true';
        } catch (error) {
            console.error('Failed to load timer sound setting:', error);
            return true;
        }
    }

    // Save dark mode setting
    saveDarkModeSetting(enabled) {
        try {
            localStorage.setItem(DARK_MODE_KEY, enabled ? 'true' : 'false');
            return true;
        } catch (error) {
            console.error('Failed to save dark mode setting:', error);
            return false;
        }
    }

    // Load dark mode setting (default false)
    loadDarkModeSetting() {
        try {
            const value = localStorage.getItem(DARK_MODE_KEY);
            if (value === null) return false; // Default disabled
            return value === 'true';
        } catch (error) {
            console.error('Failed to load dark mode setting:', error);
            return false;
        }
    }

    // Save tournament presets
    saveTournamentPresets(presets) {
        try {
            localStorage.setItem(TOURNAMENT_PRESETS_KEY, JSON.stringify(presets));
            return true;
        } catch (error) {
            console.error('Failed to save tournament presets:', error);
            return false;
        }
    }

    // Load tournament presets
    loadTournamentPresets() {
        try {
            const data = localStorage.getItem(TOURNAMENT_PRESETS_KEY);
            if (!data) return [];
            return JSON.parse(data);
        } catch (error) {
            console.error('Failed to load tournament presets:', error);
            return [];
        }
    }

    // Export single preset as JSON
    exportPreset(preset) {
        const json = JSON.stringify(preset, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `preset_${preset.name.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Export all presets as JSON
    exportAllPresets(presets) {
        const json = JSON.stringify(presets, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `tournament_presets_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Import preset from JSON
    importPresetFromJSON(json) {
        try {
            const preset = JSON.parse(json);
            // Validate preset structure
            if (!preset.name || !preset.phases || !Array.isArray(preset.phases)) {
                throw new Error('Invalid preset structure');
            }
            return preset;
        } catch (error) {
            console.error('Failed to import preset:', error);
            throw new Error('Invalid preset file');
        }
    }

    // Import multiple presets from JSON
    importPresetsFromJSON(json) {
        try {
            const presets = JSON.parse(json);
            if (!Array.isArray(presets)) {
                throw new Error('Invalid presets file - expected an array');
            }
            return presets;
        } catch (error) {
            console.error('Failed to import presets:', error);
            throw new Error('Invalid presets file');
        }
    }

    /**
     * Validates tournament data structure before saving to prevent data corruption.
     * Checks for required fields, valid data types, and structural integrity.
     *
     * @param {Tournament} tournament - The tournament object to validate
     * @returns {{valid: boolean, errors: string[]}} Validation result with list of errors
     *
     * @example
     * const validation = storage.validateTournament(tournament);
     * if (!validation.valid) {
     *     console.error('Validation errors:', validation.errors);
     * }
     */
    validateTournament(tournament) {
        const errors = [];

        // Validate tournament exists
        if (!tournament) {
            errors.push('Tournament object is null or undefined');
            return { valid: false, errors };
        }

        // Validate tournament name
        if (!tournament.name || tournament.name.trim() === '') {
            errors.push('Tournament must have a name');
        }

        // Validate tournament ID
        if (!tournament.id) {
            errors.push('Tournament must have an ID');
        }

        // Validate phases exist
        if (!tournament.phases || !Array.isArray(tournament.phases)) {
            errors.push('Tournament must have phases array');
            return { valid: false, errors };
        }

        if (tournament.phases.length === 0) {
            errors.push('Tournament must have at least one phase');
        }

        // Validate each phase
        tournament.phases.forEach((phase, phaseIndex) => {
            if (!phase) {
                errors.push(`Phase ${phaseIndex + 1} is null or undefined`);
                return;
            }

            if (!phase.id) {
                errors.push(`Phase ${phaseIndex + 1} is missing ID`);
            }

            if (!phase.name || phase.name.trim() === '') {
                errors.push(`Phase ${phaseIndex + 1} is missing name`);
            }

            if (!phase.type || !['swiss', 'roundrobin', 'elimination'].includes(phase.type)) {
                errors.push(`Phase ${phaseIndex + 1} has invalid type: ${phase.type}`);
            }

            if (!Array.isArray(phase.players)) {
                errors.push(`Phase ${phaseIndex + 1} is missing players array`);
            }

            if (!Array.isArray(phase.rounds)) {
                errors.push(`Phase ${phaseIndex + 1} is missing rounds array`);
            }

            // Validate players in phase
            if (phase.players) {
                phase.players.forEach((player, playerIndex) => {
                    if (!player) {
                        errors.push(`Phase ${phaseIndex + 1}, Player ${playerIndex + 1} is null`);
                        return;
                    }

                    if (!player.id) {
                        errors.push(`Phase ${phaseIndex + 1}, Player ${playerIndex + 1} is missing ID`);
                    }

                    if (!player.name || player.name.trim() === '') {
                        errors.push(`Phase ${phaseIndex + 1}, Player ${playerIndex + 1} is missing name`);
                    }

                    if (!player.stats || typeof player.stats !== 'object') {
                        errors.push(`Phase ${phaseIndex + 1}, Player "${player.name}" is missing stats object`);
                    }
                });
            }
        });

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // Save tournament state to localStorage
    save(tournament) {
        try {
            // Validate tournament data before saving
            const validation = this.validateTournament(tournament);
            if (!validation.valid) {
                console.error('Tournament validation failed:', validation.errors);
                throw new Error(`Cannot save invalid tournament data:\n${validation.errors.join('\n')}`);
            }

            const serialized = this.serializeTournament(tournament);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
            return true;
        } catch (error) {
            console.error('Failed to save tournament:', error);
            return false;
        }
    }

    savedData() {
        const current = localStorage.getItem(STORAGE_KEY);
        if (current) return current;
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (!legacy) return null;
        try {
            const data = JSON.parse(legacy);
            return data.phases?.every(phase => phase.podConfig) ? legacy : null;
        } catch { return null; }
    }

    // Load tournament state from localStorage
    load() {
        try {
            const data = this.savedData();
            if (!data) return null;

            const serialized = JSON.parse(data);
            return this.deserializeTournament(serialized);
        } catch (error) {
            console.error('Failed to load tournament:', error);
            return null;
        }
    }

    // Check if saved state exists
    hasSavedState() {
        return this.savedData() !== null;
    }

    // Clear saved state
    clear() {
        clearTimeout(this.autoSaveTimeout);
        this.autoSaveTimeout = null;
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
        try {
            if (legacy && JSON.parse(legacy).phases?.every(phase => phase.podConfig)) localStorage.removeItem(LEGACY_STORAGE_KEY);
        } catch {}
        localStorage.removeItem(STORAGE_KEY);
    }

    // Auto-save with debouncing
    autoSave(tournament) {
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }

        this.autoSaveTimeout = setTimeout(() => {
            this.save(tournament);
        }, AUTO_SAVE_DEBOUNCE);
    }

    // Serialize tournament object for storage
    serializeTournament(tournament) {
        return {
            id: tournament.id,
            name: tournament.name,
            createdAt: tournament.createdAt,
            currentPhaseIndex: tournament.currentPhaseIndex,
            phases: tournament.phases.map(phase => this.serializePhase(phase))
        };
    }

    // Serialize phase object
    serializePhase(phase) {
        return {
            id: phase.id,
            name: phase.name,
            type: phase.type,
            format: phase.format,
            eliminationType: phase.eliminationType,
            playerSelection: phase.playerSelection,
            numberOfRounds: phase.numberOfRounds,
            currentRound: phase.currentRound,
            players: phase.players.map(p => this.serializePlayer(p)),
            rounds: phase.rounds.map(r => this.serializeRound(r)),

            skillCategories: phase.skillCategories || [],
            playerGroups: phase.playerGroups || [],
            podConfig: phase.podConfig || null,
            roundTimerDuration: phase.roundTimerDuration || 50
        };
    }

    // Serialize player object
    serializePlayer(player) {
        return {
            id: player.id,
            name: player.name,
            lockedTable: player.lockedTable,
            skillCategory: player.skillCategory || null,
            joinedRound: player.joinedRound,
            active: player.active,
            dropped: player.dropped,
            droppedAfterRound: player.droppedAfterRound,
            droppedAfterPhase: player.droppedAfterPhase || null,
            stats: { ...player.stats }
        };
    }

    // Serialize round object
    serializeRound(round) {
        return {
            roundNumber: round.roundNumber,
            status: round.status,
            pairings: round.pairings.map(p => this.serializePairing(p)),
            timerState: { ...round.timerState },
            warnings: round.warnings || []
        };
    }

    // Serialize pairing/pod object
    serializePairing(pairing) {
        return {
            id: pairing.id,
            podNumber: pairing.isBye() ? null : (pairing.podNumber ?? pairing.tableNumber),
            playerIds: pairing.players ? pairing.players.map(p => p.id) : [pairing.player1?.id, pairing.player2?.id].filter(id => id !== null),
            locked: pairing.locked,
            result: { ...pairing.result }
        };
    }

    // Deserialize tournament object from storage
    deserializeTournament(data) {
        const tournament = new Tournament(data.name);
        tournament.id = data.id;
        tournament.createdAt = data.createdAt;
        tournament.currentPhaseIndex = data.currentPhaseIndex;
        tournament.phases = data.phases.map(phaseData => this.deserializePhase(phaseData));
        return tournament;
    }

    // Deserialize phase object
    deserializePhase(data) {
        const phase = new Phase(
            data.name,
            data.type,
            data.format,
            data.numberOfRounds,
            data.eliminationType,
            data.playerSelection || 'all',
            data.podConfig || null,
            data.roundTimerDuration || 50
        );
        phase.id = data.id;
        phase.currentRound = data.currentRound;

        // Deserialize players first (need them for pairings)
        phase.players = data.players.map(playerData => this.deserializePlayer(playerData));

        // Create player lookup map
        const playerMap = new Map();
        phase.players.forEach(player => {
            playerMap.set(player.id, player);
        });

        // Deserialize rounds with player references
        phase.rounds = data.rounds.map(roundData =>
            this.deserializeRound(roundData, playerMap)
        );

        phase.updateStandings();
        phase.skillCategories = data.skillCategories || [];
        phase.playerGroups = data.playerGroups || [];

        return phase;
    }

    // Deserialize player object
    deserializePlayer(data) {
        const player = new Player(data.name, data.lockedTable, data.skillCategory);
        player.id = data.id;
        player.joinedRound = data.joinedRound;
        player.active = data.active;
        player.dropped = data.dropped;
        player.droppedAfterRound = data.droppedAfterRound;
        player.droppedAfterPhase = data.droppedAfterPhase || null;
        player.stats = { ...data.stats };
        return player;
    }

    // Deserialize round object
    deserializeRound(data, playerMap) {
        const round = new Round(data.roundNumber);
        round.status = data.status;
        round.timerState = { ...round.timerState, ...data.timerState };
        round.warnings = data.warnings || [];
        round.pairings = data.pairings.map(pairingData =>
            this.deserializePairing(pairingData, playerMap)
        );
        return round;
    }

    // Deserialize pairing/pod object
    deserializePairing(data, playerMap) {
        // Handle both old format (player1Id/player2Id) and new format (playerIds array)
        let players = [];
        if (data.playerIds) {
            // New format: array of player IDs
            players = data.playerIds.map(id => playerMap.get(id)).filter(p => p !== undefined);
        } else {
            // Old format: player1Id and player2Id
            const player1 = data.player1Id ? playerMap.get(data.player1Id) : null;
            const player2 = data.player2Id ? playerMap.get(data.player2Id) : null;
            if (player1) players.push(player1);
            if (player2) players.push(player2);
        }

        const pairingOrPod = new Pod(data.podNumber ?? data.tableNumber, players);
        pairingOrPod.id = data.id;
        pairingOrPod.locked = data.locked;
        pairingOrPod.result = JSON.parse(JSON.stringify(data.result || { placements: {}, confirmed: false }));
        pairingOrPod.result.placements ||= {};
        return pairingOrPod;
    }

    // Export tournament data as JSON (for backup/sharing)
    exportToJSON(tournament) {
        const serialized = this.serializeTournament(tournament);
        const json = JSON.stringify(serialized, null, 2);
        return json;
    }

    // Import tournament from JSON
    importFromJSON(json) {
        try {
            const data = JSON.parse(json);
            return this.deserializeTournament(data);
        } catch (error) {
            console.error('Failed to import tournament:', error);
            throw new Error('Invalid tournament data');
        }
    }

    // Download tournament as JSON file
    downloadBackup(tournament) {
        const json = this.exportToJSON(tournament);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `tournament_${tournament.name}_${new Date().toISOString()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

// Create singleton instance
const storage = new StorageManager();
