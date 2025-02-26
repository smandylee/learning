//since audio keep streaming, and if we analyze a buffer too long, the next coming buffer
//will be gong when we finish analsis and get the third buffer
import { array } from 'cast.ts';
import * as lamejs from 'lamejs';
import {
  button,
  canvas as canvasProxy,
  div,
  fragment,
  p,
  span,
  text,
} from 'dom-proxy'


let recordButton = querySelector('#record-button') as HTMLButtonElement
let stopButton = querySelector('#stop-button') as HTMLButtonElement

let audioCanvas = querySelector('#audio-canvas') as HTMLCanvasElement
let audioContext = audioCanvas.getContext('2d')!

let progressCanvas = querySelector('#progress-canvas') as HTMLCanvasElement
let progressContext = progressCanvas.getContext('2d')!

let timeDomainCanvas = querySelector('#time-domain-canvas') as HTMLCanvasElement
let timeDomainContext = timeDomainCanvas.getContext('2d')!

let frequencyCanvas = querySelector('#frequency-canvas') as HTMLCanvasElement
let frequencyContext = frequencyCanvas.getContext('2d')!

// Add new waveform canvas declaration
let waveformCanvas = querySelector('#waveform-canvas') as HTMLCanvasElement
let waveformContext = waveformCanvas.getContext('2d')!


let spectrogramCanvas = querySelector(
  '#spectrogram-canvas',
) as HTMLCanvasElement
let spectrogramContext = spectrogramCanvas.getContext('2d')!



let width = 1200
let height = 125

let freq_threshold=3
let history: number[] = []

//set up canvas
for (let canvas of document.querySelectorAll('canvas')) {
  canvas.width = width
  canvas.height = height
}



let canvas = canvasProxy({
  height: 100,
  style: {
    margin: '1rem',
    width: 'calc(100vw - 3rem)',
    // Add positioning to ensure it stays on top
    position: 'relative',
    zIndex: '999',
    order: -1  // Places it first in flex container
  },
})
let context = canvas.node.getContext('2d')!
let maxText = text('0')


function drawWaveform(points: Float32Array, detectedRanges: [number, number][]) {
  waveformContext.clearRect(0, 0, waveformCanvas.width, waveformCanvas.height);
  // Draw Y-axis grid and labels
  waveformContext.strokeStyle = 'lightgray';
  waveformContext.fillStyle = 'black';
  waveformContext.font = '10px Arial';
  waveformContext.textAlign = 'right';
  const binCount = 10;
  
  for (let i = 0; i <= binCount; i++) {
    const y = (i / binCount) * waveformCanvas.height;
    // Grid lines
    waveformContext.beginPath();
    waveformContext.moveTo(0, y);
    waveformContext.lineTo(waveformCanvas.width, y);
    waveformContext.stroke();
    // Labels (0.0 to 1.0 normalized values)
    const value = (1 - (i / binCount)).toFixed(1);
    waveformContext.fillText(value, 30, y + 3);
  }


  // Draw waveform points
  waveformContext.fillStyle = 'red';
  const frameLength = points.length;
  for (let frame = 0; frame < frameLength; frame++) {
    const value = points[frame];
    const x = (frame / frameLength) * waveformCanvas.width;
    const y = (1 - value) * waveformCanvas.height;
    waveformContext.fillRect(x, y, 1, 1);
  }

  // Draw detection markers
  waveformContext.fillStyle = 'blue';
  for (const [start, end] of detectedRanges) {
    // Convert sample positions to canvas coordinates
    const x1 = (start / frameLength) * waveformCanvas.width;
    const x2 = (end / frameLength) * waveformCanvas.width;
    
    // Draw vertical lines at start and end positions
    waveformContext.fillRect(x1, 0, 1, waveformCanvas.height);
    waveformContext.fillRect(x2, 0, 1, waveformCanvas.height);
  }
}



