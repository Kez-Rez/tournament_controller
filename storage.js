// Tournament Controller - LocalStorage Persistence

const STORAGE_KEY = 'tournament_controller_state';
const AUTO_SAVE_DEBOUNCE = 500; // ms

class StorageManager {
    constructor() {
        this.autoSaveTimeout = null;
    }

    // Save tournament state to localStorage
    save(tournament) {
        try {
            const serialized = this.serializeTournament(tournament);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
            return true;
        } catch (error) {
            console.error('Failed to save tournament:', error);
            return false;
        }
    }

    // Load tournament state from localStorage
    load() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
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
        return localStorage.getItem(STORAGE_KEY) !== null;
    }

    // Clear saved state
    clear() {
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
            numberOfRounds: phase.numberOfRounds,
            currentRound: phase.currentRound,
            players: phase.players.map(p => this.serializePlayer(p)),
            rounds: phase.rounds.map(r => this.serializeRound(r)),
            standings: phase.standings
        };
    }

    // Serialize player object
    serializePlayer(player) {
        return {
            id: player.id,
            name: player.name,
            lockedTable: player.lockedTable,
            joinedRound: player.joinedRound,
            active: player.active,
            dropped: player.dropped,
            droppedAfterRound: player.droppedAfterRound,
            stats: { ...player.stats }
        };
    }

    // Serialize round object
    serializeRound(round) {
        return {
            roundNumber: round.roundNumber,
            status: round.status,
            pairings: round.pairings.map(p => this.serializePairing(p)),
            timerState: { ...round.timerState }
        };
    }

    // Serialize pairing object
    serializePairing(pairing) {
        return {
            id: pairing.id,
            tableNumber: pairing.tableNumber,
            player1Id: pairing.player1?.id || null,
            player2Id: pairing.player2?.id || null,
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
            data.eliminationType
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

        phase.standings = data.standings;

        return phase;
    }

    // Deserialize player object
    deserializePlayer(data) {
        const player = new Player(data.name, data.lockedTable);
        player.id = data.id;
        player.joinedRound = data.joinedRound;
        player.active = data.active;
        player.dropped = data.dropped;
        player.droppedAfterRound = data.droppedAfterRound;
        player.stats = { ...data.stats };
        return player;
    }

    // Deserialize round object
    deserializeRound(data, playerMap) {
        const round = new Round(data.roundNumber);
        round.status = data.status;
        round.timerState = { ...data.timerState };
        round.pairings = data.pairings.map(pairingData =>
            this.deserializePairing(pairingData, playerMap)
        );
        return round;
    }

    // Deserialize pairing object
    deserializePairing(data, playerMap) {
        const player1 = data.player1Id ? playerMap.get(data.player1Id) : null;
        const player2 = data.player2Id ? playerMap.get(data.player2Id) : null;

        const pairing = new Pairing(data.tableNumber, player1, player2);
        pairing.id = data.id;
        pairing.locked = data.locked;
        pairing.result = { ...data.result };

        return pairing;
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
