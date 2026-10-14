// Tournament Controller - Pairing Algorithms

class PairingEngine {
    constructor(phase) {
        this.phase = phase;
        this.warnings = [];
    }

    // Generate pairings based on phase type
    generatePairings(round, lockedPairings = []) {
        this.warnings = [];

        switch (this.phase.type) {
            case 'swiss':
                return this.generateSwissPairings(round, lockedPairings);
            case 'roundrobin':
                return this.generateRoundRobinPairings(round, lockedPairings);
            case 'elimination':
                return this.generateEliminationPairings(round, lockedPairings);
            default:
                throw new Error(`Unknown phase type: ${this.phase.type}`);
        }
    }

    /**
     * Generates Swiss-style pairings for 1v1 matches.
     *
     * Round 1: Random pairings
     * Round 2+: Pairs players with similar records, avoiding rematches when possible
     *
     * Respects table locks for players with locked table assignments.
     * Handles odd player counts by giving the lowest-ranked player without a previous bye a bye.
     *
     * @param {Round} round - The round to generate pairings for
     * @param {Pairing[]} lockedPairings - Pairings that are manually locked and should not be regenerated
     * @returns {Pairing[]} Array of pairings sorted by table number
     *
     * @example
     * const engine = new PairingEngine(phase);
     * const pairings = engine.generateSwissPairings(round, []);
     */
    generateSwissPairings(round, lockedPairings = []) {
        const activePlayers = this.phase.getActivePlayers();

        if (activePlayers.length === 0) {
            return [];
        }

        // Process manually locked pairings from preview mode
        const lockedPlayerIds = new Set();
        const lockedTables = new Set();
        const pairings = [];

        lockedPairings.forEach(pairing => {
            pairings.push(pairing);
            lockedTables.add(pairing.tableNumber);
            if (pairing.player1) {
                if (lockedPlayerIds.has(pairing.player1.id)) {
                    console.error('DUPLICATE PLAYER IN LOCKED PAIRINGS:', pairing.player1.name);
                }
                lockedPlayerIds.add(pairing.player1.id);
            }
            if (pairing.player2) {
                if (lockedPlayerIds.has(pairing.player2.id)) {
                    console.error('DUPLICATE PLAYER IN LOCKED PAIRINGS:', pairing.player2.name);
                }
                lockedPlayerIds.add(pairing.player2.id);
            }
        });

        // Get players who need pairing (not locked in preview)
        const playersNeedingPairing = activePlayers.filter(p => !lockedPlayerIds.has(p.id));

        // STEP 1: Determine WHO plays whom (ignoring table locks)
        let orderedPlayers;

        if (round.roundNumber === 1) {
            // Round 1: Random pairings
            orderedPlayers = this.shuffleArray([...playersNeedingPairing]);
        } else {
            // Round 2+: Sort by standings, then pair similar records
            this.phase.updateStandings();
            orderedPlayers = [...playersNeedingPairing].sort((a, b) => {
                const standingA = this.phase.standings.find(s => s.player.id === a.id);
                const standingB = this.phase.standings.find(s => s.player.id === b.id);
                return this.phase.standings.indexOf(standingA) - this.phase.standings.indexOf(standingB);
            });
        }

        // Pair players (avoiding rematches when possible)
        const pairedPlayers = [];
        const usedPlayers = new Set();

        for (let i = 0; i < orderedPlayers.length; i++) {
            if (usedPlayers.has(orderedPlayers[i].id)) continue;

            const player1 = orderedPlayers[i];
            let player2 = null;

            // Find best opponent (avoid rematches if possible)
            if (round.roundNumber > 1) {
                const opponentIndex = this.findBestOpponent(player1, orderedPlayers.filter(p => !usedPlayers.has(p.id) && p.id !== player1.id));
                if (opponentIndex !== -1) {
                    player2 = orderedPlayers.filter(p => !usedPlayers.has(p.id) && p.id !== player1.id)[opponentIndex];
                }
            } else {
                // Round 1: Just pair with next available player
                player2 = orderedPlayers.find(p => !usedPlayers.has(p.id) && p.id !== player1.id);
            }

            if (player2) {
                pairedPlayers.push([player1, player2]);
                usedPlayers.add(player1.id);
                usedPlayers.add(player2.id);
            } else if (i === orderedPlayers.length - 1 || orderedPlayers.filter(p => !usedPlayers.has(p.id)).length === 1) {
                // Odd player out - gets a bye
                pairedPlayers.push([player1, null]);
                usedPlayers.add(player1.id);
            }
        }

        // STEP 2: Assign table numbers (respecting table locks)

        // First, identify all table locks from players in this round
        const playerTableLocks = new Set();
        pairedPlayers.forEach(([player1, player2]) => {
            if (player1.lockedTable !== null) {
                playerTableLocks.add(player1.lockedTable);
                lockedTables.add(player1.lockedTable);
            }
            if (player2 && player2.lockedTable !== null) {
                playerTableLocks.add(player2.lockedTable);
                lockedTables.add(player2.lockedTable);
            }
        });

        // Split pairings into locked and unlocked
        const lockedPairingsList = [];
        const unlockedPairingsList = [];

        pairedPlayers.forEach(([player1, player2]) => {
            if (player1.lockedTable !== null || (player2 && player2.lockedTable !== null)) {
                lockedPairingsList.push([player1, player2]);
            } else {
                unlockedPairingsList.push([player1, player2]);
            }
        });

        // Process LOCKED pairings first (including byes)
        lockedPairingsList.forEach(([player1, player2]) => {
            let assignedTable = null;

            if (player1.lockedTable !== null) {
                assignedTable = player1.lockedTable;
            } else if (player2?.lockedTable !== null) {
                assignedTable = player2.lockedTable;
            }

            const pairing = new Pairing(assignedTable, player1, player2);

            // Auto-confirm byes
            if (player2 === null) {
                pairing.confirmResult(1, 0, 0);
            }

            pairings.push(pairing);
        });

        // Process UNLOCKED pairings, skipping over locked tables
        let nextTableNum = 1;
        unlockedPairingsList.forEach(([player1, player2]) => {
            // Find next available table (skip locked tables)
            while (lockedTables.has(nextTableNum)) {
                nextTableNum++;
            }

            const assignedTable = nextTableNum;
            nextTableNum++;

            const pairing = new Pairing(assignedTable, player1, player2);

            // Auto-confirm byes
            if (player2 === null) {
                pairing.confirmResult(1, 0, 0);
            }

            pairings.push(pairing);
            lockedTables.add(assignedTable);
        });

        // Sort pairings by table number
        pairings.sort((a, b) => a.tableNumber - b.tableNumber);

        return pairings;
    }