function drawFrequencyGraph(freqCounts: number[], framePositions: number[], detectedRanges: [number, number][]) {
  frequencyContext.clearRect(0, 0, frequencyCanvas.width, frequencyCanvas.height);
  
  // Draw Y-axis grid and labels
  frequencyContext.strokeStyle = 'lightgray';
  frequencyContext.fillStyle = 'black';
  frequencyContext.font = '10px Arial';
  frequencyContext.textAlign = 'right';
  
  // Find max frequency count for scaling
  const maxCount = Math.max(...freqCounts);
  const binCount = 10;
  
  for (let i = 0; i <= binCount; i++) {
    const y = (1 - (i / binCount)) * frequencyCanvas.height;
    frequencyContext.beginPath();
    frequencyContext.moveTo(0, y);
    frequencyContext.lineTo(frequencyCanvas.width, y);
    frequencyContext.stroke();
    
    const value = Math.round((i / binCount) * maxCount);
    frequencyContext.fillText(value.toString(), 30, y + 3);
  }

  // Draw frequency counts
  frequencyContext.fillStyle = 'green';
  const frameLength = framePositions[framePositions.length - 1] + 900; // Approximate total samples
  for (let i = 0; i < freqCounts.length; i++) {
    const x = (framePositions[i] / frameLength) * frequencyCanvas.width;
    const y = (1 - (freqCounts[i] / maxCount)) * frequencyCanvas.height;
    frequencyContext.fillRect(x, y, 2, 2);
  }

  // Draw detection markers
  frequencyContext.fillStyle = 'blue';
  for (const [start, end] of detectedRanges) {
    const x1 = (start / frameLength) * frequencyCanvas.width;
    const x2 = (end / frameLength) * frequencyCanvas.width;
    frequencyContext.fillRect(x1, 0, 1, frequencyCanvas.height);
    frequencyContext.fillRect(x2, 0, 1, frequencyCanvas.height);
  }
}






//give the cur position of mouse
audioCanvas.onclick = event => {
    let rect = audioCanvas.getBoundingClientRect()
    let x = event.clientX - rect.left
    let progress = x / width
    audio.currentTime = progress * audio.duration
  }

recordButton.onclick = recordAudio

//get configue value of the microphone
function getAudioCapabilities() {
let constraints = navigator.mediaDevices.getSupportedConstraints()
let { autoGainControl, echoCancellation, noiseSuppression } = constraints
return { autoGainControl, echoCancellation, noiseSuppression }
}


