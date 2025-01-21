let audioFile = querySelector('#audioFile') as HTMLInputElement

let recordButton = querySelector('#record-button') as HTMLButtonElement
let analyzeButton = querySelector('#analyze-button') as HTMLButtonElement
let playButton = querySelector('#play-button') as HTMLButtonElement

let result = querySelector('#result')

let speedInput = querySelector('#speed-input') as HTMLInputElement
let speedValue = querySelector('#speed-value') as HTMLSpanElement

let audio = querySelector('#audio') as HTMLAudioElement

let audioCanvas = querySelector('#audio-canvas') as HTMLCanvasElement
let audioContext = audioCanvas.getContext('2d')!

let progressCanvas = querySelector('#progress-canvas') as HTMLCanvasElement
let progressContext = progressCanvas.getContext('2d')!

let fftCanvas = querySelector('#fft-canvas') as HTMLCanvasElement
let fftContext = fftCanvas.getContext('2d')!


const startTimeInput = document.querySelector('#start-time-input') as HTMLInputElement;
const endTimeInput = document.querySelector('#end-time-input') as HTMLInputElement;
const period_frame = 120; // used as global variable

analyzeButton.onclick = analyzeAudio
audioFile.onchange = analyzeAudio

speedInput.oninput = updateSpeed
updateSpeed()

let width = 1200
let height = 220

audioCanvas.width = width
audioCanvas.height = height

progressCanvas.width = width
progressCanvas.height = height

fftCanvas.width = width
fftCanvas.height = height

audioCanvas.onclick = event => {
  let rect = audioCanvas.getBoundingClientRect()
  let x = event.clientX - rect.left
  let progress = x / width
  audio.currentTime = progress * audio.duration
}

recordButton.onclick = recordAudio

async function recordAudio() {
  let stream = await navigator.mediaDevices.getUserMedia({
    audio: true,
  })
  let audioContext = new AudioContext()
  let source = audioContext.createMediaStreamSource(stream)
  let analyzer = audioContext.createAnalyser()
  source.connect(analyzer)

  analyzer.fftSize = 2048
  let bufferLength = analyzer.frequencyBinCount
  let dataArray = new Float32Array(bufferLength)

  // TODO: take reference on https://www.tensorflow.org/tutorials/audio/simple_audio and https://github.com/lvillasen/Spectrogram
  function tick() {
    // analyzer.getFloatFrequencyData(dataArray)
    // let { min, max, range, normalized } = normalizeAudioData(dataArray)
    // let min = -165
    // let max = -55
    // let range = max - min
    // let normalized = dataArray.map(value => (value - min) / range)
    // result.textContent = `Min: ${min.toFixed(2)}, Max: ${max.toFixed(
    //   2,
    // )}, Range: ${range.toFixed(2)}`
    // drawFFT(normalized)

    analyzer.getFloatTimeDomainData(dataArray)
    let max = dataArray[0]
    let min = dataArray[0]
    for (let i = 0; i < bufferLength; i++) {
      let value = dataArray[i]
      if (value > max) max = value
      if (value < min) min = value
    }
    let range = max - min
    result.textContent = `Min: ${min.toFixed(2)}, Max: ${max.toFixed(
      2,
    )}, Range: ${range.toFixed(2)}`

    let canvas = fftCanvas
    let context = fftContext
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
      // context.fillStyle = 'red'
      // context.fillRect(x, y, 1, 1)
      x += sliceWidth
    }
    context.lineTo(canvas.width, canvas.height / 2)
    context.stroke()

    requestAnimationFrame(tick)
  }
  tick()
}

