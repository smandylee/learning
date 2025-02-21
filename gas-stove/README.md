# Gas Stove Simulator

A web-based gas stove simulator that lights up stove flames when it detects a "ta" sound through the microphone.

## Features

- Four interactive gas stove burners
- Real-time audio processing to detect "ta" sounds
- Animated flame effects
- Random burner selection for each detected sound
- Flames automatically turn off after 2 seconds

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open `index.html` in your web browser

## Usage

1. Click the "Start Listening" button to begin sound detection
2. Make a "ta" sound to light up a random stove burner
3. Each flame will automatically turn off after 2 seconds
4. Click "Stop Listening" to end the session

## Technical Details

- Uses the Web Audio API for sound processing
- Implements frequency analysis to detect "ta" sounds
- Written in TypeScript for better code organization and type safety
- CSS animations for flame effects