async function recordAudio() {

    //get stream
    let audioCapabilities = getAudioCapabilities()
    console.log('audioCapabilities:', audioCapabilities)
    let stream = await navigator.mediaDevices.getUserMedia({
      audio: audioCapabilities,
    })
    const audioContext = new AudioContext({
      latencyHint: 'interactive',
    })
    let source = audioContext.createMediaStreamSource(stream)
    let analyser = audioContext.createAnalyser()
    source.connect(analyser)
    let sampleRate = audioContext.sampleRate
    console.log('sampleRate:', audioContext.sampleRate)
    console.log('analyser:', analyser)
  
    /* Must be a power of 2 between 2^5 and 2^15, so one of:
       32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, and 32768. */
    // this is the buffer size, half of it is the frame size
    analyser.fftSize = 8192 // default is 2048
  
    /* 0 is the loudest possible value */
    // analyser.minDecibels = -90 // default is -100
    // analyser.maxDecibels = -10 // default is -30
  
    /* Between 0 and 1. (0 meaning no time averaging) */
    // analyser.smoothingTimeConstant = 0.85 // default is 0.8

    //save speaking data for detected word then run analyze on it
    //a buffer might contain 1 or more audio trunks,if the trunks are consecutive
    //because the classification require full audio span  

    let his_buffer: { data: Blob, timestamp: number }[] = []; // History buffer to store voice chunks
    let startTime: number | null = null; // Track the start time of the recording
    let detected_voice: { start: number, end: number }[] = []; // Store detected voice segments
    const voice_threshold = 0.5; // Threshold for detecting voice (adjust as needed)
    const consecutive_threshold = 5; // Minimum number of consecutive chunks to consider as voice
    

    // Add MediaRecorder
    //const mediaRecorder = new MediaRecorder(stream)
    const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
    //const chunks: Blob[] = []
    const chunks: { data: Blob, timestamp: number }[] = []; // Store chunks with timestamps
    const chunkInterval = 50; // Capture a chunk every 1 second (1000ms), 1/20 second


    mediaRecorder.ondataavailable = async (e) => {
        if (startTime === null) {
            startTime = Date.now(); // Set start time on first chunk
        }
        const elapsedTime = Date.now() - startTime; // Calculate elapsed time
        chunks.push({ data: e.data, timestamp: elapsedTime }); // Store chunk with timestamp
        //chunks.push(e.data)

        //analyze this chunk,decide if this is a voice trunk, if yes push to history buffer
        //let tmp_data= e.data
  


        // const arrayBuffer = await e.data.arrayBuffer();
        // const audioContext = new AudioContext();
        // const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        // const channelData = audioBuffer.getChannelData(0); // Get the first channel

        
        // //use both time and frequency domain constrain
        // const { maxMagnitude, averageMagnitude } = timedomainFeature(channelData);

        // //max_magnitude,avg_magnitude=timedomainFeature(tmp_data)
        // if (maxMagnitude > voice_threshold) {
        //     // If it's a voice chunk, append to history buffer
        //     his_buffer.push({ data: e.data, timestamp: elapsedTime });
        // } else {
        //     // If not a voice chunk, check if the buffer exceeds the consecutive threshold
        //     if (his_buffer.length >= consecutive_threshold) {
        //         // Update the state of the buffer
        //         const startTimestamp = his_buffer[0].timestamp; // Start time of the buffer
        //         const endTimestamp = his_buffer[his_buffer.length - 1].timestamp; // End time of the buffer

        //         // Push the start and end timestamps to detected_voice
        //         detected_voice.push({ start: startTimestamp, end: endTimestamp });

        //         // Concatenate the history buffer to a full array for further analysis
        //         const analyzed_buffer = his_buffer.map(chunk => chunk.data);

        //         // (Optional) Give a score to the finished buffer based on task
        //         // const score = analyzeBuffer(analyzed_buffer);
        //     }
        //     // Clear the history buffer
        //     his_buffer = [];
        // }    




    //console.log('c',e.data)
    }

    mediaRecorder.start(chunkInterval); // Start with a timeslice
   
    mediaRecorder.onstop = async () => {
    const blob = new Blob(chunks.map(chunk => chunk.data), { type: 'audio/mp3' })
    //convertAndSaveMP3(blob)
    console.log('b',blob)

    // Convert to audio buffer
    const arrayBuffer = await blob.arrayBuffer()
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
    
    // Verify sample rate
    console.log('Sample rate:', audioBuffer.sampleRate) // Should be 48000
    console.log('Duration:', audioBuffer.duration) // Should match recording time
    

    // Get time domain data (PCM samples)
    const timeDomainData = audioBuffer.getChannelData(0) // Float32Array


    // Normalize by max value
    let maxValue = 0;
    for (let i = 0; i < timeDomainData.length; i++) {
        const absValue = Math.abs(timeDomainData[i]);
        if (absValue > maxValue) {
            maxValue = absValue;
        }
    }

    let norm_timedata = timeDomainData.map(value => value / maxValue)
      

    // start analyzing here
    console.log('Starting analysis...')
    //time domain check
    let [max_seq,length,max_position] =window_volumn(timeDomainData, sampleRate,900)
    console.log('maxseqq',max_seq)
    let detected_range_time = findImpulseRanges(max_seq,max_position,length,0.2,1,1)
    console.log('timerage',detected_range_time)





    //frequency domain check
    let [fre_seq,frame_length,position] =slide_window_fft(timeDomainData, sampleRate,900,5000)
    let detected_range_freq = findImpulseRanges(fre_seq,position,frame_length,5,1,1)
    drawFrequencyGraph(fre_seq, position, detected_range_freq)  // Add this line

    drawWaveform(norm_timedata,detected_range_time)


//combine two domain and get final timestamp

    }
    //mediaRecorder.start()


    let bufferLength = analyser.frequencyBinCount
    let dataArray = new Float32Array(bufferLength)
  
    // TODO: take reference on https://www.tensorflow.org/tutorials/audio/simple_audio and https://github.com/lvillasen/Spectrogram
    // reference: https://mdn.github.io/voice-change-o-matic-float-data/






    function tick() {
      analyser.getFloatTimeDomainData(dataArray)
      drawTimeDomain(dataArray)
      //console.log('data',dataArray)
      analyser.getFloatFrequencyData(dataArray)
      //drawFrequency(dataArray)
  
      timer=requestAnimationFrame(tick)
    }
    let timer=requestAnimationFrame(tick)

    stopButton.onclick = () => {
        cancelAnimationFrame(timer)
        mediaRecorder.stop()  // Stop recording first
        stream.getTracks().forEach(track => {
          track.stop()
          stream.removeTrack(track)
        })
    
      }


  return 

  }







