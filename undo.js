// Before-action snapshots; redo records the state being left.
class UndoManager {
    constructor() { this.history = []; this.future = []; this.maxHistorySize = 20; }
    snapshot(tournament, description) {
        return { tournament: storage.exportToJSON(tournament), description, timestamp: Date.now() };
    }
    saveState(tournament, description) {
        if (!tournament) return;
        this.history.push(this.snapshot(tournament, description));
        if (this.history.length > this.maxHistorySize) this.history.shift();
        this.future = [];
    }
    canUndo() { return this.history.length > 0; }
    canRedo() { return this.future.length > 0; }
    undo(tournament) {
        if (!this.canUndo() || !tournament) return null;
        const state = this.history.pop();
        this.future.push(this.snapshot(tournament, state.description));
        return state;
    }
    redo(tournament) {
        if (!this.canRedo() || !tournament) return null;
        const state = this.future.pop();
        this.history.push(this.snapshot(tournament, state.description));
        return state;
    }
    getCurrentDescription() { return this.history.at(-1)?.description || null; }
    getUndoDescription() { return this.getCurrentDescription(); }
    getRedoDescription() { return this.future.at(-1)?.description || null; }
    clear() { this.history = []; this.future = []; }
}
