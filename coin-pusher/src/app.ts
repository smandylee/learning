class CoinPusher {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private gameTimer: number | null = null;
    private spacebarHoldTime: number = 0;
    private isGameRunning: boolean = false;
    private isPusherMoving: boolean = false;
    private pusherPosition: number = 0;
    private timeRemaining: number = 30;
    private readonly GAME_DURATION: number = 30;
    private readonly SECTION_HEIGHT: number = 250;    // Same height for both sections
    private readonly SECTION_WIDTH: number = 300;     // Width of sections
    private readonly SECTION_START_X: number = 50;    // X position where sections start
    private readonly TOP_SECTION_START_Y: number = 50; // Y position where top section starts
    private readonly BOTTOM_SECTION_START_Y: number = 310; // Y position where bottom section starts
    private readonly PUSHER_HEIGHT: number = 20;      // Height of the pusher bar
    private readonly MOVEMENT_DURATION: number = 10000; // 10 seconds in milliseconds
    private readonly COIN_SIZE: number = 30;
    private readonly TOTAL_COINS: number = 48;      // Same total number as before (8x6)
    private readonly MIN_COIN_SPACING: number = 25;  // Minimum space between coins
    private readonly ROW_SPACING: number = 35;       // Vertical spacing between rows
    private readonly COINS_IN_FIRST_ROW: number = 9;  // Number of coins in the first row (more compact)
    private readonly FIRST_ROW_OFFSET: number = 5;    // Small vertical offset for first row from pusher
    private coinImage: HTMLImageElement;
    private coins: { x: number; y: number; yOffset: number; hasPlayedSound: boolean }[] = [];  // Added hasPlayedSound flag
    private startButton: HTMLButtonElement;
    private coinDropSound: HTMLAudioElement;

    constructor() {
        const canvasElement = document.getElementById('game-canvas');
        if (!canvasElement || !(canvasElement instanceof HTMLCanvasElement)) {
            throw new Error('Canvas element not found');
        }
        this.canvas = canvasElement;

        const context = this.canvas.getContext('2d');
        if (!context) {
            throw new Error('Could not get 2D context');
        }
        this.ctx = context;

        this.canvas.width = 400;
        this.canvas.height = 610;

        const startButtonElement = document.getElementById('start-button');
        if (!startButtonElement || !(startButtonElement instanceof HTMLButtonElement)) {
            throw new Error('Start button not found');
        }
        this.startButton = startButtonElement;

        // Initialize coin drop sound
        this.coinDropSound = new Audio('./coin-drop.mp3');
        this.coinDropSound.load();

        // Load coin image
        this.coinImage = new Image();
        this.coinImage.onload = () => {
            console.log('Coin image loaded successfully');
            this.initializeCoins(); // Initialize coins once image is loaded
            this.draw(); // Redraw once image is loaded
        };
        this.coinImage.onerror = (e) => {
            console.error('Error loading coin image:', e);
        };
        this.coinImage.src = './coin.png'; // Use relative path

        this.setupEventListeners();
        this.draw();
    }

    private initializeCoins(): void {
        this.coins = [];
        const areaWidth = this.SECTION_WIDTH - this.COIN_SIZE;
        const areaHeight = this.SECTION_HEIGHT - this.COIN_SIZE;
        
        // First, create a compact row near the pusher
        const firstRowSpacing = areaWidth / (this.COINS_IN_FIRST_ROW - 1);
        for (let i = 0; i < this.COINS_IN_FIRST_ROW; i++) {
            const yOffset = this.FIRST_ROW_OFFSET; // Very close to pusher
            this.coins.push({
                x: this.SECTION_START_X + (i * firstRowSpacing),
                y: this.TOP_SECTION_START_Y + this.pusherPosition + yOffset,
                yOffset,
                hasPlayedSound: false
            });
        }

        // Then add remaining coins randomly
        const remainingCoins = this.TOTAL_COINS - this.COINS_IN_FIRST_ROW;
        const maxAttempts = 100; // Maximum attempts to place each coin

        for (let i = 0; i < remainingCoins; i++) {
            let placed = false;
            let attempts = 0;

            while (!placed && attempts < maxAttempts) {
                // Generate random position within the section
                const x = this.SECTION_START_X + Math.random() * areaWidth;
                // Store initial Y offset from pusher position, starting after the first row
                const yOffset = this.FIRST_ROW_OFFSET + 30 + Math.random() * (areaHeight * 0.7); // Use 70% of remaining height
                const y = this.TOP_SECTION_START_Y + this.pusherPosition + yOffset;

                // Check if this position overlaps with existing coins
                const overlaps = this.coins.some(coin => {
                    const dx = coin.x - x;
                    const dy = coin.y - y;
                    return Math.sqrt(dx * dx + dy * dy) < this.MIN_COIN_SPACING;
                });

                if (!overlaps) {
                    this.coins.push({
                        x,
                        y,
                        yOffset,
                        hasPlayedSound: false
                    });
                    placed = true;
                }

                attempts++;
            }

            // If we couldn't place after max attempts, place with potential overlap
            if (!placed) {
                const yOffset = this.FIRST_ROW_OFFSET + 30 + Math.random() * (areaHeight * 0.7);
                this.coins.push({
                    x: this.SECTION_START_X + Math.random() * areaWidth,
                    y: this.TOP_SECTION_START_Y + this.pusherPosition + yOffset,
                    yOffset,
                    hasPlayedSound: false
                });
            }
        }
    }

    private playCoinDropSound(): void {
        // Clone and play the sound to allow multiple overlapping sounds
        const soundClone = this.coinDropSound.cloneNode() as HTMLAudioElement;
        soundClone.play().catch(error => {
            console.error('Error playing sound:', error);
        });
    }

    private checkCoinDrops(): void {
        this.coins.forEach(coin => {
            if (!coin.hasPlayedSound && 
                coin.y + this.COIN_SIZE >= this.BOTTOM_SECTION_START_Y && 
                coin.y + this.COIN_SIZE < this.BOTTOM_SECTION_START_Y + 5) { // Small threshold to avoid multiple triggers
                this.playCoinDropSound();
                coin.hasPlayedSound = true;
            }
        });
    }

    private setupEventListeners(): void {
        document.addEventListener('keydown', (event) => {
            if (event.key.toLowerCase() === 'a' && this.isGameRunning && !this.isPusherMoving && this.timeRemaining > 0) {
                this.startPusher();
            }
        });

        document.addEventListener('keyup', (event) => {
            if (event.key.toLowerCase() === 'a' && this.timeRemaining > 0) {
                this.stopPusher();
            }
        });

        const resetButton = document.getElementById('reset-button');
        if (resetButton) {
            resetButton.addEventListener('click', () => this.resetGame());
        }

        // Add start button click listener
        this.startButton.addEventListener('click', () => this.startGame());
    }

    private startPusher(): void {
        if (!this.isGameRunning || this.isPusherMoving) return;
        
        this.isPusherMoving = true;
        this.animatePusher();
    }

    private stopPusher(): void {
        if (this.isPusherMoving) {
            this.isPusherMoving = false;
            this.updateScore();
        }
    }

    private startGame(): void {
        if (this.isGameRunning) return;
        
        this.isGameRunning = true;
        this.timeRemaining = this.GAME_DURATION;
        this.spacebarHoldTime = 0;
        this.pusherPosition = 0;
        this.isPusherMoving = false;
        this.initializeCoins(); // Reset coins position
        this.updateScore();
        
        // Disable start button
        this.startButton.disabled = true;
        this.startButton.style.opacity = '0.6';
        this.startButton.style.backgroundColor = '#cccccc';
        
        if (this.gameTimer) {
            clearInterval(this.gameTimer);
        }
        
        this.gameTimer = window.setInterval(() => {
            if (this.timeRemaining > 0) {
                this.timeRemaining--;
                this.updateTimer();
            }
            if (this.timeRemaining <= 0) {
                if (this.gameTimer) {
                    clearInterval(this.gameTimer);
                    this.gameTimer = null;
                }
                this.isGameRunning = false;
                // Re-enable start button
                this.startButton.disabled = false;
                this.startButton.style.opacity = '1';
                this.startButton.style.backgroundColor = '#4a89dc';
            }
        }, 1000);
        
        this.updateTimer();
        this.draw();
    }

    private resetGame(): void {
        if (this.gameTimer) {
            clearInterval(this.gameTimer);
            this.gameTimer = null;
        }
        this.timeRemaining = this.GAME_DURATION;
        this.spacebarHoldTime = 0;
        this.pusherPosition = 0;
        this.isPusherMoving = false;
        this.isGameRunning = false;
        this.initializeCoins(); // This will reset hasPlayedSound flags too
        
        // Re-enable start button
        this.startButton.disabled = false;
        this.startButton.style.opacity = '1';
        this.startButton.style.backgroundColor = '#4a89dc';
        
        this.updateTimer();
        this.updateScore();
        this.draw();
    }

    private stopGame(): void {
        this.isGameRunning = false;
        this.isPusherMoving = false;
        
        if (this.gameTimer) {
            clearInterval(this.gameTimer);
            this.gameTimer = null;
        }
    }

    private animatePusher(): void {
        if (!this.isPusherMoving || this.timeRemaining <= 0) return;

        const maxPosition = this.SECTION_HEIGHT - this.PUSHER_HEIGHT;
        const pixelsPerFrame = maxPosition / 600;

        if (this.pusherPosition < maxPosition) {
            this.pusherPosition += pixelsPerFrame;
            // Update all coins' Y positions using their stored offset
            this.coins.forEach(coin => {
                coin.y = this.TOP_SECTION_START_Y + this.pusherPosition + coin.yOffset;
            });
            this.checkCoinDrops(); // Check for coins reaching bottom section
            this.spacebarHoldTime = (this.pusherPosition / maxPosition) * 10;
            this.updateScore();
            this.draw();
            requestAnimationFrame(() => this.animatePusher());
        }
    }

    private updateTimer(): void {
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            timerElement.textContent = `Time: ${this.timeRemaining}s`;
        }
    }

    private updateScore(): void {
        const scoreElement = document.getElementById('score');
        if (scoreElement) {
            scoreElement.textContent = `Score: ${this.spacebarHoldTime.toFixed(1)}s`;
        }
    }

    private draw(): void {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Add shadow effect
        this.ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        this.ctx.shadowBlur = 10;
        this.ctx.shadowOffsetX = 2;
        this.ctx.shadowOffsetY = 2;

        // Draw back section (top) - Light blue with gradient
        const topGradient = this.ctx.createLinearGradient(
            this.SECTION_START_X,
            this.TOP_SECTION_START_Y,
            this.SECTION_START_X + this.SECTION_WIDTH,
            this.TOP_SECTION_START_Y + this.SECTION_HEIGHT
        );
        topGradient.addColorStop(0, '#a8d8ea');
        topGradient.addColorStop(1, '#7ec8e3');
        this.ctx.fillStyle = topGradient;
        this.ctx.fillRect(
            this.SECTION_START_X,
            this.TOP_SECTION_START_Y,
            this.SECTION_WIDTH,
            this.SECTION_HEIGHT
        );

        // Draw front section (bottom) - Darker blue with gradient
        const bottomGradient = this.ctx.createLinearGradient(
            this.SECTION_START_X,
            this.BOTTOM_SECTION_START_Y,
            this.SECTION_START_X + this.SECTION_WIDTH,
            this.BOTTOM_SECTION_START_Y + this.SECTION_HEIGHT
        );
        bottomGradient.addColorStop(0, '#5d9cec');
        bottomGradient.addColorStop(1, '#4a89dc');
        this.ctx.fillStyle = bottomGradient;
        this.ctx.fillRect(
            this.SECTION_START_X,
            this.BOTTOM_SECTION_START_Y,
            this.SECTION_WIDTH,
            this.SECTION_HEIGHT
        );

        // Draw all coins first (below pusher)
        if (this.coinImage.complete) {
            this.coins.forEach(coin => {
                this.ctx.drawImage(
                    this.coinImage,
                    coin.x,
                    coin.y + this.PUSHER_HEIGHT,  // Place coins below the pusher
                    this.COIN_SIZE,
                    this.COIN_SIZE
                );
            });
        }

        // Draw pusher bar on top of coins
        this.ctx.fillStyle = '#ff6b6b';
        this.ctx.fillRect(
            this.SECTION_START_X,
            this.TOP_SECTION_START_Y + this.pusherPosition,
            this.SECTION_WIDTH,
            this.PUSHER_HEIGHT
        );

        // Reset shadow for text
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        this.ctx.shadowOffsetX = 0;
        this.ctx.shadowOffsetY = 0;
    }
}

window.addEventListener('load', () => {
    new CoinPusher();
});
