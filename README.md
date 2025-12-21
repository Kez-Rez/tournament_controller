# Swiss Tournament Manager

A professional, browser-based Swiss tournament management system with automatic pairings, standings, tiebreakers, and top cut support.

## Features

### Core Tournament Management
- **Swiss Pairing System**: Automatic Swiss-style pairings with proper algorithm
- **Player Management**: Add, remove, and drop players during tournament
- **Match Results**: Enter game wins/losses for each match
- **Standings**: Real-time standings with comprehensive tiebreakers
- **Top Cut**: Single elimination bracket for top players

### Tiebreaker System
1. **Match Points**: 3 points per win, 1 per draw, 0 per loss
2. **OMW% (Opponent Match Win Percentage)**: Average win percentage of opponents (minimum 33.3%)
3. **GW% (Game Win Percentage)**: Personal game win percentage
4. **OGW% (Opponent Game Win Percentage)**: Average game win percentage of opponents

### Smart Features
- **Undo/Redo**: Full history tracking - undo and redo any action
- **Auto-Save**: Automatically saves tournament state every 30 seconds and before closing
- **Bye Handling**: Automatic bye assignment for odd player counts
- **Rematch Prevention**: Pairs players who haven't faced each other when possible
- **Round Timer**: Configurable round timer with countdown
- **Export**: Export standings to CSV format
- **Print Support**: Print-friendly layouts for pairings and standings
- **PWA Support**: Install as a Progressive Web App for offline use

### Player Features
- Drop players mid-tournament without removing their records
- Reactivate dropped players
- Track active vs dropped players separately

### Round Management
- Configurable number of Swiss rounds (1-15)
- Visual completion tracking for each match
- Automatic progression when all matches complete

### Top Cut Features
- Configurable top cut size (Top 2, 4, 8, or 16)
- Single elimination bracket
- Proper seeding based on Swiss standings
- Finals, Semi-Finals, Quarter-Finals tracking

## Setup Instructions

### Option 1: Local File (Simplest)
1. Download all files to a folder
2. Open `generate-icons.html` in your browser
3. Click both buttons to generate `icon-192.png` and `icon-512.png`
4. Open `index.html` in your browser
5. Start your tournament!

### Option 2: GitHub Pages (Recommended for sharing)
1. Create a new repository on GitHub
2. Upload all files to the repository
3. Generate icons using `generate-icons.html`
4. Upload the generated icons to your repository
5. Go to Settings → Pages
6. Select "Deploy from main branch"
7. Your tournament manager will be live at `https://yourusername.github.io/repository-name`

### Option 3: Local Web Server
```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx http-server

# Then open http://localhost:8000
```

## Usage Guide

### Starting a New Tournament

1. **Initial Setup**
   - Enter tournament name
   - Set number of Swiss rounds
   - Choose top cut size (or select 0 for none)
   - Set round duration in minutes
   - Click "Start New Tournament"

2. **Add Players**
   - Navigate to "Players" tab
   - Enter player names one at a time
   - Players can be added before or during rounds (not recommended after Round 1)

3. **Round 1**
   - Go to "Pairings" tab
   - Click "Create Round 1 Pairings"
   - Players are randomly paired for first round

### Running Rounds

1. **View Pairings**
   - Pairings tab shows all matches for current round
   - Each match displays table number and player names
   - Yellow "Rematch" tag appears if players have faced before

2. **Enter Results**
   - Enter game wins for each player
   - Click "Submit Result" for each match
   - Matches marked complete turn green

3. **Start Next Round**
   - Complete all matches in current round
   - Click "Start Round X" button
   - System automatically creates pairings based on standings

### Managing Players

**Drop a Player** (after rounds start)
- Go to Players tab
- Click "Drop" next to player name
- They remain in standings but won't be paired

**Remove a Player** (before rounds start)
- Go to Players tab
- Click "Remove" next to player name
- Completely removes them from tournament

**Reactivate a Player**
- Dropped players shown in separate section
- Click "Reactivate" to bring them back

### Viewing Standings

