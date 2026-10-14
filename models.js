// Tournament Controller - Data Models

// Utility function to generate unique IDs
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Tournament Model
class Tournament {
    constructor(name) {
        this.id = generateId();
        this.name = name;
        this.createdAt = new Date().toISOString();
        this.currentPhaseIndex = 0;
        this.phases = [];
    }

    addPhase(phase) {
        this.phases.push(phase);
    }

    getCurrentPhase() {
        return this.phases[this.currentPhaseIndex];
    }

    nextPhase() {
        if (this.currentPhaseIndex < this.phases.length - 1) {
            this.currentPhaseIndex++;
            return this.getCurrentPhase();
        }
        return null;
    }
}

// Phase Model
class Phase {
    constructor(name, type, format, numberOfRounds, eliminationType = 'single', playerSelection = 'all', podConfig = null, roundTimerDuration = 50) {
        this.id = generateId();
        this.name = name;
        this.type = type; // 'swiss', 'roundrobin', 'elimination'
        this.format = format; // 'bo1', 'bo3', 'bo5'
        this.eliminationType = eliminationType; // 'single', 'double'
        this.numberOfRounds = numberOfRounds;
        this.currentRound = 0;
        this.rounds = [];
        this.players = [];
        this.standings = [];
        this.playerSelection = playerSelection; // 'all', 'top2', 'top4', 'top6', 'top8', 'top16', 'manual'
        this.roundTimerDuration = roundTimerDuration; // Default timer duration in minutes

        // Pod configuration for multiplayer tournaments
        this.podConfig = podConfig || {
            minSize: 3,
            maxSize: 5,
            preferredSize: 4,
            pointsPerPlacement: {
                1: 3,  // 1st place
                2: 1,  // 2nd place
                3: 1,  // 3rd place
                4: 0,  // 4th place
                5: 0,  // 5th place (if using larger pods)
                6: 0,
                7: 0,
                8: 0,
                9: 0,
                10: 0
            }
        };

        // Player groups - players who should always be in the same pod
        this.playerGroups = []; // Array of { id: string, name: string, playerIds: [] }

        // Skill categories - custom skill levels for players
        this.skillCategories = []; // Array of { id: string, name: string, color: string }
    }

    addPlayer(player) {
        this.players.push(player);
        this.updateStandings();
    }

    removePlayer(playerId) {
        this.players = this.players.filter(p => p.id !== playerId);
        this.updateStandings();
    }

    getPlayer(playerId) {
        return this.players.find(p => p.id === playerId);
    }

    getActivePlayers() {
        return this.players.filter(p => p.active && !p.dropped);
    }

    getDroppedPlayers() {
        return this.players.filter(p => p.dropped);
    }

    dropPlayer(playerId, phaseNumber) {
        const player = this.getPlayer(playerId);
        if (player) {
            player.dropped = true;
            player.active = false;
            player.droppedAfterRound = this.currentRound;
            player.droppedAfterPhase = phaseNumber;
        }
    }

    readdPlayer(playerId) {
        const player = this.getPlayer(playerId);
        if (player && player.dropped) {
            player.dropped = false;
            player.active = true;
            // Keep the droppedAfterRound and droppedAfterPhase for historical record
        }
    }

    isComplete() {
        const round = this.getCurrentRound();
        if (!round || round.status !== 'completed') return false;
        return this.type === 'elimination'
            ? TournamentRules.contenders(this).length <= 1
            : this.currentRound >= this.numberOfRounds;
    }

    startNextRound() {
        const round = new Round(this.currentRound + 1);
        this.rounds.push(round);
        this.currentRound++;
        return round;
    }

    getCurrentRound() {
        return this.rounds[this.currentRound - 1];
    }

