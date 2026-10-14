// Multiplayer Pod Pairing Engine

class PodPairingEngine {
    constructor(phase) {
        this.phase = phase;
        this.warnings = [];
        this.podConfig = phase.podConfig || { minSize: 3, maxSize: 4, preferredSize: 4 };
    }

    /**
     * Generates pod assignments for multiplayer matches (3-4 players per pod).
     *
     * Round 1: Random pod assignment
     * Round 2+: Swiss-style based on standings, respecting skill distribution settings
     *
     * Respects player groups (players that must be in the same pod).
     * Handles odd player counts by creating byes or smaller pods as needed.
     *
     * Skill distribution modes:
     * - 'none': No skill balancing
     * - 'balance': Mix skill levels evenly across pods (snake draft)
     * - 'group': Keep same skill levels together
     *
     * @param {Round} round - The round to generate pods for
     * @param {Pod[]} lockedPods - Pods that are manually locked and should not be regenerated
     * @returns {Pod[]} Array of pods with player assignments
     *
     * @example
     * const engine = new PodPairingEngine(phase);
     * const pods = engine.generatePods(round, []);
     */
    generatePods(round, lockedPods = []) {
        this.warnings = [];
        TournamentRules.validateConfig(this.phase);
        if (this.phase.type !== 'swiss') {
            const pods = this.phase.type === 'roundrobin'
                ? TournamentRules.roundRobin(this.phase, round)
                : TournamentRules.elimination(this.phase, round);
            pods.filter(pod => pod.isBye()).forEach(pod => ResultService.bye(pod, this.phase));
            return TournamentRules.assignNumbers(pods, lockedPods);
        }
        const activePlayers = this.phase.getActivePlayers();
        const grouped = new Set();
        (this.phase.playerGroups || []).forEach(group => {
            group.playerIds.forEach(id => {
                if (grouped.has(id)) throw new Error('A player belongs to more than one group. Correct the groups before generating pods.');
                grouped.add(id);
            });
            if (group.playerIds.filter(id => activePlayers.some(player => player.id === id)).length > this.podConfig.maxSize) {
                throw new Error('A player group exceeds the maximum pod size.');
            }
        });

        console.log('PodPairingEngine: Active players count =', activePlayers.length);

        if (activePlayers.length === 0) {
            console.warn('PodPairingEngine: No active players found!');
            this.warnings.push('No active players to create pods. Please add players first.');
            return [];
        }

        // Process locked pods from preview mode
        const lockedPlayerIds = new Set();
        const pods = [];

        lockedPods.forEach(pod => {
            pods.push(pod);
            pod.players.forEach(player => {
                lockedPlayerIds.add(player.id);
            });
        });

        // Get players who need pod assignment
        const playersNeedingPods = activePlayers.filter(p => !lockedPlayerIds.has(p.id));

        if (playersNeedingPods.length === 0) {
            return TournamentRules.assignNumbers(pods, lockedPods);
        }

        if (this.podConfig.maxSize === 2 && !(this.phase.playerGroups || []).length &&
            (this.podConfig.skillDistributionMode || 'none') === 'none') {
            const generated = round.roundNumber === 1
                ? TournamentRules.swissPairs(this.phase, this.shuffleArray([...playersNeedingPods]), round)
                : TournamentRules.swissPairs(this.phase, playersNeedingPods, round);
            const all = pods.concat(generated);
            all.filter(pod => pod.isBye()).forEach(pod => ResultService.bye(pod, this.phase));
            return TournamentRules.assignNumbers(all, lockedPods);
        }

        for (const group of this.phase.playerGroups || []) {
            if (group.playerIds.some(id => lockedPlayerIds.has(id)) && group.playerIds.some(id =>
                playersNeedingPods.some(player => player.id === id))) {
                throw new Error('Unlock the pod containing part of a player group before regenerating.');
            }
        }
        // Determine pod strategy based on round number
        let podAssignments;
        if (round.roundNumber === 1) {
            // Round 1: Random pods
            podAssignments = this.generateRandomPods(playersNeedingPods);
        } else {
            // Swiss-style: group by standings
            podAssignments = this.generateSwissPods(playersNeedingPods);
        }

        // Create Pod objects
        let podNumber = pods.length + 1;
        podAssignments.forEach(playerGroup => {
            const pod = new Pod(podNumber, playerGroup);

            // Auto-confirm byes
            if (pod.isBye()) {
                ResultService.bye(pod, this.phase);
            }

            pods.push(pod);
            podNumber++;
        });

        return TournamentRules.assignNumbers(pods, lockedPods);
    }