    // Shuffle array (Fisher-Yates algorithm)
    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    // Find best opponent for a player (avoid rematches)
    findBestOpponent(player, candidates) {
        const previousOpponents = new Set(
            this.phase.getOpponents(player).map(opp => opp.id)
        );

        // First try to find someone they haven't played
        for (let i = 0; i < candidates.length; i++) {
            if (!previousOpponents.has(candidates[i].id)) {
                return i;
            }
        }

        // If everyone is a rematch, just return the first
        return candidates.length > 0 ? 0 : -1;
    }

    // Select player for bye (lowest ranked without previous bye if possible)
    selectByePlayer(players) {
        // Try to find player who hasn't had a bye
        for (let i = players.length - 1; i >= 0; i--) {
            const player = players[i];
            const hadBye = this.phase.rounds.some(round =>
                round.pairings.some(pairing =>
                    pairing.isBye() &&
                    (pairing.player1?.id === player.id || pairing.player2?.id === player.id)
                )
            );

            if (!hadBye) {
                return player;
            }
        }

        // All players have had byes, give to lowest ranked
        return players[players.length - 1];
    }

    // Round Robin Pairing Algorithm
    generateRoundRobinPairings(round, lockedPairings = []) {
        const activePlayers = this.phase.getActivePlayers();
        const numPlayers = activePlayers.length;

        if (numPlayers < 2) {
            return [];
        }

        // Use Round Robin rotation algorithm
        const pairings = [];
        const roundNum = round.roundNumber - 1; // 0-indexed

        // If odd number of players, add a "bye" placeholder
        let players = [...activePlayers];
        let hasByeRound = false;
        if (numPlayers % 2 === 1) {
            players.push(null); // null represents bye
            hasByeRound = true;
        }

        const numRounds = players.length - 1;
        const halfSize = players.length / 2;

        // Generate pairings for this round
        const rotatedPlayers = this.rotatePlayersForRound(players, roundNum);

        let tableNum = 1;
        for (let i = 0; i < halfSize; i++) {
            const player1 = rotatedPlayers[i];
            const player2 = rotatedPlayers[players.length - 1 - i];

            // Skip if either player is the bye placeholder
            if (player1 === null || player2 === null) {
                const actualPlayer = player1 || player2;
                const pairing = new Pairing(tableNum, actualPlayer, null);
                pairing.confirmResult(1, 0, 0); // Auto-confirm bye
                pairings.push(pairing);
            } else {
                // Check for table locks
                let assignedTable = tableNum;
                if (player1.lockedTable !== null) {
                    assignedTable = player1.lockedTable;
                } else if (player2.lockedTable !== null) {
                    assignedTable = player2.lockedTable;
                }

                const pairing = new Pairing(assignedTable, player1, player2);
                pairings.push(pairing);
            }

            tableNum++;
        }

        pairings.sort((a, b) => a.tableNumber - b.tableNumber);
        return pairings;
    }

    // Rotate players for round robin round
    rotatePlayersForRound(players, roundNum) {
        // Round Robin rotation: fix first player, rotate others
        if (players.length < 2) return players;

        const fixed = players[0];
        const rotating = players.slice(1);

        // Rotate n times for round n
        for (let i = 0; i < roundNum; i++) {
            rotating.unshift(rotating.pop());
        }

        return [fixed, ...rotating];
    }