    updateStandings() {
        ResultService.rebuild(this);
        // Calculate standings with tiebreakers
        const standings = this.players.map(player => {
            const stats = player.stats;
            const matchesPlayed = stats.matchWins + stats.matchLosses + stats.matchDraws;
            const gamesPlayed = stats.gameWins + stats.gameLosses + (stats.gameDraws || 0);

            // Calculate match points (WotC standard: Win=3, Draw=1, Loss=0)
            const matchPoints = (stats.matchWins * 3) + (stats.matchDraws * 1);

            return {
                player: player,
                matchPoints: matchPoints,
                points: stats.points || 0, // For multiplayer placement scoring
                battlePoints: stats.battlePoints || 0, // For Warhammer tiebreaker
                matchWins: stats.matchWins,
                matchLosses: stats.matchLosses,
                matchDraws: stats.matchDraws,
                gameWins: stats.gameWins,
                gameLosses: stats.gameLosses,
                matchWinPercentage: matchesPlayed > 0 ? (stats.matchWins * 3 + stats.matchDraws) / (3 * matchesPlayed) : 0,
                gameWinPercentage: gamesPlayed > 0 ? (3 * stats.gameWins + (stats.gameDraws || 0)) / (3 * gamesPlayed) : 0,
                opponentMatchWinPercentage: this.calculateOMWP(player),
                opponentGameWinPercentage: this.calculateOGWP(player)
            };
        });

        // Sort by tiebreakers - prioritize points for multiplayer
        standings.sort((a, b) => {
            if (this.type === 'elimination') {
                const rank = TournamentRules.compareElimination(this, a.player, b.player);
                if (rank) return rank;
            }
            if (a.points !== b.points) return b.points - a.points;
            // 1b. Battle points (for Warhammer tiebreaker) - only if either player has battle points
            if (a.battlePoints > 0 || b.battlePoints > 0) {
                if (a.battlePoints !== b.battlePoints) {
                    return b.battlePoints - a.battlePoints;
                }
            }
            // 2. Match wins (secondary)
            if (a.matchWins !== b.matchWins) {
                return b.matchWins - a.matchWins;
            }
            // 3. Opponent match win percentage
            if (Math.abs(a.opponentMatchWinPercentage - b.opponentMatchWinPercentage) > 0.001) {
                return b.opponentMatchWinPercentage - a.opponentMatchWinPercentage;
            }
            // 4. Game win percentage (not as relevant for multiplayer)
            if (Math.abs(a.gameWinPercentage - b.gameWinPercentage) > 0.001) {
                return b.gameWinPercentage - a.gameWinPercentage;
            }
            // 5. Opponent game win percentage
            return b.opponentGameWinPercentage - a.opponentGameWinPercentage;
        });

        this.standings = standings;
        return standings;
    }

    calculateOMWP(player) {
        // Calculate opponent match win percentage
        const opponents = this.getOpponents(player);
        if (opponents.length === 0) return 0;

        const totalOMWP = opponents.reduce((sum, opp) => {
            const stats = opp.stats;
            const matchesPlayed = stats.matchWins + stats.matchLosses + stats.matchDraws;
            const mwp = matchesPlayed > 0 ? (stats.matchWins * 3 + stats.matchDraws) / (3 * matchesPlayed) : 0;
            // Minimum 33% for OMW calculation
            return sum + Math.max(mwp, 0.33);
        }, 0);

        return totalOMWP / opponents.length;
    }

    calculateOGWP(player) {
        // Calculate opponent game win percentage
        const opponents = this.getOpponents(player);
        if (opponents.length === 0) return 0;

        const totalOGWP = opponents.reduce((sum, opp) => {
            const stats = opp.stats;
            const gamesPlayed = stats.gameWins + stats.gameLosses;
            const gwp = gamesPlayed > 0 ? stats.gameWins / gamesPlayed : 0;
            return sum + Math.max(gwp, 0.33);
        }, 0);

        return totalOGWP / opponents.length;
    }

    getOpponents(player) {
        // Get all opponents this player has faced
        const opponents = [];
        const opponentIds = new Set();

        this.rounds.forEach(round => {
            if (round.status === 'completed') {
                round.pairings.forEach(pairing => {
                    if (pairing.result.confirmed) {
                        // Check if this pairing/pod includes the player
                        const isInPairing = pairing.players?.some(p => p.id === player.id) ||
                                          pairing.player1?.id === player.id ||
                                          pairing.player2?.id === player.id;

                        if (isInPairing) {
                            // Add all other players in this pod as opponents
                            if (pairing.players) {
                                // Multiplayer pod format
                                pairing.players.forEach(p => {
                                    if (p.id !== player.id && !opponentIds.has(p.id)) {
                                        opponents.push(p);
                                        opponentIds.add(p.id);
                                    }
                                });
                            } else {
                                // 1v1 pairing format
                                if (pairing.player1?.id === player.id && pairing.player2) {
                                    if (!opponentIds.has(pairing.player2.id)) {
                                        opponents.push(pairing.player2);
                                        opponentIds.add(pairing.player2.id);
                                    }
                                } else if (pairing.player2?.id === player.id && pairing.player1) {
                                    if (!opponentIds.has(pairing.player1.id)) {
                                        opponents.push(pairing.player1);
                                        opponentIds.add(pairing.player1.id);
                                    }
                                }
                            }
                        }
                    }
                });
            }
        });

        return opponents;
    }