    // Generate random pods for Round 1
    generateRandomPods(players) {
        const shuffled = this.shuffleArray([...players]);
        return this.distributePlayersWithGroups(shuffled);
    }

    // Generate pods based on standings (Swiss-style)
    generateSwissPods(players) {
        const skillDistributionMode = this.podConfig.skillDistributionMode || 'none';

        // For balance mode, we need to sort within skill categories and then distribute
        if (skillDistributionMode === 'balance') {
            return this.distributePlayersBalancedSwiss(players);
        }

        // Sort players by points/record
        const sortedPlayers = [...players].sort((a, b) => {
            const pointsA = a.stats.points || 0;
            const pointsB = b.stats.points || 0;

            if (pointsA !== pointsB) {
                return pointsB - pointsA; // Higher points first
            }

            // Tiebreaker: match wins
            return (b.stats.matchWins || 0) - (a.stats.matchWins || 0);
        });

        return this.distributePlayersWithGroups(sortedPlayers);
    }

    // Distribute players into pods respecting player groups
    distributePlayersWithGroups(players) {
        const playerGroups = this.phase.playerGroups || [];

        // If no groups, use normal distribution
        if (playerGroups.length === 0) {
            return this.distributePlayers(players);
        }

        // Separate grouped and non-grouped players
        const groupedPlayerIds = new Set();
        const groups = [];

        playerGroups.forEach(group => {
            const groupPlayers = [];
            group.playerIds.forEach(playerId => {
                const player = players.find(p => p.id === playerId);
                if (player) {
                    groupPlayers.push(player);
                    groupedPlayerIds.add(playerId);
                }
            });
            if (groupPlayers.length > 0) {
                groups.push({
                    name: group.name,
                    players: groupPlayers
                });
            }
        });

        const nonGroupedPlayers = players.filter(p => !groupedPlayerIds.has(p.id));

        // Validate group sizes
        const max = this.podConfig.maxSize;
        groups.forEach(group => {
            if (group.players.length > max) {
                this.warnings.push(`Player group "${group.name}" has ${group.players.length} players, which exceeds max pod size of ${max}`);
            }
        });

        // Build pods starting with groups
        const pods = [];

        // Add each group as a pod base
        groups.forEach(group => {
            pods.push([...group.players]);
        });

        // Now distribute non-grouped players
        // Try to fill existing pods first (if they're not full)
        const preferred = this.podConfig.preferredSize;
        const min = this.podConfig.minSize;

        nonGroupedPlayers.forEach(player => {
            // Find a pod that can accommodate this player
            let placed = false;
            for (let pod of pods) {
                if (pod.length < max) {
                    pod.push(player);
                    placed = true;
                    break;
                }
            }

            // If no existing pod can fit, start a new one
            if (!placed) {
                pods.push([player]);
            }
        });

        // Now validate and adjust pod sizes if needed
        // This is a simple approach - more sophisticated logic could be added
        return pods;
    }

    // Distribute players into pods of appropriate sizes
    distributePlayers(players) {
        const mode = this.podConfig.skillDistributionMode || 'none';
        if (mode === 'balance') return this.distributePlayersBalanced(players);
        if (mode === 'group') return this.distributePlayersGrouped(players);
        return this.distributePlayersSimple(players);
    }

    distributePlayersBalanced(players) {
        const sizes = TournamentRules.podSizes(players.length, this.podConfig);
        const pods = sizes.map(() => []);
        const bySkill = new Map();
        players.forEach(player => {
            const category = player.skillCategory || '';
            if (!bySkill.has(category)) bySkill.set(category, []);
            bySkill.get(category).push(player);
        });
        bySkill.forEach(group => {
            const counts = pods.map(() => 0);
            group.forEach(player => {
                const candidates = pods.map((pod, index) => index).filter(index => pods[index].length < sizes[index]);
                candidates.sort((a, b) => counts[a] - counts[b] || pods[a].length / sizes[a] - pods[b].length / sizes[b]);
                const index = candidates[0];
                pods[index].push(player); counts[index]++;
            });
        });
        return pods;
    }

    distributePlayersBalancedSwiss(players) {
        const sorted = [...players].sort((a, b) => (b.stats.points || 0) - (a.stats.points || 0));
        return this.distributePlayersBalanced(sorted);
    }

