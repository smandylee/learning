import * as tf from '@tensorflow/tfjs';

class GasStoveSimulator {
    private audioContext: AudioContext | null = null;
    private analyzer: AnalyserNode | null = null;
    private mediaStream: MediaStream | null = null;
    private source: MediaStreamAudioSourceNode | null = null;
    private isListening = false;
    private burner: HTMLElement;
    private flameContainers: { [key: string]: HTMLElement[] } = {
        outer: [],
        middle: [],
        inner: []
    };
    private activeFlames: Set<string> = new Set();
    private spectrogramCanvas: HTMLCanvasElement;
    private spectrogramCtx: CanvasRenderingContext2D;
    private debugInfo: HTMLElement;
    private lastTaDetectionTime = 0;
    private readonly TA_COOLDOWN_MS = 10;
    private readonly WINDOW_SIZE = 2048;
    private readonly HOP_SIZE = 512;
    private readonly MAX_FREQUENCY = 400;
    private readonly FLAMES_PER_RING = {
        outer: 20,
        middle: 20,
        inner: 20
    };
    private readonly ENERGY_THRESHOLD = 100;
    private readonly RELEASE_THRESHOLD = 50;
    private isCurrentlyTa = false;
    private hammingWindow: tf.Tensor1D;

    constructor() {
        this.initializeElements();
        this.setupEventListeners();
        this.setupSpectrogram();
        this.hammingWindow = tf.signal.hammingWindow(this.WINDOW_SIZE);
        this.createFlames();
    }

    private initializeElements() {
        this.burner = document.getElementById('burner') as HTMLElement;
        if (!this.burner) {
            throw new Error('Burner element not found');
        }

        const startButton = document.getElementById('start-button') as HTMLButtonElement;
        const stopButton = document.getElementById('stop-button') as HTMLButtonElement;
        if (!startButton || !stopButton) {
            throw new Error('Required buttons not found');
        }

        this.spectrogramCanvas = document.getElementById('spectrogram-canvas') as HTMLCanvasElement;
        this.debugInfo = document.getElementById('debug-info') as HTMLElement;
        if (!this.spectrogramCanvas || !this.debugInfo) {
            throw new Error('Required debug elements not found');
        }

        this.spectrogramCtx = this.spectrogramCanvas.getContext('2d')!;
    }

    private createFlames() {
        const rings = ['outer', 'middle', 'inner'] as const;
        const radii = { outer: 180, middle: 120, inner: 60 };

        rings.forEach(ring => {
            const ringContainer = document.createElement('div');
            ringContainer.className = 'flame-ring';
            
            for (let i = 0; i < this.FLAMES_PER_RING[ring as keyof typeof this.FLAMES_PER_RING]; i++) {
                const positionContainer = document.createElement('div');
                positionContainer.className = 'flame-position';
                
                const flame = document.createElement('div');
                flame.className = `flame ${ring}`;
                flame.id = `flame-${ring}-${i}`;
                
                // Calculate position around the circle
                const angle = (i / this.FLAMES_PER_RING[ring as keyof typeof this.FLAMES_PER_RING]) * 360;
                const radius = radii[ring as keyof typeof radii];
                
                // Convert angle to radians for Math.cos/sin
                const angleRad = (angle * Math.PI) / 180;
                
                // Calculate x and y position on the circle
                const x = Math.cos(angleRad) * radius;
                const y = Math.sin(angleRad) * radius;
                
                // Calculate rotation angle for the flame
                // Make flames point tangent to the circle (perpendicular to radius)
                // Add 180 because we want them to point outward, not inward
                let flameRotation = angle + 180;
                
                // Add upward bias that's stronger at the bottom and sides
                // This creates a swirling effect that curves upward
                const bottomBias = Math.sin(angleRad + Math.PI) * 60; // Maximum 60 degree adjustment at bottom
                flameRotation += bottomBias;
                
                // Position and rotate the flame
                positionContainer.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; // Center the flames
                flame.style.transform = `rotate(${flameRotation}deg)`;
                
                positionContainer.appendChild(flame);
                ringContainer.appendChild(positionContainer);
                this.flameContainers[ring].push(flame);
            }
            
            const container = document.createElement('div');
            container.className = 'flame-container';
            container.appendChild(ringContainer);
            this.burner.appendChild(container);
        });
    }