async function analyzeAudio() {
  let file = audioFile.files?.[0]
  if (!file) return
  console.log('Loaded audio file:', file.name)
  const ah_or_apk = file.name.toLowerCase().includes('ah') ? 1 : 0
  // get audio data
  let reader = new FileReader()
  reader.readAsArrayBuffer(file)
  await new Promise(resolve => {
    reader.onload = resolve
  })
  let arrayBuffer = reader.result as ArrayBuffer
  if (!arrayBuffer) return

  reader = new FileReader()
  reader.readAsDataURL(file)
  await new Promise(resolve => {
    reader.onload = resolve
  })
  let dataURL = reader.result as string
  if (!dataURL) return

  let audioContext = new AudioContext({
    sampleRate: 16000
  })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
  let duration = audioBuffer.duration
  let sampleRate = audioBuffer.sampleRate
  let channelCount = audioBuffer.numberOfChannels
  let frameLength = audioBuffer.length

  let audioData = getAudioData(audioBuffer)
// analyze raw audio data here


  let { max, min, range, normalized } = normalizeAudioData(audioData)
  let volume = getAudioVolume(audioData)
  let period_frame = estimate_voice_period(audioData, sampleRate)

  function avg(arr: Float32Array): number {
    return arr.reduce((sum, val) => sum + Math.abs(val-0.5)*2, 0) / arr.length;
  }
  
  console.log({ audioData, normalized })
  console.log('audio_before:', avg(normalized.slice(110809-1000, 110809)))
  console.log('audio_after:', avg(normalized.slice(110809, 110809+3000)))


// analyze data after normalized here
let totalDuration
  if (ah_or_apk == 1){
    totalDuration = detectaudiolength(normalized, sampleRate)
    console.log('a')
  }
  else{
    let timestamps = detectTimestamps(normalized, sampleRate)
    totalDuration = calculateTotalDuration(timestamps)
    console.log('b')
  }


  //console.log({ timestamps })

  result.textContent = Object.entries({
    'Duration': duration.toFixed(2) + 's',
    'Sample Rate': sampleRate / 1000 + 'kHz',
    'Channel Count': channelCount,
    'Frame Length': frameLength.toLocaleString(),
    'Min': min.toLocaleString(),
    'Max': max.toLocaleString(),
    'Range': range.toLocaleString(),
    'Volume': volume.toLocaleString(),
    'Voice Duration': totalDuration.toLocaleString(),
    'Period Frame': period_frame.toLocaleString(),
  })
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ')

  drawAudio(normalized)

  playButton.onclick = () => {
    audio.src = dataURL
    audio.playbackRate = speedInput.valueAsNumber
    audio.play()
    tick()
  }

  function tick() {
    if (audio.ended) {
      return
    }
    let progress = audio.currentTime / duration
    drawProgress(progress)
    requestAnimationFrame(tick)
  }
}








function getAudioData(audioBuffer: AudioBuffer) {
  let channelCount = audioBuffer.numberOfChannels
  if (channelCount == 1) {
    return audioBuffer.getChannelData(0)
  }
  let frameLength = audioBuffer.length

  let channels = Array.from({ length: channelCount }, (_, i) =>
    audioBuffer.getChannelData(i),
  )

  let audioData = new Float32Array(frameLength)
  for (let frame = 0; frame < frameLength; frame++) {
    let acc = 0
    for (let channel = 0; channel < channelCount; channel++) {
      acc += channels[channel][frame]
    }
    audioData[frame] = acc / channelCount
  }
  return audioData
}

function normalizeAudioData(audioData: Float32Array) {
  let max = audioData[0]
  let min = audioData[0]
  let frameLength = audioData.length
  for (let frame = 1; frame < frameLength; frame++) {
    let value = audioData[frame]
    if (value > max) max = value
    if (value < min) min = value
  }
  let range = max - min
  let normalized = audioData.map(value => (value - min) / range)
  return { max, min, range, normalized }
}

function getAudioVolume(audioData: Float32Array) {
  let max = Math.abs(audioData[0])
  let frameLength = audioData.length
  for (let frame = 1; frame < frameLength; frame++) {
    let value = Math.abs(audioData[frame])
    if (value > max) max = value
  }
  return max
}

function drawAudio(normalized: Float32Array) {
  drawPoints(audioCanvas, audioContext, normalized, 'red')
}

function drawPoints(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  points: Float32Array,
  color: string,
) {
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = color
  let frameLength = points.length
  for (let frame = 0; frame < frameLength; frame++) {
    let value = points[frame]
    let x = (frame / frameLength) * canvas.width
    let y = (1 - value) * canvas.height
    let width = 1
    let height = 1
    context.fillRect(x, y, width, height)
  }
}