    distributePlayersGrouped(players) {
        // Group players by skill category ID
        const bySkill = new Map();
        const uncategorized = [];

        players.forEach(player => {
            if (player.skillCategory) {
                if (!bySkill.has(player.skillCategory)) {
                    bySkill.set(player.skillCategory, []);
                }
                bySkill.get(player.skillCategory).push(player);
            } else {
                uncategorized.push(player);
            }
        });

        const allPods = [];

        // Create pods for each skill level separately
        bySkill.forEach((playersInCategory) => {
            if (playersInCategory.length > 0) {
                // Use regular distribution for this skill group
                const skillPods = this.distributePlayersSimple(playersInCategory);
                allPods.push(...skillPods);
            }
        });

        // Distribute uncategorized players at the end
        if (uncategorized.length > 0) {
            const uncategorizedPods = this.distributePlayersSimple(uncategorized);
            allPods.push(...uncategorizedPods);
        }

        return allPods;
    }

    // Simple distribution without skill balancing
    distributePlayersSimple(players) {
        const sizes = TournamentRules.podSizes(players.length, this.podConfig);
        let index = 0;
        return sizes.map(size => {
            const group = players.slice(index, index + size);
            index += size;
            return group;
        });
    }

    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    // Validate pods
    validatePods(pods) {
        const warnings = [];
        const seenPlayerIds = new Set();
        const numbers = new Set();

        pods.forEach((pod, index) => {
            if (!pod.isBye()) {
                if (!Number.isInteger(pod.podNumber) || pod.podNumber < 1 || numbers.has(pod.podNumber)) warnings.push('Invalid or duplicate pod number.');
                numbers.add(pod.podNumber);
            }
            // Check pod size
            const podSize = pod.players.length;
            const preferredSize = this.podConfig.preferredSize;

            if (podSize === 0) {
                warnings.push(`Pod ${pod.podNumber} is empty. Remove it or drag players into it.`);
            } else if (podSize === 1) {
                // A bye is intentional and does not occupy a table.
            } else if (podSize !== preferredSize && podSize >= this.podConfig.minSize && podSize <= this.podConfig.maxSize) {
                // Warn if pod size is valid but not preferred
                warnings.push(`Pod ${pod.podNumber} has ${podSize} players (preferred: ${preferredSize}). Consider adjusting pod sizes.`);
            } else if (podSize < this.podConfig.minSize) {
                warnings.push(`Pod ${pod.podNumber} has ${podSize} players, which is less than the minimum of ${this.podConfig.minSize}.`);
            } else if (podSize > this.podConfig.maxSize) {
                warnings.push(`Pod ${pod.podNumber} has ${podSize} players, which exceeds the maximum of ${this.podConfig.maxSize}.`);
            }

            // Check for duplicate players
            pod.players.forEach(player => {
                if (seenPlayerIds.has(player.id)) {
                    warnings.push(`CRITICAL ERROR: Player ${player.name} appears in multiple pods!`);
                }
                seenPlayerIds.add(player.id);
            });

            // Check pod size
            const size = pod.players.length;
            if (size > 1 && (size < this.podConfig.minSize || size > this.podConfig.maxSize)) {
                warnings.push(`Pod ${pod.podNumber} has ${size} players (outside ${this.podConfig.minSize}-${this.podConfig.maxSize} range)`);
            }
        });

        // Check all active players are included
        let activePlayers = this.phase.type === 'elimination'
            ? TournamentRules.contenders(this.phase, this.phase.getCurrentRound()?.roundNumber)
            : this.phase.getActivePlayers();
        if (this.phase.type === 'elimination' && this.phase.eliminationType === 'double' && activePlayers.length > 2) {
            const losses = TournamentRules.losses(this.phase, this.phase.getCurrentRound()?.roundNumber);
            activePlayers = activePlayers.filter(player => activePlayers.filter(other => losses.get(other.id) === losses.get(player.id)).length > 1);
        }
        const eligible = new Set(activePlayers.map(player => player.id));
        pods.forEach(pod => pod.players.forEach(player => {
            if (!eligible.has(player.id)) warnings.push('Invalid player in pairings: ' + player.name);
        }));
        if (this.phase.type === 'elimination' && this.phase.eliminationType === 'double' && activePlayers.length > 2) {
            const losses = TournamentRules.losses(this.phase, this.phase.getCurrentRound()?.roundNumber);
            if (pods.some(pod => new Set(pod.players.map(player => losses.get(player.id))).size > 1)) warnings.push('Invalid pairing between loss groups before the final.');
        }
        const missingPlayers = activePlayers.filter(p => !seenPlayerIds.has(p.id));

        missingPlayers.forEach(p => {
            warnings.push(`CRITICAL ERROR: Player ${p.name} is missing from pods!`);
        });

        return warnings;
    }

    getWarnings() {
        return this.warnings;
    }
}
