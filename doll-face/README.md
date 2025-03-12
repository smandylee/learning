# Doll Face Game

A fun interactive game where you can make a doll's face progressively happier by making "ka" sounds!

## How to Play

1. Click "Start Listening" to begin
2. Make a "ka" sound to increase the doll's happiness level
3. Each "ka" sound will make the doll progressively happier (5 levels total)
4. Click "Stop Listening" to reset the doll's face back to neutral

## Setup Instructions

1. Install dependencies:

```bash
npm install
```

2. Build the TypeScript code:

```bash
npm run build
```

3. Add your doll face images:
   Place 5 face images in the `faces` directory with the following names:

- poker.png (neutral face)
- slightly-happy.png (level 1)
- happy.png (level 2)
- very-happy.png (level 3)
- happiest.png (level 4)

4. Open `index.html` in your web browser to play!

## Technical Details

- Uses TensorFlow.js for audio processing
- Implements real-time audio analysis for "ka" sound detection
- Includes a spectrogram visualization for debugging
- Written in TypeScript for better code organization and type safety

## Requirements

- Modern web browser with microphone support
- Node.js and npm for development