    // Elimination Bracket Pairing Algorithm
    generateEliminationPairings(round, lockedPairings = []) {
        const activePlayers = this.phase.getActivePlayers();

        if (round.roundNumber === 1) {
            // First round: seed players
            return this.seedEliminationBracket(activePlayers);
        } else {
            // Subsequent rounds: pair winners
            return this.pairEliminationWinners(round);
        }
    }

    // Seed players for elimination bracket
    seedEliminationBracket(players) {
        // Sort by seeding (use standings from previous phase or current stats)
        const seededPlayers = [...players].sort((a, b) => {
            const standingA = this.phase.standings.find(s => s.player.id === a.id);
            const standingB = this.phase.standings.find(s => s.player.id === b.id);
            return this.phase.standings.indexOf(standingA) - this.phase.standings.indexOf(standingB);
        });

        const pairings = [];
        const numPlayers = seededPlayers.length;
        const numPairs = Math.ceil(numPlayers / 2);

        // Standard bracket seeding: 1v8, 2v7, 3v6, 4v5, etc.
        for (let i = 0; i < numPairs; i++) {
            const player1 = seededPlayers[i];
            const player2Index = numPlayers - 1 - i;
            const player2 = player2Index > i ? seededPlayers[player2Index] : null;

            let tableNum = i + 1;
            if (player1?.lockedTable !== null) {
                tableNum = player1.lockedTable;
            } else if (player2?.lockedTable !== null) {
                tableNum = player2.lockedTable;
            }

            const pairing = new Pairing(tableNum, player1, player2);

            // Auto-confirm byes
            if (player2 === null) {
                pairing.confirmResult(1, 0, 0);
            }

            pairings.push(pairing);
        }

        return pairings;
    }

    // Pair winners from previous round in elimination
    pairEliminationWinners(round) {
        const previousRound = this.phase.rounds[round.roundNumber - 2];
        if (!previousRound) return [];

        const winners = [];

        previousRound.pairings.forEach(pairing => {
            if (!pairing.result.confirmed) return;

            const p1Games = pairing.result.player1Games;
            const p2Games = pairing.result.player2Games;

            if (p1Games > p2Games && pairing.player1) {
                winners.push(pairing.player1);
            } else if (p2Games > p1Games && pairing.player2) {
                winners.push(pairing.player2);
            } else if (pairing.isBye() && pairing.player1) {
                winners.push(pairing.player1);
            }
        });

        // Pair winners sequentially
        const pairings = [];
        for (let i = 0; i < winners.length; i += 2) {
            const player1 = winners[i];
            const player2 = i + 1 < winners.length ? winners[i + 1] : null;

            let tableNum = Math.floor(i / 2) + 1;
            if (player1.lockedTable !== null) {
                tableNum = player1.lockedTable;
            } else if (player2?.lockedTable !== null) {
                tableNum = player2.lockedTable;
            }

            const pairing = new Pairing(tableNum, player1, player2);

            if (player2 === null) {
                pairing.confirmResult(1, 0, 0);
            }

            pairings.push(pairing);
        }

        return pairings;
    }

    // Get pairing warnings
    getWarnings() {
        return this.warnings;
    }

    // Validate pairings
    validatePairings(pairings) {
        const warnings = [];
        const playersSeen = new Set();
        const tablesSeen = new Set();

        pairings.forEach(pairing => {
            // Check for duplicate tables
            if (tablesSeen.has(pairing.tableNumber)) {
                warnings.push(`Duplicate table number: ${pairing.tableNumber}`);
            }
            tablesSeen.add(pairing.tableNumber);

            // Check for duplicate players
            if (pairing.player1) {
                if (playersSeen.has(pairing.player1.id)) {
                    warnings.push(`CRITICAL ERROR: Player ${pairing.player1.name} appears in multiple pairings!`);
                    console.error('DUPLICATE PLAYER:', pairing.player1.name, pairing.player1.id);
                }
                playersSeen.add(pairing.player1.id);
            }

            if (pairing.player2) {
                if (playersSeen.has(pairing.player2.id)) {
                    warnings.push(`CRITICAL ERROR: Player ${pairing.player2.name} appears in multiple pairings!`);
                    console.error('DUPLICATE PLAYER:', pairing.player2.name, pairing.player2.id);
                }
                playersSeen.add(pairing.player2.id);
            }

            // Check for self-pairing
            if (pairing.player1 && pairing.player2 && pairing.player1.id === pairing.player2.id) {
                warnings.push(`Player ${pairing.player1.name} paired with themselves at table ${pairing.tableNumber}`);
            }
        });

        // Check if all active players are accounted for
        const activePlayers = this.phase.getActivePlayers();
        const missingPlayers = activePlayers.filter(p => !playersSeen.has(p.id));
        if (missingPlayers.length > 0) {
            missingPlayers.forEach(p => {
                warnings.push(`CRITICAL ERROR: Player ${p.name} is missing from pairings!`);
                console.error('MISSING PLAYER:', p.name, p.id);
            });
        }

        return warnings;
    }
}
