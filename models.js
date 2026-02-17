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
    constructor(name, type, format, numberOfRounds, eliminationType = 'single', playerSelection = 'all') {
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
        // Calculate standings with tiebreakers
        const standings = this.players.map(player => {
            const stats = player.stats;
            const matchesPlayed = stats.matchWins + stats.matchLosses + stats.matchDraws;
            const gamesPlayed = stats.gameWins + stats.gameLosses;

            // Calculate match points (WotC standard: Win=3, Draw=1, Loss=0)
            const matchPoints = (stats.matchWins * 3) + (stats.matchDraws * 1);

            return {
                player: player,
                matchPoints: matchPoints, // Primary standings metric
                matchWins: stats.matchWins,
                matchLosses: stats.matchLosses,
                matchDraws: stats.matchDraws,
                gameWins: stats.gameWins,
                gameLosses: stats.gameLosses,
                matchWinPercentage: matchesPlayed > 0 ? (stats.matchWins + stats.matchDraws * 0.5) / matchesPlayed : 0,
                gameWinPercentage: gamesPlayed > 0 ? stats.gameWins / gamesPlayed : 0,
                opponentMatchWinPercentage: this.calculateOMWP(player),
                opponentGameWinPercentage: this.calculateOGWP(player)
            };
        });

        // Sort by tiebreakers (WotC standard)
        standings.sort((a, b) => {
            // 1. Match points (most important)
            if (a.matchPoints !== b.matchPoints) {
                return b.matchPoints - a.matchPoints;
            }
            // 2. Opponent match win percentage
            if (Math.abs(a.opponentMatchWinPercentage - b.opponentMatchWinPercentage) > 0.001) {
                return b.opponentMatchWinPercentage - a.opponentMatchWinPercentage;
            }
            // 3. Game win percentage
            if (Math.abs(a.gameWinPercentage - b.gameWinPercentage) > 0.001) {
                return b.gameWinPercentage - a.gameWinPercentage;
            }
            // 4. Opponent game win percentage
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
            const mwp = matchesPlayed > 0 ? (stats.matchWins + stats.matchDraws * 0.5) / matchesPlayed : 0;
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
                });
            }
        });

        return opponents;
    }
}

// Player Model
class Player {
    constructor(name, lockedTable = null) {
        this.id = generateId();
        this.name = name;
        this.lockedTable = lockedTable;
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
            gameLosses: 0
        };
    }

    updateStats(result) {
        // Update player stats based on match result
        this.stats.matchWins += result.matchWins || 0;
        this.stats.matchLosses += result.matchLosses || 0;
        this.stats.matchDraws += result.matchDraws || 0;
        this.stats.gameWins += result.gameWins || 0;
        this.stats.gameLosses += result.gameLosses || 0;
    }

    resetStats() {
        this.stats = {
            matchWins: 0,
            matchLosses: 0,
            matchDraws: 0,
            gameWins: 0,
            gameLosses: 0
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
        return this.pairings.every(p => p.result.confirmed);
    }

    startTimer() {
        this.timerState.running = true;
        this.timerState.startedAt = Date.now();
    }

    pauseTimer() {
        if (this.timerState.running) {
            this.timerState.running = false;
            // Remaining time is already updated by timer interval
        }
    }

    resumeTimer() {
        if (!this.timerState.running) {
            this.timerState.running = true;
            this.timerState.startedAt = Date.now();
        }
    }

    adjustTimer(seconds) {
        this.timerState.duration += seconds;
        this.timerState.remaining += seconds;
        if (this.timerState.remaining < 0) {
            this.timerState.remaining = 0;
        }
    }

    setTimer(seconds) {
        this.timerState.duration = seconds;
        this.timerState.remaining = seconds;
    }
}

// Pairing Model
class Pairing {
    constructor(tableNumber, player1, player2 = null) {
        this.id = generateId();
        this.tableNumber = tableNumber;
        this.player1 = player1;
        this.player2 = player2; // null for bye
        this.locked = false;
        this.result = {
            player1Games: 0,
            player2Games: 0,
            draws: 0,
            confirmed: false
        };
    }

    isBye() {
        return this.player1 === null || this.player2 === null;
    }

    confirmResult(player1Games, player2Games, draws) {
        this.result.player1Games = player1Games;
        this.result.player2Games = player2Games;
        this.result.draws = draws;
        this.result.confirmed = true;

        // Update player stats
        if (this.player1) {
            const matchResult = this.calculateMatchResult(player1Games, player2Games, draws, true);
            this.player1.updateStats(matchResult);
        }

        if (this.player2) {
            const matchResult = this.calculateMatchResult(player2Games, player1Games, draws, false);
            this.player2.updateStats(matchResult);
        }
    }

    calculateMatchResult(playerGames, opponentGames, draws, isPlayer1) {
        let matchWins = 0;
        let matchLosses = 0;
        let matchDraws = 0;

        // Determine match winner based on games won
        if (playerGames > opponentGames) {
            matchWins = 1;
        } else if (playerGames < opponentGames) {
            matchLosses = 1;
        } else {
            // Tie game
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

    editResult(player1Games, player2Games, draws) {
        // Reverse previous stats
        if (this.result.confirmed && this.player1) {
            const prevResult = this.calculateMatchResult(this.result.player1Games, this.result.player2Games, this.result.draws, true);
            this.player1.stats.matchWins -= prevResult.matchWins;
            this.player1.stats.matchLosses -= prevResult.matchLosses;
            this.player1.stats.matchDraws -= prevResult.matchDraws;
            this.player1.stats.gameWins -= prevResult.gameWins;
            this.player1.stats.gameLosses -= prevResult.gameLosses;
        }

        if (this.result.confirmed && this.player2) {
            const prevResult = this.calculateMatchResult(this.result.player2Games, this.result.player1Games, this.result.draws, false);
            this.player2.stats.matchWins -= prevResult.matchWins;
            this.player2.stats.matchLosses -= prevResult.matchLosses;
            this.player2.stats.matchDraws -= prevResult.matchDraws;
            this.player2.stats.gameWins -= prevResult.gameWins;
            this.player2.stats.gameLosses -= prevResult.gameLosses;
        }

        // Apply new result
        this.confirmResult(player1Games, player2Games, draws);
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
