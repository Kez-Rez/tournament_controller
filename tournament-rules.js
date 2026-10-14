// Format-specific scheduling. Stored pod order is bracket order; display order is separate.
class TournamentRules {
    static validateConfig(phase) {
        const c = phase.podConfig;
        if (![c.minSize, c.maxSize, c.preferredSize].every(n => Number.isInteger(n) && n >= 2 && n <= 20) ||
            c.minSize > c.preferredSize || c.preferredSize > c.maxSize) {
            throw new Error('Pod sizes must satisfy 2 ≤ minimum ≤ preferred ≤ maximum ≤ 20.');
        }
        if (!['swiss', 'roundrobin', 'elimination'].includes(phase.type)) throw new Error('Unknown tournament format.');
        if (phase.type === 'roundrobin' && c.maxSize !== 2) throw new Error('Round robin uses two-player matches. Set all pod sizes to 2.');
        if (['warhammer', 'games'].includes(c.scoringMode) && c.maxSize !== 2) throw new Error('This scoring mode requires two-player matches.');
        if (!['placement', 'manual', 'warhammer', 'games'].includes(c.scoringMode || 'placement')) throw new Error('Unknown scoring mode.');
        if (!Number.isInteger(phase.numberOfRounds) || phase.numberOfRounds < 1) throw new Error('Enter a positive whole number of rounds.');
        if (!Number.isFinite(phase.roundTimerDuration) || phase.roundTimerDuration <= 0) throw new Error('Enter a positive round duration.');
        if (!c.pointsPerPlacement || Object.values(c.pointsPerPlacement).some(value => !Number.isFinite(value)) ||
            !Number.isFinite(c.drawPoints ?? 1)) throw new Error('Scoring values must be finite numbers.');
        if (phase.type === 'elimination' && !['single', 'double'].includes(phase.eliminationType)) throw new Error('Choose single or double elimination.');
    }

    static losses(phase, beforeRound = Infinity) {
        const losses = new Map(phase.players.map(player => [player.id, 0]));
        phase.rounds.filter(round => round.status === 'completed' && round.roundNumber < beforeRound).forEach(round => {
            round.pairings.forEach(pod => {
                if (!pod.result.confirmed || pod.isBye()) return;
                const winner = ResultService.winnerId(pod);
                if (!winner) throw new Error('Correct the tied or missing winner in Round ' + round.roundNumber + ' before progressing.');
                pod.players.filter(player => player.id !== winner).forEach(player => losses.set(player.id, (losses.get(player.id) || 0) + 1));
            });
        });
        return losses;
    }

    static contenders(phase, beforeRound = Infinity) {
        const losses = this.losses(phase, beforeRound);
        return phase.getActivePlayers().filter(player => losses.get(player.id) < (phase.eliminationType === 'double' ? 2 : 1));
    }

    static compareElimination(phase, a, b) {
        const losses = this.losses(phase), limit = phase.eliminationType === 'double' ? 2 : 1;
        const aOut = a.dropped || losses.get(a.id) >= limit, bOut = b.dropped || losses.get(b.id) >= limit;
        if (aOut !== bOut) return Number(aOut) - Number(bOut);
        if (!aOut) return 0;
        const lastRound = player => phase.rounds.reduce((last, round) =>
            round.status === 'completed' && round.pairings.some(pod => pod.players.some(p => p.id === player.id))
                ? Math.max(last, round.roundNumber) : last, 0);
        return lastRound(b) - lastRound(a);
    }

    static seededPods(players, width) {
        let size = width, seeds = Array.from({ length: width }, (_, i) => i + 1);
        while (size < players.length) {
            const previous = size; size *= width;
            seeds = seeds.flatMap(seed => Array.from({ length: width }, (_, i) =>
                i % 2 ? (i + 1) * previous + 1 - seed : i * previous + seed));
        }
        const pods = [];
        for (let i = 0; i < seeds.length; i += width) {
            const participants = seeds.slice(i, i + width).map(seed => players[seed - 1]).filter(Boolean);
            if (participants.length) pods.push(new Pod(pods.length + 1, participants));
        }
        return pods;
    }

    static elimination(phase, round) {
        const players = this.contenders(phase, round.roundNumber), width = phase.podConfig.preferredSize;
        if (players.length < 2) return players.length ? [new Pod(null, players)] : [];
        if (round.roundNumber === 1) return this.seededPods(players, width);
        if (phase.eliminationType === 'double') {
            const losses = this.losses(phase, round.roundNumber);
            const unbeaten = players.filter(player => losses.get(player.id) === 0);
            const onceBeaten = players.filter(player => losses.get(player.id) === 1);
            if (unbeaten.length <= 1 && onceBeaten.length <= 1) return [new Pod(1, players)];
            return [unbeaten, onceBeaten].flatMap(group => group.length > 1 ? this.seededPods(group, width) : []);
        }
        const previous = phase.rounds.find(r => r.roundNumber === round.roundNumber - 1);
        const winners = previous.pairings.map(pod => {
            const winner = phase.getPlayer(ResultService.winnerId(pod));
            return winner?.active && !winner.dropped ? winner : null;
        });
        const pods = [];
        for (let i = 0; i < winners.length; i += width) {
            const group = winners.slice(i, i + width).filter(Boolean);
            if (group.length) pods.push(new Pod(pods.length + 1, group));
        }
        return pods;
    }

