// Timer actions for the tournament controller.
Object.assign(TournamentApp.prototype, {
    startTimerUI(round) {
        // Clear any existing timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
        }

        // Show header timer
        const timerHeader = document.getElementById('timer-header');
        if (timerHeader) {
            timerHeader.style.display = 'flex';
        }

        // Store original title
        if (!this.originalTitle) {
            this.originalTitle = document.title;
        }

        // Update timer display
        const updateTimer = () => {
            if (round.timerState.running) {
                // Calculate elapsed time
                const elapsed = Math.floor((Date.now() - round.timerState.startedAt) / 1000);
                round.timerState.remaining = round.timerState.duration - elapsed;

                // Don't pause when time expires - allow overtime
                if (round.timerState.remaining === 0) {
                    this.onTimerExpired(round);
                }
            }

            // Format time string (handle negative time for overtime)
            const absRemaining = Math.abs(round.timerState.remaining);
            const minutes = Math.floor(absRemaining / 60);
            const secs = absRemaining % 60;
            const isOvertime = round.timerState.remaining < 0;
            const timeString = `${isOvertime ? '-' : ''}${minutes}:${secs.toString().padStart(2, '0')}`;

            // Determine timer state
            const isPaused = !round.timerState.running;
            const isCritical = round.timerState.remaining <= 5 * 60; // Last 5 minutes or overtime

            // Update header timer
            const headerTimerDisplay = document.getElementById('timer-display-header');
            if (headerTimerDisplay) {
                headerTimerDisplay.textContent = timeString;

                // Remove all state classes first
                headerTimerDisplay.classList.remove('paused', 'critical', 'warning');

                // Apply appropriate class
                if (isPaused) {
                    headerTimerDisplay.classList.add('paused');
                } else if (isCritical) {
                    headerTimerDisplay.classList.add('critical');
                }
            }

            // Update browser tab title
            document.title = `${timeString} - ${this.originalTitle}`;

            // Update pause button text
            const pauseBtn = document.getElementById('pause-timer-header-btn');
            if (pauseBtn) {
                pauseBtn.textContent = round.timerState.running ? 'Pause' : 'Resume';
            }
        };

        // Update immediately
        updateTimer();

        // Update every second
        this.timerInterval = setInterval(() => {
            updateTimer();
            this.saveState();
        }, 1000);
    },

    onTimerExpired(round) {
        // Play alert sound if enabled
        if (this.timerSoundEnabled) {
            this.playTimerSound();
        }

        ui.showNotification('Time expired! Please finish entering results.');
    },

    playTimerSound() {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // Play three beeps
            for (let i = 0; i < 3; i++) {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);

                oscillator.frequency.value = 880; // A5 note
                oscillator.type = 'sine';

                const startTime = audioContext.currentTime + (i * 0.3);
                const endTime = startTime + 0.2;

                gainNode.gain.setValueAtTime(0.3, startTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, endTime);

                oscillator.start(startTime);
                oscillator.stop(endTime);
            }
        } catch (error) {
            console.error('Error playing timer sound:', error);
        }
    },

    toggleTimer() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        if (round.timerState.running) {
            round.pauseTimer();
        } else {
            round.resumeTimer();
        }

        ui.updateTimerButton(round.timerState.running);
        this.saveState();
    },

    adjustTimer(seconds) {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        round.adjustTimer(seconds);

        // If timer was running, update startedAt to account for adjustment
        if (round.timerState.running) {
            round.timerState.startedAt = Date.now();
        }

        const isPaused = !round.timerState.running;
        const isCritical = round.timerState.remaining <= 5 * 60;
        ui.updateTimerDisplay(round.timerState.remaining, isPaused, isCritical);
        this.saveState();
    },

    setCustomTimer() {
        if (!this.currentPhase) return;

        const round = this.currentPhase.getCurrentRound();
        if (!round || round.status !== 'active') return;

        const input = document.getElementById('timer-input-header');
        const minutes = parseInt(input.value);

        if (isNaN(minutes) || minutes < 1) {
            ui.showNotification('Please enter a valid number of minutes');
            return;
        }

        const seconds = minutes * 60;
        round.setTimer(seconds);

        // Set startedAt to now so the timer starts at exactly the set time
        round.timerState.startedAt = Date.now();
        round.timerState.running = true;

        // Immediately update the display to show exact time (e.g., 18:00 not 17:59)
        const displayMinutes = Math.floor(seconds / 60);
        const displaySeconds = seconds % 60;
        const timeString = `${displayMinutes}:${displaySeconds.toString().padStart(2, '0')}`;

        const isCritical = seconds <= 5 * 60; // Last 5 minutes

        const headerTimerDisplay = document.getElementById('timer-display-header');
        if (headerTimerDisplay) {
            headerTimerDisplay.textContent = timeString;
            headerTimerDisplay.classList.remove('paused', 'critical', 'warning');
            if (isCritical) {
                headerTimerDisplay.classList.add('critical');
            }
        }

        document.title = `${timeString} - ${this.originalTitle || 'Tournament Controller'}`;

        input.value = '';
        this.saveState();
    }
});