    // Player group management
    addPlayerGroup(name, playerIds) {
        const group = {
            id: generateId(),
            name: name,
            playerIds: playerIds
        };
        this.playerGroups.push(group);
        return group;
    }

    removePlayerGroup(groupId) {
        this.playerGroups = this.playerGroups.filter(g => g.id !== groupId);
    }

    getPlayerGroup(playerId) {
        // Returns the group this player belongs to, or null
        return this.playerGroups.find(g => g.playerIds.includes(playerId));
    }

    updatePlayerGroup(groupId, name, playerIds) {
        const group = this.playerGroups.find(g => g.id === groupId);
        if (group) {
            group.name = name;
            group.playerIds = playerIds;
        }
    }

    // Skill category management
    addSkillCategory(name, color) {
        const category = {
            id: generateId(),
            name: name,
            color: color || '#6b7280'
        };
        this.skillCategories.push(category);
        return category;
    }

    removeSkillCategory(categoryId) {
        // Remove category
        this.skillCategories = this.skillCategories.filter(c => c.id !== categoryId);

        // Clear this category from any players who have it
        this.players.forEach(player => {
            if (player.skillCategory === categoryId) {
                player.skillCategory = null;
            }
        });
    }

    getSkillCategory(categoryId) {
        return this.skillCategories.find(c => c.id === categoryId);
    }

    updateSkillCategory(categoryId, name, color) {
        const category = this.skillCategories.find(c => c.id === categoryId);
        if (category) {
            category.name = name;
            category.color = color;
        }
    }
}

// Player Model
class Player {
    constructor(name, lockedTable = null, skillCategory = null) {
        this.id = generateId();
        this.name = name;
        this.lockedTable = lockedTable;
        this.skillCategory = skillCategory; // 'beginner', 'intermediate', 'competitive', or null
        this.joinedRound = 1;
        this.active = true;
        this.dropped = false;
        this.droppedAfterRound = null;
        this.droppedAfterPhase = null;

        this.stats = {
            matchWins: 0,
            matchLosses: 0,
            matchDraws: 0,
            gameWins: 0,
            gameLosses: 0,
            gameDraws: 0,
            points: 0,  // For multiplayer placement scoring
            battlePoints: 0  // For Warhammer scoring
        };
    }

    updateStats(result) {
        this.stats.matchWins += result.matchWins || 0;
        this.stats.matchLosses += result.matchLosses || 0;
        this.stats.matchDraws += result.matchDraws || 0;
        this.stats.gameWins += result.gameWins || 0;
        this.stats.gameLosses += result.gameLosses || 0;
        this.stats.gameDraws = (this.stats.gameDraws || 0) + (result.gameDraws || 0);
        this.stats.points = (this.stats.points || 0) + (result.points || 0);
        this.stats.battlePoints = (this.stats.battlePoints || 0) + (result.battlePoints || 0);
    }

    resetStats() {
        this.stats = {
            matchWins: 0,
            matchLosses: 0,
            matchDraws: 0,
            gameWins: 0,
            gameLosses: 0,
            gameDraws: 0,
            points: 0,
            battlePoints: 0
        };
    }
}

// Round Model
class Round {
    constructor(roundNumber) {
        this.roundNumber = roundNumber;
        this.status = 'pending'; // 'pending', 'preview', 'active', 'completed'
        this.pairings = [];
        this.timerState = {
            duration: 50 * 60, // Default 50 minutes in seconds
            remaining: 50 * 60,
            running: false,
            startedAt: null
        };
    }

    addPairing(pairing) {
        this.pairings.push(pairing);
    }

    getPairing(pairingId) {
        return this.pairings.find(p => p.id === pairingId);
    }

    allResultsConfirmed() {
        return this.pairings.length > 0 && this.pairings.every(p => p.result.confirmed);
    }

    startTimer() {
        this.timerState.duration = this.timerState.remaining;
        this.timerState.running = true;
        this.timerState.startedAt = Date.now();
    }

    pauseTimer() {
        if (this.timerState.running) {
            this.updateTimer();
            this.timerState.running = false;
            // Remaining time is already updated by timer interval
        }
    }

    resumeTimer() {
        if (!this.timerState.running) {
            // Update duration to match remaining time so timer continues from where it was paused
            this.timerState.duration = this.timerState.remaining;
            this.timerState.running = true;
            this.timerState.startedAt = Date.now();
        }
    }