    static waitingPlayers(phase, round) {
        if (phase.type !== 'elimination' || phase.eliminationType !== 'double') return [];
        const paired = new Set(round.pairings.flatMap(pod => pod.players.map(player => player.id)));
        return this.contenders(phase, round.roundNumber).filter(player => !paired.has(player.id));
    }

    static roundRobin(phase, round) {
        const players = [...phase.players];
        if (players.length % 2) players.push(null);
        phase.numberOfRounds = players.length - 1;
        if (round.roundNumber > phase.numberOfRounds) return [];
        const fixed = players[0], rotating = players.slice(1);
        for (let i = 1; i < round.roundNumber; i++) rotating.unshift(rotating.pop());
        const order = [fixed, ...rotating], pods = [];
        for (let i = 0; i < order.length / 2; i++) {
            const group = [order[i], order[order.length - 1 - i]].filter(player => player?.active && !player.dropped);
            if (group.length) pods.push(new Pod(pods.length + 1, group));
        }
        return pods;
    }

    static assignNumbers(pods, lockedPods = []) {
        const used = new Set(), pending = [], locked = new Set(lockedPods.map(pod => pod.id));
        [...pods].sort((a, b) => Number(locked.has(b.id)) - Number(locked.has(a.id))).forEach(pod => {
            if (pod.isBye()) { pod.podNumber = null; return; }
            const request = locked.has(pod.id) ? pod.podNumber : pod.players.find(player => player.lockedTable != null)?.lockedTable;
            if (Number.isInteger(request) && request > 0 && !used.has(request)) {
                pod.podNumber = request; used.add(request);
            } else pending.push(pod);
        });
        let number = 1;
        pending.forEach(pod => {
            while (used.has(number)) number++;
            pod.podNumber = number; used.add(number++);
        });
        return pods;
    }

    static podSizes(count, config) {
        const best = Array(count + 1).fill(null);
        best[0] = { cost: 0, sizes: [] };
        for (let total = 1; total <= count; total++) {
            for (let size = 1; size <= Math.min(total, config.maxSize); size++) {
                const previous = best[total - size];
                if (!previous) continue;
                // Prefer legal pods to byes/undersized pods, then stay near the preferred size.
                const cost = previous.cost + (size < config.minSize ? (size === 1 ? 10000 : 1000) : 0) +
                    Math.pow(size - config.preferredSize, 2) + 1;
                if (!best[total] || cost < best[total].cost) best[total] = { cost, sizes: [...previous.sizes, size] };
            }
        }
        return best[count].sizes.sort((a, b) => b - a);
    }

    static swissPairs(phase, players, round) {
        phase.updateStandings();
        const rank = new Map(phase.standings.map((standing, i) => [standing.player.id, i]));
        const ordered = round.roundNumber === 1 ? [...players] : [...players].sort((a, b) => rank.get(a.id) - rank.get(b.id));
        const pods = [];
        if (ordered.length % 2) {
            let index = ordered.length - 1;
            while (index > 0 && phase.rounds.some(r => r.status === 'completed' &&
                r.pairings.some(pod => pod.isBye() && pod.players[0].id === ordered[index].id))) index--;
            pods.push(new Pod(null, [ordered.splice(index, 1)[0]]));
        }
        const previous = player => new Set(phase.getOpponents(player).map(p => p.id));
        let budget = 10000;
        const match = remaining => {
            if (!remaining.length) return [];
            if (--budget < 0) return null;
            const first = remaining[0], faced = previous(first);
            for (let i = 1; i < remaining.length; i++) {
                if (faced.has(remaining[i].id)) continue;
                const rest = match(remaining.slice(1, i).concat(remaining.slice(i + 1)));
                if (rest) return [[first, remaining[i]], ...rest];
            }
            return null;
        };
        const matches = match(ordered);
        if (matches) matches.forEach(players => pods.push(new Pod(pods.length + 1, players)));
        else while (ordered.length) {
            const first = ordered.shift(), faced = previous(first);
            let index = ordered.findIndex(player => !faced.has(player.id));
            if (index < 0) index = 0;
            pods.push(new Pod(pods.length + 1, [first, ordered.splice(index, 1)[0]]));
        }
        return pods;
    }
}