function drawProgress(progress: number) {
  let canvas = progressCanvas
  let context = progressContext
  context.clearRect(0, 0, canvas.width, canvas.height)
  let left = progress * canvas.width
  let width = 1
  let height = canvas.height
  let top = 0
  context.fillStyle = 'blue'
  context.fillRect(left, top, width, height)
}

function drawFFT(fftData: Float32Array) {
  drawPoints(fftCanvas, fftContext, fftData, 'red')
}

function updateSpeed() {
  speedValue.textContent = speedInput.value
  audio.playbackRate = speedInput.valueAsNumber
}

type Timestamps = {
  start_time: number[]
  end_time: number[]
  volume_level: number[] // 1 | 0.5
}





function detectaudiolength(
  //description: detect the length of ah audio and identify different voice strength
  
    normalized: Float32Array,
    sampleRate: number,
  ){
    let frameLength = normalized.length
    let IDLE = 0
    let STARTED = 1
    let state = IDLE
    let level = 0
    let end_frame=0
    let start_frame=0
    let seq = normalized.map(value => Math.abs((value - 0.5) * 2));

    let voice_threshold = seq.reduce((acc, value) => acc + value, 0)/seq.length*1.2

    let silent_frame_count_range = 5000 // initial is 500,0.0312s 
    let expected_silent_time = Math.ceil(silent_frame_count_range/period_frame)
    let sound_frame_count_range = 5000 // initial is 500,0.0312s 
    let expected_sound_time = Math.ceil(sound_frame_count_range/period_frame)


    progressContext.clearRect(0, 0, progressCanvas.width, progressCanvas.height); // clear the progress canvas from previous iteration
    for (let frame = 0; frame < frameLength; frame++) {
      let value = Math.abs((normalized[frame] - 0.5) * 2) // 0-1
      if (value > voice_threshold) {
 
        if (state == IDLE){
          let check_sound_time = 0
    
          for(; check_sound_time < expected_sound_time; check_sound_time++){
            let temp_check_range = normalized.slice(check_sound_time*period_frame+frame,(check_sound_time+1)*period_frame+frame )
            
            if (temp_check_range.every(v => Math.abs((v - 0.5) * 2) < voice_threshold)){
              break 
            }
          }
        // console.log('chech times :', check_sound_time) 

          if (check_sound_time == expected_sound_time){

            state = STARTED  // Mark that we're now tracking a sound
            start_frame=frame
            //draw a line indicate the start of sound
            let x = (frame / frameLength) * progressCanvas.width
            let y  =0 
            let width = 1
            let height = progressCanvas.height
            progressContext.fillStyle = 'green'
            progressContext.fillRect(x,y,width,height)

          }
        }
        level = 1  // Set volume level to full
  

      } else {
        // <= 0.5
        if (state == STARTED) {
          let check_silent_time = 0
          for(; check_silent_time < expected_silent_time; check_silent_time++){
            let temp_check_range = normalized.slice(check_silent_time*period_frame+frame,(check_silent_time+1)*period_frame+frame )
          
            if (temp_check_range.some(v => Math.abs((v - 0.5) * 2) > voice_threshold)){
              break
            }
          }
          if (check_silent_time == expected_silent_time){

            state = IDLE
            end_frame=frame//draw a line indicate the end of sound
            let x = (frame / frameLength) * progressCanvas.width
            let y  =0 
            let width = 1
            let height = progressCanvas.height
            progressContext.fillStyle = 'blue'
            progressContext.fillRect(x,y,width,height)


          }
        }
        level = 0
      }

  // detect the large gap of different voice strength
    }



    for (let frame = start_frame+10000; frame < end_frame; frame+=200) {
      let prev_window = normalized.slice(Math.max(0, frame-3000), frame);
      let next_window = normalized.slice(frame, Math.min(frame+5000, frameLength));
      
    //  let prev_avg = prev_window.reduce((sum, val) => val > 0.5 ? sum + val : sum, 0) / prev_window.length;
    //  let next_avg = next_window.reduce((sum, val) => val > 0.5 ? sum + val : sum, 0) / next_window.length;
      
      // try use maximum value in a frame to detect the gap
      // Process previous window chunks
      // Split windows into chunks of 200 frames
     let prev_chunks = [];
     let next_chunks = [];
     for (let i = 0; i < prev_window.length; i += 200) {
      let chunk = prev_window.slice(i, Math.min(i + 200, prev_window.length));
      let maxVal = Math.max(...chunk);
      prev_chunks.push(maxVal);
      }
    
    // Process next window chunks
      for (let i = 0; i < next_window.length; i += 200) {
      let chunk = next_window.slice(i, Math.min(i + 200, next_window.length));
      let maxVal = Math.max(...chunk);
      next_chunks.push(maxVal);
      }
    
    // Calculate averages
      let prev_avg = prev_chunks.reduce((sum, val) => sum + Math.abs(val-0.5)*2, 0) / prev_chunks.length;
      let next_avg = next_chunks.reduce((sum, val) => sum + Math.abs(val-0.5)*2, 0) / next_chunks.length;

      if (frame == 110809){
        console.log('prev_avg:', prev_avg) 
        console.log('next_avg:', next_avg) 
      }

      let diff = Math.abs(prev_avg - next_avg) / prev_avg;
      if (diff > 0.6) {
        let x = (frame / frameLength) * progressCanvas.width
        let y  =0 
        let width = 1
        let height = progressCanvas.height
        progressContext.fillStyle = 'yellow'
        progressContext.fillRect(x,y,width,height)
        console.log('voice_threshold:', normalized.slice(frame-500 ,frame+1000 )) 
        console.log('pre:', prev_avg) 
        console.log('aft:', next_avg) 
        console.log('FRAMS:', frame) 
      }


    }





    let totalDuration = (end_frame-start_frame)/sampleRate
    return totalDuration

  }