    private setupSpectrogram() {
        this.spectrogramCanvas.width = 1000;
        this.spectrogramCanvas.height = this.MAX_FREQUENCY;
        this.spectrogramCtx.fillStyle = 'black';
        this.spectrogramCtx.fillRect(0, 0, this.spectrogramCanvas.width, this.spectrogramCanvas.height);
    }

    private setupEventListeners() {
        const startButton = document.getElementById('start-button') as HTMLButtonElement;
        const stopButton = document.getElementById('stop-button') as HTMLButtonElement;

        startButton.addEventListener('click', () => this.startListening());
        stopButton.addEventListener('click', () => this.stopListening());
    }

    private async startListening() {
        try {
            this.audioContext = new AudioContext();
            this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
            this.analyzer = this.audioContext.createAnalyser();
            
            this.analyzer.fftSize = this.WINDOW_SIZE;
            this.analyzer.smoothingTimeConstant = 0.8;
            this.source.connect(this.analyzer);
            
            const startButton = document.getElementById('start-button') as HTMLButtonElement;
            const stopButton = document.getElementById('stop-button') as HTMLButtonElement;
            const status = document.getElementById('status');
            
            startButton.disabled = true;
            stopButton.disabled = false;
            if (status) status.textContent = 'Listening for "ta" sounds... Make "ta" sounds to light the stoves! Stop listening to reset all flames.';
            
            this.isListening = true;
            this.startAnalyzing();
        } catch (error) {
            console.error('Error accessing microphone:', error);
            const status = document.getElementById('status');
            if (status) status.textContent = 'Error accessing microphone. Please ensure microphone permissions are granted.';
        }
    }

    private stopListening() {
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach(track => track.stop());
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
        
        this.isListening = false;
        
        const startButton = document.getElementById('start-button') as HTMLButtonElement;
        const stopButton = document.getElementById('stop-button') as HTMLButtonElement;
        const status = document.getElementById('status');
        
        startButton.disabled = false;
        stopButton.disabled = true;
        if (status) status.textContent = 'Click "Start Listening" and make a "ta" sound to light the stoves! Click "Stop Listening" to turn off all flames.';
        
        this.activeFlames.clear();
        this.updateFlames();

        this.spectrogramCtx.fillStyle = 'black';
        this.spectrogramCtx.fillRect(0, 0, this.spectrogramCanvas.width, this.spectrogramCanvas.height);
        this.debugInfo.textContent = 'Waiting for audio input...';
    }

