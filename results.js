// Result calculation shared by live standings, recovery and historical views.
class ResultService {
    static mode(result, phase) {
        return result.scoringMode || (result.matchResults ? 'warhammer' : result.manualPoints ? 'manual' : result.gameScores ? 'games' : 'placement');
    }

    static placementsFromScores(scores) {
        const ordered = Object.entries(scores).sort((a, b) => b[1] - a[1]);
        return Object.fromEntries(ordered.map(([id, score]) => [id, ordered.findIndex(entry => entry[1] === score) + 1]));
    }

    static build(pod, phase, input) {
        const ids = pod.players.map(player => player.id);
        if (!ids.length || new Set(ids).size !== ids.length) throw new Error('A result needs distinct players.');
        const config = phase.podConfig;
        const mode = input.scoringMode || config.scoringMode || 'placement';
        const result = { confirmed: true, scoringMode: mode, placements: {},
            pointsPerPlacement: { ...config.pointsPerPlacement }, drawPoints: config.drawPoints ?? 1 };
        const completeNumbers = (values, min = -Infinity, max = Infinity, whole = false) => {
            if (!values || ids.some(id => !Number.isFinite(values[id]) || values[id] < min || values[id] > max || (whole && !Number.isInteger(values[id])))) {
                throw new Error('Enter valid scores for every player.');
            }
        };
        if (mode === 'manual') {
            completeNumbers(input.manualPoints);
            result.manualPoints = { ...input.manualPoints };
            result.placements = this.placementsFromScores(result.manualPoints);
        } else if (mode === 'warhammer') {
            completeNumbers(input.battlePoints, 0, 100, true);
            if (ids.length !== 2) throw new Error('Warhammer scoring requires two-player matches.');
            const outcomes = ids.map(id => input.matchResults?.[id]).sort().join(',');
            if (!['loss,win', 'draw,draw'].includes(outcomes)) throw new Error('Enter one win and one loss, or two draws.');
            result.matchResults = { ...input.matchResults };
            result.battlePoints = { ...input.battlePoints };
            result.placements = Object.fromEntries(ids.map(id => [id, result.matchResults[id] === 'win' ? 1 : result.matchResults[id] === 'loss' ? 2 : 'draw']));
        } else if (mode === 'games') {
            if (ids.length !== 2) throw new Error('Game scoring requires two-player matches.');
            completeNumbers(input.gameScores, 0, Infinity, true);
            const maxGames = { bo1: 1, bo3: 3, bo5: 5 }[phase.format];
            const wins = Math.ceil(maxGames / 2), draws = input.gameDraws ?? 0;
            if (!maxGames || !Number.isInteger(draws) || draws < 0 ||
                ids.some(id => input.gameScores[id] > wins) ||
                ids.reduce((sum, id) => sum + input.gameScores[id], draws) > maxGames) {
                throw new Error('The game score is not valid for ' + phase.format.toUpperCase() + '.');
            }
            if (phase.type === 'elimination' && Math.max(...ids.map(id => input.gameScores[id])) !== wins) {
                throw new Error('An elimination match must reach the required number of game wins.');
            }
            result.gameScores = { ...input.gameScores };
            result.gameDraws = draws;
            result.matchDraw = input.matchDraw === true;
            const tied = result.matchDraw || input.gameScores[ids[0]] === input.gameScores[ids[1]];
            result.placements = tied ? Object.fromEntries(ids.map(id => [id, 'draw'])) : this.placementsFromScores(result.gameScores);
        } else if (mode === 'placement') {
            if (!input.placements || ids.some(id => {
                const place = input.placements[id];
                return place !== 'draw' && (!Number.isInteger(place) || place < 1 || place > ids.length);
            })) throw new Error('Select a valid placement for every player.');
            const values = ids.map(id => input.placements[id]);
            if (values.includes('draw') && !values.every(value => value === 'draw')) throw new Error('A draw must apply to every player in the match.');
            if (ids.length === 2 && !values.includes('draw') && new Set(values).size !== 2) throw new Error('Select a winner and a runner-up, or a draw.');
            result.placements = { ...input.placements };
        } else throw new Error('Unknown scoring mode.');
        if (phase.type === 'elimination' && !this.winnerId({ players: pod.players, result })) {
            throw new Error('Elimination requires exactly one winner. Resolve any tie before submitting.');
        }
        return result;
    }

    static bye(pod, phase) {
        pod.podNumber = null;
        pod.result = { confirmed: true, scoringMode: 'placement',
            placements: { [pod.players[0].id]: 1 },
            pointsPerPlacement: { ...phase.podConfig.pointsPerPlacement },
            drawPoints: phase.podConfig.drawPoints ?? 1 };
    }

    static winnerId(pod) {
        if (!pod.result.confirmed) return null;
        if (pod.players.length === 1) return pod.players[0].id;
        const winners = pod.players.filter(player => pod.result.placements?.[player.id] === 1);
        return winners.length === 1 ? winners[0].id : null;
    }

    static stats(pod, player, phase) {
        const result = pod.result, mode = this.mode(result, phase), id = player.id;
        const place = result.placements?.[id];
        const stats = { matchWins: 0, matchLosses: 0, matchDraws: 0,
            gameWins: 0, gameLosses: 0, gameDraws: 0, points: 0, battlePoints: 0 };
        let outcome;
        if (mode === 'warhammer') {
            outcome = result.matchResults?.[id];
            stats.points = { win: 3, draw: 1, loss: 0 }[outcome] ?? 0;
            stats.battlePoints = result.battlePoints?.[id] ?? 0;
        } else {
            const tiedFirst = place === 1 && pod.players.filter(p => result.placements?.[p.id] === 1).length > 1;
            outcome = place === 'draw' || tiedFirst ? 'draw' : place === 1 ? 'win' :
                mode === 'manual' || mode === 'games' || place === pod.players.length ? 'loss' : 'draw';
            stats.points = mode === 'manual' ? (result.manualPoints?.[id] ?? 0) :
                place === 'draw' ? (result.drawPoints ?? phase.podConfig.drawPoints ?? 1) :
                (result.pointsPerPlacement ?? phase.podConfig.pointsPerPlacement)[place] ?? 0;
            if (mode === 'games') {
                stats.gameWins = result.gameScores?.[id] ?? 0;
                stats.gameLosses = pod.players.filter(p => p.id !== id).reduce((sum, p) => sum + (result.gameScores?.[p.id] ?? 0), 0);
                stats.gameDraws = result.gameDraws ?? 0;
            }
        }
        if (outcome === 'win') stats.matchWins = 1;
        else if (outcome === 'loss') stats.matchLosses = 1;
        else if (outcome === 'draw') stats.matchDraws = 1;
        return stats;
    }

    static rebuild(phase) {
        phase.players.forEach(player => player.resetStats());
        phase.rounds.filter(round => ['active', 'completed'].includes(round.status)).forEach(round => {
            round.pairings.filter(pod => pod.result.confirmed).forEach(pod => {
                pod.players.forEach(player => phase.getPlayer(player.id)?.updateStats(this.stats(pod, player, phase)));
            });
        });
    }
}