function detectTimestamps(
//description:when frame value cross threshold, the status will only change if 
//the next certain length of frames also cross threshold


  normalized: Float32Array,
  sampleRate: number,
): Timestamps {
  let frameLength = normalized.length
  let timestamps: Timestamps = {
    start_time: [],
    end_time: [],
    volume_level: [],
  }


// get average duration of sound
  function calculateAverageDuration(timestamps: Timestamps): number {
  if (timestamps.start_time.length === 0 || timestamps.end_time.length === 0) {
    return 0;
  }

  let totalDuration = 0;
  const pairs = Math.min(timestamps.start_time.length, timestamps.end_time.length);
  
  for (let i = 0; i < pairs; i++) {
    totalDuration += timestamps.end_time[i] - timestamps.start_time[i];
  }

  return totalDuration / pairs;
  }

  function calculateAverageGapBetweenSounds(timestamps: Timestamps): number {
    if (timestamps.start_time.length <= 1 || timestamps.end_time.length <= 1) {
      return 0;
    }
  
    let totalGapDuration = 0;
    const pairs = Math.min(timestamps.start_time.length - 1, timestamps.end_time.length - 1);
    
    for (let i = 0; i < pairs; i++) {
      totalGapDuration += timestamps.start_time[i + 1] - timestamps.end_time[i];
    }
  
    return totalGapDuration / pairs;
  }


  let IDLE = 0
  let STARTED = 1
  let state = IDLE
  let level = 0
 // let period_frame = estimate_voice_period(audioData, sampleRate)
  let silent_frame_count_range = 200 // initial is 500,0.0312s 
  let expected_silent_time = Math.ceil(silent_frame_count_range/period_frame)
  let sound_frame_count_range = 200 // initial is 500,0.0312s 
  let expected_sound_time = Math.ceil(sound_frame_count_range/period_frame)
  

  let seq = normalized.map(value => Math.abs((value - 0.5) * 2));

  let voice_threshold = seq.reduce((acc, value) => acc + value, 0)/seq.length*1.5
  console.log('voice_threshold:', voice_threshold) 

  let lastAvgDuration = 0;
  let currentAvgDuration = 0;
  let currentAvgGap = 0;
  let maxIterations = 10;
  let iteration = 0;
  
  do {
  // iterate to get the optimal length of frames to detect voice status change
    progressContext.clearRect(0, 0, progressCanvas.width, progressCanvas.height); // clear the progress canvas from previous iteration
  
    lastAvgDuration = currentAvgDuration;
    timestamps = {
      start_time: [],
      end_time: [],
      volume_level: [],
    };
  
    for (let frame = 0; frame < frameLength; frame++) {
      let value = Math.abs((normalized[frame] - 0.5) * 2) // 0-1
      if (value > voice_threshold) {
        // assume start of sound require magnitude  > 0.5, 
        if (state == IDLE){
          let check_sound_time = 0
    
          for(; check_sound_time < expected_sound_time; check_sound_time++){
            let temp_check_range = normalized.slice(check_sound_time*period_frame+frame,(check_sound_time+1)*period_frame+frame )
            
            if (temp_check_range.every(v => Math.abs((v - 0.5) * 2) < voice_threshold)){
              break 
            }
          }
        // console.log('chech times :', check_sound_time) 

          if (check_sound_time == expected_sound_time){
            let timestamp = frame / sampleRate  // Convert current frame to seconds
            timestamps.start_time.push(timestamp)  // Record when sound started
            state = STARTED  // Mark that we're now tracking a sound

            //draw a line indicate the start of sound
            let x = (frame / frameLength) * progressCanvas.width
            let y  =0 
            let width = 1
            let height = progressCanvas.height
            progressContext.fillStyle = 'green'
            progressContext.fillRect(x,y,width,height)

          }
        }
        level = 1  // Set volume level to full
  

      } else {
        // <= 0.5
        if (state == STARTED) {
          let check_silent_time = 0
          for(; check_silent_time < expected_silent_time; check_silent_time++){
            let temp_check_range = normalized.slice(check_silent_time*period_frame+frame,(check_silent_time+1)*period_frame+frame )
          
            if (temp_check_range.some(v => Math.abs((v - 0.5) * 2) > voice_threshold)){
              break
            }
          }
          if (check_silent_time == expected_silent_time){
            let timestamp = frame / sampleRate
            timestamps.end_time.push(timestamp) 
            timestamps.volume_level.push(level)
            state = IDLE
            //draw a line indicate the end of sound
            let x = (frame / frameLength) * progressCanvas.width
            let y  =0 
            let width = 1
            let height = progressCanvas.height
            progressContext.fillStyle = 'blue'
            progressContext.fillRect(x,y,width,height)


          }
        }
        level = 0
      }
    }

 

  currentAvgDuration = calculateAverageDuration(timestamps);
  currentAvgGap = calculateAverageGapBetweenSounds(timestamps);
  console.log('Average sound duration:', currentAvgDuration.toFixed(3), 'seconds');

  // update status change conditions

  sound_frame_count_range = Math.min(Math.round(currentAvgDuration * sampleRate)/5,50000)

  if (currentAvgGap > 0.01){
    silent_frame_count_range = Math.min(   Math.max( sound_frame_count_range/10 , Math.max( Math.round(currentAvgGap * sampleRate)/10,200) )  ,50000)
    }
  else{
    silent_frame_count_range =  sound_frame_count_range/10
  } 

  expected_silent_time = Math.ceil(silent_frame_count_range/period_frame);
  expected_sound_time = Math.ceil(sound_frame_count_range/period_frame);
  console.log('silend_count:', silent_frame_count_range);
  console.log('frames_count:', sound_frame_count_range);
  console.log('diff:', Math.abs(currentAvgDuration - lastAvgDuration) )
  console.log('last:', lastAvgDuration )

  iteration++;
  if (sound_frame_count_range==50000) { // avoid the sound detection is too strict so that no voice start will be detected 
  iteration = maxIterations-1
  }  

  //if (timestamps.start_time.length == 1){
  // silent_frame_count_range = 10000
  //  expected_silent_time = Math.ceil(silent_frame_count_range/period_frame)
  //}
  //console.log('length:', timestamps.start_time.length )

  } while (
  iteration < maxIterations &&  (lastAvgDuration === 0 || // Skip first comparison
    Math.abs(currentAvgDuration - lastAvgDuration) / lastAvgDuration > 0.4) 

  )

  console.log(`Converged after ${iteration} iterations`);

  return timestamps
}