    updateTimer() {
        if (this.timerState.running) {
            this.timerState.remaining = this.timerState.duration -
                Math.max(0, Math.floor((Date.now() - this.timerState.startedAt) / 1000));
        }
        return this.timerState.remaining;
    }

    adjustTimer(seconds) {
        this.updateTimer();
        this.setTimer(this.timerState.remaining + seconds);
    }

    setTimer(seconds) {
        this.timerState.duration = seconds;
        this.timerState.remaining = seconds;
        if (this.timerState.running) this.timerState.startedAt = Date.now();
    }

}

// Pod Model (for multiplayer pods)
class Pod {
    constructor(podNumber, players = []) {
        this.id = generateId();
        this.podNumber = players.length === 1 ? null : podNumber;
        this.players = players; // Array of 3-5 players
        this.locked = false;
        this.result = {
            placements: {}, // { playerId: placement } e.g., { "abc123": 1, "def456": 2 }
            confirmed: false
        };
    }

    isBye() {
        return this.players.length === 1;
    }

    addPlayer(player) {
        this.players.push(player);
    }

    removePlayer(playerId) {
        this.players = this.players.filter(p => p.id !== playerId);
    }

    confirmResult(placements, pointsPerPlacement, drawPoints = 1) {
        this.result = { placements: { ...placements }, confirmed: true, scoringMode: 'placement',
            pointsPerPlacement: { ...pointsPerPlacement }, drawPoints };
    }

    calculateMatchResultFromPlacement(placement, totalPlayers) {
        // For Commander-style scoring:
        // 1st place = win
        // Last place = loss
        // Middle placements = draw

        let matchWins = 0;
        let matchLosses = 0;
        let matchDraws = 0;

        if (placement === 1) {
            matchWins = 1;
        } else if (placement === totalPlayers) {
            matchLosses = 1;
        } else {
            matchDraws = 1;
        }

        return {
            matchWins,
            matchLosses,
            matchDraws,
            gameWins: 0, // Not applicable for multiplayer
            gameLosses: 0
        };
    }

    editResult(placements, pointsPerPlacement, drawPoints = 1) {
        this.confirmResult(placements, pointsPerPlacement, drawPoints);
    }

}

// Keep Pairing class for backwards compatibility (optional)
class Pairing extends Pod {
    constructor(tableNumber, player1, player2 = null) {
        super(tableNumber, player2 === null ? [player1] : [player1, player2]);
        this.player1 = player1;
        this.player2 = player2;
    }
}

// Validation Functions
const Validators = {
    validateTournamentName(name) {
        if (!name || name.trim().length === 0) {
            return { valid: false, error: 'Tournament name is required' };
        }
        if (name.length > 100) {
            return { valid: false, error: 'Tournament name must be 100 characters or less' };
        }
        return { valid: true };
    },

    validatePhaseName(name) {
        if (!name || name.trim().length === 0) {
            return { valid: false, error: 'Phase name is required' };
        }
        if (name.length > 50) {
            return { valid: false, error: 'Phase name must be 50 characters or less' };
        }
        return { valid: true };
    },

    validatePlayerName(name) {
        if (!name || name.trim().length === 0) {
            return { valid: false, error: 'Player name is required' };
        }
        if (name.length > 50) {
            return { valid: false, error: 'Player name must be 50 characters or less' };
        }
        return { valid: true };
    },

    validateTableNumber(tableNum, maxTables) {
        const num = parseInt(tableNum);
        if (isNaN(num) || num < 1) {
            return { valid: false, error: 'Table number must be at least 1' };
        }
        if (maxTables && num > maxTables) {
            return { valid: false, error: `Table number cannot exceed ${maxTables}` };
        }
        return { valid: true };
    },

    validateMatchResult(format, player1Games, player2Games, draws) {
        const p1 = parseInt(player1Games) || 0;
        const p2 = parseInt(player2Games) || 0;
        const d = parseInt(draws) || 0;

        if (p1 < 0 || p2 < 0 || d < 0) {
            return { valid: false, error: 'Game counts cannot be negative' };
        }

        // Determine max games based on format
        let maxGames;
        if (format === 'bo1') maxGames = 1;
        else if (format === 'bo3') maxGames = 3;
        else if (format === 'bo5') maxGames = 5;

        const totalGames = p1 + p2 + d;
        if (totalGames > maxGames) {
            return { valid: false, error: `Total games cannot exceed ${maxGames} for ${format.toUpperCase()}` };
        }

        return { valid: true };
    }
};