    private startAnalyzing() {
        if (!this.analyzer) return;

        const timeDomainBuffer = new Float32Array(this.WINDOW_SIZE);
        const frequencyData = new Uint8Array(this.analyzer.frequencyBinCount);
        let spectrogramX = 0;
        
        const analyze = () => {
            if (!this.isListening || !this.analyzer) return;
            
            this.analyzer.getFloatTimeDomainData(timeDomainBuffer);
            this.analyzer.getByteFrequencyData(frequencyData);

            // Update spectrogram less frequently
            if (spectrogramX % 2 === 0) {  // Only update every other frame
                tf.tidy(() => {
                    const frame = tf.mul(tf.tensor1d(timeDomainBuffer), this.hammingWindow);
                    const complexFrame = tf.complex(frame, tf.zerosLike(frame));
                    const fft = tf.spectral.fft(complexFrame);
                    const magnitudes = tf.abs(fft.slice([0], [this.WINDOW_SIZE / 2]));
                    return tf.div(tf.log1p(magnitudes), tf.log1p(tf.scalar(255)));
                }).data().then((logMagnitudes) => {
                    const imageData = this.spectrogramCtx.createImageData(1, this.MAX_FREQUENCY);
                    
                    for (let y = 0; y < this.MAX_FREQUENCY; y++) {
                        const value = Math.floor((logMagnitudes as Float32Array)[y] * 255);
                        const index = (this.MAX_FREQUENCY - y - 1) * 4;
                        imageData.data[index] = value;
                        imageData.data[index + 1] = value;
                        imageData.data[index + 2] = value;
                        imageData.data[index + 3] = 255;
                    }

                    this.spectrogramCtx.putImageData(imageData, spectrogramX, 0);
                });
            }

            spectrogramX = (spectrogramX + 1) % this.spectrogramCanvas.width;

            if (spectrogramX === 0) {
                const imageData = this.spectrogramCtx.getImageData(1, 0, this.spectrogramCanvas.width - 1, this.spectrogramCanvas.height);
                this.spectrogramCtx.putImageData(imageData, 0, 0);
            }

            const taFreqRange = {
                start: Math.floor(2000 / (this.audioContext!.sampleRate / this.analyzer.frequencyBinCount)),
                end: Math.floor(4000 / (this.audioContext!.sampleRate / this.analyzer.frequencyBinCount))
            };

            let taEnergy = 0;
            for (let i = taFreqRange.start; i < taFreqRange.end; i++) {
                taEnergy += frequencyData[i];
            }
            taEnergy /= (taFreqRange.end - taFreqRange.start);

            const now = Date.now();
            const timeSinceLastTa = now - this.lastTaDetectionTime;
            
            // State machine for ta sound detection
            if (!this.isCurrentlyTa && taEnergy > this.ENERGY_THRESHOLD && timeSinceLastTa > this.TA_COOLDOWN_MS) {
                // Start of a new ta
                this.isCurrentlyTa = true;
                this.onTaSound();
                this.lastTaDetectionTime = now;
            } else if (this.isCurrentlyTa && taEnergy < this.RELEASE_THRESHOLD) {
                // End of current ta
                this.isCurrentlyTa = false;
            }
            
            this.debugInfo.textContent = `Ta Energy: ${taEnergy.toFixed(2)} | Need: >${this.ENERGY_THRESHOLD} | Release: <${this.RELEASE_THRESHOLD} | State: ${this.isCurrentlyTa ? 'TA' : 'silent'} | Cooldown: ${timeSinceLastTa}ms/${this.TA_COOLDOWN_MS}ms`;

            requestAnimationFrame(analyze);
        };

        analyze();
    }

    private onTaSound() {
        const rings = ['outer', 'middle', 'inner'] as const;
        
        // Find the first ring that has unlit flames
        for (const ring of rings) {
            // Get all positions in this ring
            const ringPositions = Array.from({ length: this.FLAMES_PER_RING[ring as keyof typeof this.FLAMES_PER_RING] }, (_, i) => i);
            
            // Find the first unlit position in this ring
            const nextUnlitPosition = ringPositions.find(pos => !this.activeFlames.has(`${ring}-${pos}`));
            
            if (nextUnlitPosition !== undefined) {
                const flameId = `${ring}-${nextUnlitPosition}`;
                console.log(`Creating flame on ${ring} ring at position ${nextUnlitPosition} (following sequential order)`);
                this.activeFlames.add(flameId);
                this.updateFlames();
                
                return; // Exit after lighting one flame
            }
        }
        
        console.log('Cannot create flame: All flames are already lit!');
    }

    private updateFlames() {
        // Count flames in each ring
        const flameCounts = {
            outer: 0,
            middle: 0,
            inner: 0
        };

        Object.entries(this.flameContainers).forEach(([ring, flames]) => {
            flames.forEach((flame, i) => {
                const id = `${ring}-${i}`;
                const isActive = this.activeFlames.has(id);
                flame.classList.toggle('active', isActive);
                if (isActive) {
                    flameCounts[ring as keyof typeof flameCounts]++;
                }
            });
        });

        // Log active flames
        console.log('Active Flames:', Array.from(this.activeFlames));
        console.log('=== Flame Update ===');
        console.log(`Outer ring: ${flameCounts.outer}/${this.FLAMES_PER_RING.outer} flames lit`);
        console.log(`Middle ring: ${flameCounts.middle}/${this.FLAMES_PER_RING.middle} flames lit`);
        console.log(`Inner ring: ${flameCounts.inner}/${this.FLAMES_PER_RING.inner} flames lit`);
        console.log('==================');
    }
}

window.addEventListener('load', () => {
    new GasStoveSimulator();
});