- Click "Standings" tab anytime
- Shows real-time rankings with:
  - Rank
  - Player name
  - Total points
  - Win-Loss-Draw record
  - Game Win-Loss record
  - All tiebreaker percentages
- Top cut qualifiers highlighted in green

### Undo/Redo

- **Undo**: Click ↶ Undo to reverse last action
- **Redo**: Click ↷ Redo to restore undone action
- Tracks up to 50 actions
- Works for: match results, player changes, round progression

### Top Cut

1. **Starting Top Cut**
   - Complete all Swiss rounds
   - Click "Start Top X" button
   - System seeds top players into bracket

2. **Playing Top Cut**
   - Enter match results (draws not allowed)
   - Winners automatically advance
   - System creates next rounds as matches complete

3. **Finals**
   - Last match determines champion
   - Champion announcement displays automatically

### Export & Print

**Export to CSV**
- Click "Export CSV" button
- Downloads complete standings with all tiebreakers
- Open in Excel, Google Sheets, etc.

**Print**
- Click "Print" button
- Prints current view (pairings or standings)
- Optimized print layout with no buttons/UI

## Browser Compatibility

- ✅ Chrome/Edge (Recommended)
- ✅ Firefox
- ✅ Safari
- ✅ Mobile browsers

## PWA Installation

### Desktop (Chrome/Edge)
1. Open the tournament manager in browser
2. Click install icon in address bar
3. Or: Menu → Install Tournament Manager

### Mobile (iOS Safari)
1. Open in Safari
2. Tap Share button
3. Select "Add to Home Screen"

### Mobile (Android Chrome)
1. Open in Chrome
2. Tap menu (⋮)
3. Select "Install app" or "Add to Home Screen"

## Data Storage

- All data stored locally in browser's localStorage
- No server required
- Data persists between sessions
- Auto-saves every 30 seconds
- Manual save on page close

**Important**: Clearing browser data will erase tournament data. Export CSV regularly for backup.

## Tips & Best Practices

### Before Tournament
- Add all players before starting Round 1
- Test the system with practice tournament
- Verify round count and top cut settings

### During Tournament
- Enter results as matches finish
- Double-check scores before submitting
- Use undo if you make a mistake
- Keep standings visible to players

### After Tournament
- Export final standings before closing
- Save CSV for records
- Screenshot final bracket if using top cut

### Common Scenarios

**Odd Number of Players**
- Lowest-ranked player without a bye receives one
- Bye counts as automatic match win
- Players can only receive one bye

**Player Arrives Late**
- Add them immediately
- They'll be paired in next round
- No bye for first round (starts 0-0)

**Player Must Leave**
- Drop them via Players tab
- They remain in standings
- Won't be paired in future rounds

**Wrong Result Entered**
- Click Undo immediately
- Or track which match and manually adjust after

## Recommended Settings

### Small Tournament (8-12 players)
- Rounds: 3-4
- Top Cut: 0 or Top 4
- Round Time: 40-50 minutes

### Medium Tournament (13-32 players)
- Rounds: 5-6
- Top Cut: Top 8
- Round Time: 50-60 minutes

### Large Tournament (33+ players)
- Rounds: 6-8
- Top Cut: Top 8 or Top 16
- Round Time: 50-60 minutes

## Troubleshooting

**Tournament won't load**
- Clear browser cache
- Ensure JavaScript is enabled
- Try different browser

**Can't create pairings**
- Verify at least 2 active players
- Check all previous round matches complete
- Try refreshing page

**Lost tournament data**
- Check browser didn't clear localStorage
- Look for auto-saved state
- Import from CSV backup if available

**Undo not working**
- May have exceeded 50-action history limit
- Refresh page to sync state
- Manually correct via Players/Pairings tabs

## Development

Built with:
- Vanilla JavaScript (no frameworks)
- Tailwind CSS (CDN)
- LocalStorage API
- Service Worker for PWA

## License

Open source - feel free to modify and use for your tournaments!

## Support

For bugs or feature requests, please open an issue on the GitHub repository.

---

**Ready to organize your tournament? Open index.html and get started!**