function querySelector(selector: string) {
  let element = document.querySelector(selector)
  if (!element) {
    throw new Error(`Element with selector ${selector} not found`)
  }
  return element
}

function calculateTotalDuration(timestamps: Timestamps): number {
  if (timestamps.start_time.length === 0 || timestamps.end_time.length === 0) {
    return 0;
  }
  
  // Get first start time and last end time
  const firstStart = timestamps.start_time[0];
  const lastEnd = timestamps.end_time[timestamps.end_time.length - 1];
  
  return lastEnd - firstStart;
}


function estimate_voice_period  (audioData: Float32Array, sampleRate: number) {

  // this FFT method is not stable in differenct section of the audio
  // consider use sliding window to get peak values, and get the average distance between peaks 

  let start_frame = Math.floor(startTimeInput.valueAsNumber * sampleRate)
  let end_frame = Math.floor(endTimeInput.valueAsNumber * sampleRate)
  console.log('sampleRate:', sampleRate)
  console.log('Sound start detected at frame:', start_frame) 
  console.log('Sound end detected at frame:', end_frame) 
  let detect_piece= audioData.slice(start_frame,end_frame)
  // convert audio data to be all positive 
  //let positive_piece = detect_piece.map(value => Math.abs(value))

  // Simple FFT implementation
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

  const fftResult = fft(Array.from(detect_piece));
 

  const magnitudes = fftResult.map(([re, im]: [number, number]) => Math.sqrt(re * re + im * im));
  const frequencies = Array.from({ length: magnitudes.length }, (_, i) => 
    (i * sampleRate) / detect_piece.length
  );

  let maxIndex = 0;
  for (let i = 1; i < magnitudes.length / 2; i++) {
    if (magnitudes[i] > magnitudes[maxIndex]) {
      maxIndex = i;
    }
  }

  const fundamentalFreq = frequencies[maxIndex];
  const period = Math.round(sampleRate / fundamentalFreq);


  return period;


  // this method does not work well, since the waveform is not steady during the whole length 
  // Find minimum in first sampleRate/2 frames
  // let maxMag1 = 0;
  // for (let i = 0; i < sampleRate/2; i++) {
  //       if (detect_piece[i] > detect_piece[maxMag1]) {
  //         maxMag1 = i;
  //       }
  // }
  // console.log('min value :', detect_piece[maxMag1]  )
  // // Test different window sizes
  // const winSizes = [30, 60, 90,120,150 ];
  // const diffList: number[] = [];

  // for (const w of winSizes) {
  //     let searchRange = detect_piece.slice(maxMag1+10, maxMag1 + w);
  //     // Find maximum in window
  //     console.log('searchRange :', searchRange) 
  //     let maxMag2 = 0

  //     for (let i = 1; i < searchRange.length; i++) {
  //         if (searchRange[i] > searchRange[maxMag2]) {
  //           maxMag2 = i;
  //         }
  //     }
  //     console.log('max is :', searchRange[maxMag2]) 
  //     // Calculate difference and add to list
  //     diffList.push(Math.abs(searchRange[maxMag2] - Math.abs( detect_piece[maxMag1] )   ));
  // }

  //  // Find best window size
  //  let minDiffIndex = 0;
  //  for (let i = 1; i < diffList.length; i++) {
  //      if (diffList[i] < diffList[minDiffIndex]) {
  //          minDiffIndex   = i;
  //      }
  //  }
  //  console.log('result detected at frame:', diffList) 
  //  console.log('result detected at frame:', winSizes[minDiffIndex]) 
  //  return winSizes[minDiffIndex];



   

}



analyzeAudio()
