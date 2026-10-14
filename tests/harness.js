const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const scripts = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);

class Element {
    constructor() { this.value = ''; this.children = []; this.style = {}; this.attributes = {}; this._text = ''; this._html = ''; this.disabled = false; this.checked = false; }
    set textContent(value) { this._text = String(value); this._html = ''; }
    get textContent() { return this._text; }
    set innerHTML(value) { this._html = value; this.children = []; }
    get innerHTML() { return this._html || this._text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'); }
    setAttribute(key, value) { this.attributes[key] = value; }
    getAttribute(key) { return this.attributes[key]; }
    appendChild(child) { this.children.push(child); return child; }
    addEventListener() {}
    querySelector() { return null; }
    querySelectorAll() { return []; }
    remove() {}
    focus() {}
    classList = { add() {}, remove() {}, contains() { return false; }, toggle() {} };
}
function runtime() {
    let now = 100000, timerId = 0;
    const elements = new Map(), saved = new Map(), callbacks = new Map(), notices = [];
    const document = {
        createElement() { return new Element(); },
        getElementById(id) { return elements.get(id) || null; },
        addEventListener() {}, querySelectorAll() { return []; }, querySelector() { return null; },
        body: new Element(), title: 'Tournament Controller'
    };
    const context = vm.createContext({
        console: { log() {}, warn() {}, error() {} }, document,
        window: { addEventListener() {} }, confirm: () => true,
        Date: class extends Date { static now() { return now; } },
        setTimeout(fn) { const id = ++timerId; callbacks.set(id, fn); return id; },
        clearTimeout(id) { callbacks.delete(id); }, setInterval() { return ++timerId; }, clearInterval() {},
        localStorage: { setItem(k,v) { saved.set(k,v); }, getItem(k) { return saved.get(k) ?? null; }, removeItem(k) { saved.delete(k); } }
    });
    scripts.forEach(file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file }));
    const api = vm.runInContext('({Tournament,Phase,Player,Round,Pod,Pairing,PodPairingEngine,ResultService,TournamentRules,UndoManager,storage,ui,app})', context);
    Object.assign(api, { context, document, elements, saved, notices, scripts, Element,
        advance(seconds) { now += seconds * 1000; },
        flush() { const pending = [...callbacks.values()]; callbacks.clear(); pending.forEach(fn => fn()); },
        element(id, value = '') { const element = new Element(); element.value = String(value); elements.set(id, element); return element; }
    });
    api.phase = (count, options = {}) => {
        const phase = new api.Phase('Test phase', options.type || 'swiss', options.format || 'bo3', options.rounds || 3, options.elimination || 'single');
        phase.podConfig = { minSize: 2, maxSize: 2, preferredSize: 2, pointsPerPlacement: {1:3,2:0,3:1,4:0,5:0},
            drawPoints: 1, scoringMode: 'placement', skillDistributionMode: 'none', ...options.config };
        for(let i=1;i<=count;i++) phase.addPlayer(new api.Player('Player '+i));
        return phase;
    };
    api.preview = phase => {
        const round = phase.startNextRound(); round.status = 'preview';
        round.pairings = new api.PodPairingEngine(phase).generatePods(round);
        return round;
    };
    api.finish = (phase, round, chooseLast = false) => {
        round.status = 'active';
        round.pairings.filter(pod => !pod.isBye()).forEach(pod => {
            const players = chooseLast ? [...pod.players].reverse() : pod.players;
            pod.result = api.ResultService.build(pod, phase, { scoringMode: 'placement', placements: Object.fromEntries(players.map((p,i) => [p.id,i+1])) });
        });
        round.status = 'completed'; phase.updateStandings();
    };
    api.application = phase => {
        const tournament = new api.Tournament('Test tournament'); tournament.addPhase(phase);
        api.app.tournament = tournament; api.app.currentPhase = phase;
        for(const name of ['renderRoundDetail','renderRoundTabs','renderStandings','renderTournamentHeader','renderPlayersList','renderPhasesList','renderPastResults','enableTab','disableTab','switchTab','showModal','hideAllModals']) api.ui[name] = () => {};
        api.ui.showNotification = message => notices.push(message);
        for(const name of ['startTimerUI','showRoundDetail','refreshStandings','renderPlayerGroupsList','renderSkillCategoriesList','updateSkillCategorySelects','updateSetupFormState','checkPairingsReadiness','refreshUI']) api.app[name] = () => {};
        for(const id of ['confirm-modal','confirm-modal-title','confirm-modal-message','confirm-modal-yes-btn','confirm-modal-no-btn',
            'timer-header','finish-phase-early-btn','next-phase-btn','rounds-nav','player-name','lock-table-checkbox','locked-table-number']) api.element(id);
        return tournament;
    };
    return api;
}
module.exports = { runtime, scripts, root };