function querySelector(selector: string) {
    let element = document.querySelector(selector)
    if (!element) {
      throw new Error(`Element with selector ${selector} not found`)
    }
    return element
  }
  

  
function drawTimeDomain(dataArray: Float32Array) {
    let bufferLength = dataArray.length
    let canvas = timeDomainCanvas
    let context = timeDomainContext
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.lineWidth = 2
    context.strokeStyle = 'rgb(0 0 0)'
    context.beginPath()
    let sliceWidth = canvas.width / bufferLength
    let x = 0
    for (let i = 0; i < bufferLength; i++) {
      let value = dataArray[i] + 1
      let y = value * (canvas.height / 2)
      if (i === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
      x += sliceWidth
    }
    context.lineTo(canvas.width, canvas.height / 2)
    context.stroke()
 
  }


// Add this new function
function convertAndSaveMP3(blob: Blob) {
    const reader = new FileReader()
    reader.onload = async (e) => {
        const arrayBuffer = e.target?.result as ArrayBuffer
        const wavData = new Int16Array(arrayBuffer)
        
        // Convert to MP3 using lamejs
        const mp3encoder = new lamejs.Mp3Encoder(1, 44100, 128)
        const mp3Data = mp3encoder.encodeBuffer(wavData)
        const finalMP3 = mp3encoder.flush()
        
        const mp3Blob = new Blob([mp3Data, finalMP3], { type: 'audio/mp3' })
        const url = URL.createObjectURL(mp3Blob)
        
        // Create download link
        const a = document.createElement('a')
        a.href = url
        a.download = 'recording.mp3'
        a.click()
        URL.revokeObjectURL(url)
    }
    reader.readAsArrayBuffer(blob)
}


function timedomainFeature(dataArray: Float32Array){

    //compute max and average value 
    let sum = 0;
    let max = -Infinity;

    for (let i = 0; i < dataArray.length; i++) {
        const magnitude = Math.abs(dataArray[i]);
        sum += magnitude;
        if (magnitude > max) {
            max = magnitude;
        }
    }

    return {
        maxMagnitude: max,
        averageMagnitude: sum / dataArray.length
    };
    
}

//compuyte fft of each window, and high frequency value counts 
function slide_window_fft(audioData: Float32Array, sampleRate: number,window_size: number,freq_threshold:number){


  let frameLength = audioData.length
  let freq_list = [];
  let frame_position = [];
  
  // Analyze each chunk
  for (let frame = 0; frame < frameLength; frame += window_size) {
    // Get chunk of audio data
    let chunk_end = Math.min(frame + window_size, frameLength);
    let detect_piece = audioData.slice(frame, chunk_end);
    
    // Perform FFT on this chunk
    const fftResult = fft(Array.from(detect_piece));
    
    // Calculate magnitudes and frequencies for this chunk
    const magnitudes = fftResult.map(([re, im]: [number, number]) => Math.sqrt(re * re + im * im));
    const frequencies = Array.from({ length: magnitudes.length }, (_, i) => 
      (i * sampleRate) / detect_piece.length
    );

    // Only keep the first half of the frequencies and magnitudes
    const halfLength = Math.floor(magnitudes.length / 2);
    const halfMagnitudes = magnitudes.slice(0, halfLength);
    //const maxMagnitude = Math.max(...halfMagnitudes); // Find the maximum magnitude
    //const normalizedHalfMagnitudes = maxMagnitude === 0 
    //  ? halfMagnitudes.map(() => 0) 
    //  : halfMagnitudes.map(mag => mag / maxMagnitude);
    const halfFrequencies = frequencies.slice(0, halfLength);
    //console.log('normalizedHalfMagnitudes',halfFrequencies)
    //average of magnitude weighted frequency

    //const weighted_freq = halfFrequencies.map((freq, index) => freq * normalizedHalfMagnitudes[index]); // Element-wise multiplication
    //const sumNormalized = normalizedHalfMagnitudes.reduce((sum, value) => sum + value, 0);
    //const average_weighted_freq = sumNormalized > 0 
    //    ? weighted_freq.reduce((sum, value) => sum + value, 0) / sumNormalized // Calculate average
    //    : 0; // Default value if sum is zero
    
    //compute the high freq and some magnitude counts of each window
    const t = halfMagnitudes.filter((_, index) => halfFrequencies[index] > freq_threshold);



    // Calculate weighted average frequency
    let weightedSum = 0;
    let totalMagnitude = 0;
    for (let i = 0; i < halfFrequencies.length; i++) {
        weightedSum += halfFrequencies[i] * halfMagnitudes[i];
        totalMagnitude += halfMagnitudes[i];
    }
    const averageWeightedFreq = totalMagnitude !== 0 
        ? weightedSum / totalMagnitude 
        : 0;
    
    //freq_list.push(averageWeightedFreq);


    freq_list.push(t.filter(value => value > 0.05).length);
    
    //freq_list.push(average_weighted_freq);
    frame_position.push(frame); // Convert frame to time
  }

  // Normalize the freq_list
 // const maxFreq = Math.max(...freq_list.filter(freq => !isNaN(freq)));

  //if (maxFreq === 0) {
  //  freq_list = freq_list.map(() => 0); // Avoid division by zero
  //} else {
  //  freq_list = freq_list.map(freq => freq / maxFreq); // Normalize frequencies
  //}

//freq_list is the high freq counts,frame_position mark the position of each window

return [freq_list, frameLength,frame_position];

  
}
//minduration is min frame of up range, minbelow is min frame for low range,each frame is a window of FFT
//threshol is the min value to be voice
function findImpulseRanges(values: number[], frame_pos:number[],audiolength:number,threshold: number, minBelow: number = 2, minDuration: number = 3): [number, number][] {
  const ranges: [number, number][] = [];
  let inImpulse = false;
  let startTime: number | null = null;
  let belowCount = 0;

  for (let i = 0; i < values.length; i++) {
      const value = values[i];
      if (inImpulse) {
          if (value < threshold) {
              belowCount++;
              if (belowCount >= minBelow) {
                  // End the impulse at the index before the consecutive belows
                  const endTime = i - minBelow;
                  // Check if the duration is greater than or equal to minDuration
                  if ((endTime - (startTime as number) + 1) >= minDuration) {
                      // starttime and endtime is index, use frame_pos to get oringal position
                      ranges.push([ frame_pos[startTime] , frame_pos[endTime]]);
                      //console.log('dasf',frame_pos[startTime])

                  }
                  inImpulse = false;
                  belowCount = 0;
              }
          } else {
              belowCount = 0; // Reset counter if value rises again
          }
      } else {
          if (value >= threshold) {
              startTime = i;
              inImpulse = true;
              belowCount = 0;
          }
      }
  }

  // Handle the case where the data ends while in an impulse
  if (inImpulse && startTime !== null) {
      const endTime = values.length - 1;
      if ((endTime - startTime + 1) >= minDuration) {
        // starttime and endtime is index, use frame_pos to get oringal position 
        ranges.push([ frame_pos[startTime] , frame_pos[endTime]]);
      }
  }
  //eliminate the ranges that are too short, which could be noise
  // Step 1: Compute the average range length
  let totalRange = 0;
  for (let i = 0; i < ranges.length; i++) {
      totalRange += (ranges[i][1] - ranges[i][0]);
  }
  let avgRange = totalRange / ranges.length;

  // Step 2: Filter valid ranges based on the average
  let validRanges: [number, number][] = [];
  for (let i = 0; i < ranges.length; i++) {
      if (ranges[i][1] - ranges[i][0] >= avgRange*0.5) {
          validRanges.push(ranges[i]);
      }
  }

  // Output the valid ranges
  console.log('Average Range:', avgRange);
  console.log('Valid Ranges:', validRanges);


  //plot the lines
  // for (let i = 0; i < validRanges.length; i++) {

  //   let x1 = (validRanges[i][0] / audiolength) * progressCanvas.width
  //   //console.log('sss',validRanges[i][0])
  //   let y  = 0 
  //   let width = 1
  //   let height = progressCanvas.height
  //   progressContext.fillStyle = 'blue'
  //   progressContext.fillRect(x1, y, width, height)

  //   let x2 = (validRanges[i][1] / audiolength) * progressCanvas.width
  //   //console.log('eee',validRanges[i][1])
  //   progressContext.fillStyle = 'blue'
  //   progressContext.fillRect(x2, y, width, height)

  // }

  return validRanges;
}

function window_volumn(dataArray:Float32Array, sampleRate: number,window_size: number){
  let frameLength = dataArray.length;
  let maxVolumes: number[] = [];
  let framePositions: number[] = [];
  
  // Analyze each chunk
  for (let frame = 0; frame < frameLength; frame += window_size) {
      // Get chunk of audio data
      let chunk_end = Math.min(frame + window_size, frameLength);
      let audioChunk = dataArray.slice(frame, chunk_end);
      
      // Calculate maximum volume in this window
      const maxVolume = Math.max(...Array.from(audioChunk).map(Math.abs));
      maxVolumes.push(maxVolume);
      framePositions.push(frame);
  }

  return [maxVolumes, frameLength, framePositions];

}




function fft(signal: number[]): Array<[number, number]> {
  const N = signal.length;
  if (!signal || N === 0) return [];
  if (N === 1) return [[signal[0], 0]];

  // Pad array to power of 2
  const nextPow2 = Math.pow(2, Math.ceil(Math.log2(N)));
  const paddedSignal = [...signal];
  while (paddedSignal.length < nextPow2) {
    paddedSignal.push(0);
  }

  const even = fft(paddedSignal.filter((_, i) => i % 2 === 0));
  const odd = fft(paddedSignal.filter((_, i) => i % 2 === 1));
  const result: Array<[number, number]> = new Array(paddedSignal.length);

  for (let k = 0; k < paddedSignal.length / 2; k++) {
    if (!even[k] || !odd[k]) continue;
    
    const angle = -2 * Math.PI * k / paddedSignal.length;
    const twiddle: [number, number] = [Math.cos(angle), Math.sin(angle)];
    const oddReal = odd[k][0] * twiddle[0] - odd[k][1] * twiddle[1];
    const oddImag = odd[k][0] * twiddle[1] + odd[k][1] * twiddle[0];
    
    result[k] = [even[k][0] + oddReal, even[k][1] + oddImag];
    result[k + paddedSignal.length/2] = [even[k][0] - oddReal, even[k][1] - oddImag];
  }
  return result;
}



function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}