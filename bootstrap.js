// Start after every feature handler has loaded.
const app = new TournamentApp();
document.addEventListener('DOMContentLoaded', () => app.init());
