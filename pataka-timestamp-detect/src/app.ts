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

let frameDisplay = querySelector('#frame-display') as HTMLSpanElement;

const startTimeInput = document.querySelector('#start-time-input') as HTMLInputElement;
const endTimeInput = document.querySelector('#end-time-input') as HTMLInputElement;
const period_frame = 120; // used as global variable

const lowFreq = 60;  // minimum frequency to analyze
const highFreq = 400;  // maximum frequency to analyze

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
  const pitch = file.name.toLowerCase().includes('pit') ? 1 : 0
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


// analyze data after normalized here
let totalDuration;
let startFrame;
let endFrame;
// cut the head and tail to reduce noise
audioData = audioData.slice(8000, -8000)

// run functions
if (ah_or_apk == 1 || pitch == 1){
    ({ totalDuration, startFrame, endFrame } = detectaudiolength(normalized, sampleRate));
    console.log('a');
}
else{
    //let timestamps = detectTimestamps(normalized, sampleRate);
    //totalDuration = calculateTotalDuration(timestamps);
    //let [fre_seq,frame_length,position] =slide_window_fft(audioData, sampleRate,300)
    // console.log('fre_seq',fre_seq)
    // console.log('frame_length',frame_length)
    // console.log('position',position)
    //let detected_range = findImpulseRanges(fre_seq,position,frame_length,1,1)
    //console.log('detected_range',detected_range)
    // //detectTimestamps_dualwords(normalized, sampleRate);
    // drawFFT_frew(audioData, sampleRate,0,30000)
    const [voicedRanges, noiseRanges] = detectVoiceRegions(audioData, 16000);
    console.log("noiseRanges",noiseRanges)

    // Assuming previous detection of noise ranges
    // Apply noise reduction
    const cleanedAudio = reduceNoiseFloat32(
        audioData,
        16000,
        noiseRanges
    );

    import Meyda from 'meyda';

    // ... existing audio context setup ...
    const features = Meyda.extract('mfcc', cleanedAudio, {
      sampleRate: 16000,
      windowLength: frame_length,
      hopLength: hop_length,
      numberOfMFCCCoefficients: 13
    });
    
    const mfccFeatures: { [key: string]: number[] } = {};
    for (let i = 0; i < 13; i++) {
      mfccFeatures[`mfcc_${i}`] = features.mfcc[i];
    }





    let [max_seq,length,max_position] =window_volumn(cleanedAudio, 16000,900)
    const detected_range = findImpulseRangesTS(
      max_seq,
      max_position,
      cleanedAudio.length,
      16000,
      "sample.wav",
      0.17, //treshold
      1, //min below
      2  //min duration
  );


    console.log('b');
}

detect_audio_level_breaks(startFrame,endFrame,normalized,sampleRate)

test(audioData, sampleRate,startFrame,endFrame)
  //plotFFTDistribution(frequencies, magnitudes)  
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
   // 'Voice Duration': totalDuration.toLocaleString(),
    'Period Frame': period_frame.toLocaleString(),
  })
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ')

  drawAudio(normalized)
  //drawAudio(normalized.slice(83633-20000, 83633+10000))
  //console.log('ssssss', normalized.slice(83633-200, 83633+100))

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
    let progress = audio.currentTime / duration;
    let currentFrame = Math.floor(progress * frameLength); // Convert time to frame number
    frameDisplay.textContent = `Current Frame: ${currentFrame}`;
    drawProgress(progress);
    requestAnimationFrame(tick);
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
    let seq = normalized.map(value => Math.abs((value - 0.5) * 2));//convert to 0-1, and only keep the peaks in of  each period
    
    seq = new Float32Array(Array.from({ length: Math.ceil(seq.length / period_frame) }, (_, i) => {
      let start = i * period_frame;
      let end = Math.min((i + 1) * period_frame, seq.length);
      let window = seq.slice(start, end);
      return Math.max(...window);
    }).flatMap(val => Array(period_frame).fill(val)));
    seq = seq.slice(0, normalized.length); // Trim any excess values


    let sortedSeq = Array.from(seq).sort((a, b) => a - b);
    let medianValue = sortedSeq[Math.floor(sortedSeq.length / 2)];
    let voice_threshold = seq.reduce((acc, value) => acc + value, 0)/seq.length
    voice_threshold = (voice_threshold+medianValue)/2*0.8
    let start_threshold = seq.reduce((acc, value) => acc + value, 0)/seq.length*0.8

    console.log('voice_threshold:', start_threshold)
    let silent_frame_count_range = 5000 // initial is 500,0.0312s 
    let expected_silent_time = Math.ceil(silent_frame_count_range/period_frame)
    let sound_frame_count_range = 20000 // initial is 500,0.0312s 
    let expected_sound_time = Math.ceil(sound_frame_count_range/period_frame)
    let start_positiom=[]
    let end_positiom=[]
    //let largest_volume = seq.reduce((max, val) => Math.max(max, val), seq[0]);
    let largest_volume = sortedSeq[Math.floor(sortedSeq.length*0.95)]
    //console.log('largest_volume:', largest_volume)
    
    progressContext.clearRect(0, 0, progressCanvas.width, progressCanvas.height); // clear the progress canvas from previous iteration
    for (let frame = 0; frame < frameLength; frame+=period_frame) {
      
      let value =   seq[frame]     //Math.abs((normalized[frame] - 0.5) * 2) // 0-1
      //console.log('value:', value)
      if (  value > start_threshold ) {
       
        let pre_state =  seq.slice(  Math.max(0,frame-1000),frame)
        let belowThresholdCount = pre_state.reduce((count, v) => v < start_threshold ? count + 1 : count, 0);
       
        let next_state = seq.slice(frame,frame+3000)
        // maybe the below tresh is not good ,belowThresholdCount / pre_state.length >= 0.8
        
        //console.log('pre:', (pre_state.reduce((sum, val) => sum + val, 0) / pre_state.length))
        //console.log('post:',Math.max(...next_state))

        if ((pre_state.reduce((sum, val) => sum + val, 0) / pre_state.length) / Math.max(...next_state) < 0.5) {
          let check_sound_time = 0
          let check_flag=0
          let max_exist=0
          for(; check_sound_time < expected_sound_time; check_sound_time++){
            let temp_check_range = seq.slice(check_sound_time*period_frame+frame,(check_sound_time+1)*period_frame+frame )
            
            if (  Math.max(...temp_check_range)  > start_threshold)  {
              check_flag++ 
            }
            if (Math.max(...temp_check_range) > largest_volume*0.4){
              max_exist++
            }
          }
       //console.log('check_flag:', check_flag)
       //console.log('expected:', expected_sound_time)
       //console.log('check_flag:', check_flag)
       //console.log('max:', max_exist)



          if (check_flag > 0.5*expected_sound_time && max_exist > 1 ){

            state = STARTED  // Mark that we're now tracking a sound
            start_frame=frame
            start_positiom.push(frame)
            //draw a line indicate the start of sound
            //let x = (frame / frameLength) * progressCanvas.width
            //let y  =0 
            //let width = 1
            //let height = progressCanvas.height
            //progressContext.fillStyle = 'green'
            //progressContext.fillRect(x,y,width,height)
            //console.log('draw:', frame)
          }
        }
        level = 1  // Set volume level to full
  




      } else {
        // <= 0.5
        if (state == STARTED) {
          let initialSeqSorted = Array.from(seq.slice(0, start_positiom[0])).sort((a, b) => a - b);
          let drop_threshold = initialSeqSorted[Math.floor(initialSeqSorted.length / 2.5)];
          //drop treshold is the median of expected noise

          //let drop_threshold = seq.slice(0,start_positiom[0]).reduce((acc, value) => acc + value, 0)/start_positiom[0]

          //console.log('drop_threshold:', drop_threshold)
          let check_silent_time = 0
          let check_flag=0
          for(; check_silent_time < expected_silent_time; check_silent_time++){
            let temp_check_range = seq.slice(check_silent_time*period_frame+frame,(check_silent_time+1)*period_frame+frame )
          
            if ( Math.max(...temp_check_range)  < drop_threshold){
              check_flag++
            }
          }
          if (check_flag > 0.8*expected_silent_time){

            state = IDLE
            end_frame=frame//draw a line indicate the end of sound
            end_positiom.push(frame)
            //let x = (frame / frameLength) * progressCanvas.width
            //let y  =0 
            //let width = 1
            //let height = progressCanvas.height
            //progressContext.fillStyle = 'blue'
            //progressContext.fillRect(x,y,width,height)


          }
        }
        level = 0
      }

  // detect the large gap of different voice strength
    }
    // draw the start and end of sound

    let x = (start_positiom[0] / frameLength) * progressCanvas.width
    let y  =0 
    let width = 1
    let height = progressCanvas.height
    progressContext.fillStyle = 'green'
    progressContext.fillRect(x,y,width,height)

    x = (end_positiom[end_positiom.length-1] / frameLength) * progressCanvas.width
    y  =0 
    progressContext.fillStyle = 'blue'
    progressContext.fillRect(x,y,width,height)

    let totalDuration = (end_positiom[end_positiom.length-1]-start_positiom[0])/sampleRate

    return {
      totalDuration,
      startFrame: start_positiom[0],
      endFrame: end_positiom[end_positiom.length-1]
    }
  }
//detect the magnitude breaks of ah audio
function detect_audio_level_breaks(
  start_frame: number,
  end_frame: number,
  normalized: Float32Array,
  sampleRate: number,
){
    type Breaktype = {
      pre_avg: number[];
      next_avg: number[];
      timestamp: number[];
      chunks: number[][];
    }

    let breaks: Breaktype = {
      pre_avg: [],
      next_avg: [],
      timestamp: [],
      chunks:[],
    }
    let frameLength = normalized.length
    
    let seq = normalized.map(value => Math.abs((value - 0.5) * 2));//convert to 0-1, and only keep the peaks in of  each period
    
    seq = new Float32Array(Array.from({ length: Math.ceil(seq.length / period_frame) }, (_, i) => {
      let start = i * period_frame;
      let end = Math.min((i + 1) * period_frame, seq.length);
      let window = seq.slice(start, end);
      return Math.max(...window);
    }).flatMap(val => Array(period_frame).fill(val)));
    seq = seq.slice(0, normalized.length); // Trim any excess values


    let last_break=start_frame
    let cur_break=start_frame
    for (let frame = start_frame+10000; frame < end_frame-30000; frame+=200) {
      let prev_window = seq.slice(last_break, frame);
      let next_window = seq.slice(frame, Math.min(frame+10000, frameLength));
      

    //  let prev_avg = prev_window.reduce((sum, val) => val > 0.5 ? sum + val : sum, 0) / prev_window.length;
    //  let next_avg = next_window.reduce((sum, val) => val > 0.5 ? sum + val : sum, 0) / next_window.length;
      
      // try use maximum value in a frame to detect the gap
      // Process previous window chunks
      // Split windows into chunks of 200 frames
     let prev_chunks = [];
     let next_chunks = [];
     for (let i = 0; i < prev_window.length; i += 500) {
      let chunk = prev_window.slice(i, Math.min(i + 500, prev_window.length));
      let maxVal = Math.max(...chunk);
      prev_chunks.push(maxVal);
      }
    
    // Process next window chunks
     for (let i = 0; i < next_window.length; i += 500) {
      let chunk = next_window.slice(i, Math.min(i + 500, next_window.length));
      let maxVal = Math.max(...chunk);
      next_chunks.push(maxVal);
      }
    
    // Calculate averages
      let prev_avg = prev_chunks.reduce((sum, val) => sum + val, 0) / prev_chunks.length;
      let next_avg = next_chunks.reduce((sum, val) => sum + val, 0) / next_chunks.length;

      //if (frame == 110809){
      //  console.log('prev_avg:', prev_avg) 
      //  console.log('next_avg:', next_avg) 
      //}

      let diff = Math.abs(prev_avg - next_avg) / Math.max(prev_avg,next_avg);
      let cur_diff_drop = Math.abs(seq[frame]-Math.max(...seq.slice(frame-3500,frame)) )/Math.max(seq[frame],Math.max(...seq.slice(frame-3500,frame)))
      let cur_diff_rise = Math.abs(seq[frame]-Math.max(...seq.slice(frame,frame+3500)) )/Math.max(seq[frame],Math.max(...seq.slice(frame,frame+3500)))
      if (diff > 0.4  &&  ( cur_diff_drop>0.4 || cur_diff_rise>0.3 ) ) {
        last_break=cur_break
        cur_break=frame
        breaks.pre_avg.push(prev_avg)
        breaks.next_avg.push(next_avg)
        breaks.timestamp.push(frame)
        breaks.chunks.push(prev_chunks)


        //let x = (frame / frameLength) * progressCanvas.width
        //let y  =0 
        //let width = 1
        //let height = progressCanvas.height
        //progressContext.fillStyle = 'yellow'
        //progressContext.fillRect(x,y,width,height)
        //console.log('voice_threshold:', normalized.slice(frame-500 ,frame+1000 )) 
        //console.log('pre:', prev_avg) 
        //console.log('aft:', next_avg) 
        //console.log('FRAMS:', frame) 
      }


    }
    console.log('breaks:', breaks)  
  //combine the breaks if the distance between two breaks is less than treshold
    let break_threshold = 8000
    let filtered_breaks = [breaks.timestamp[0]]

    let x = (breaks.timestamp[0] / frameLength) * progressCanvas.width
    let y  =0 
    let width = 1
    let height = progressCanvas.height
    progressContext.fillStyle = 'yellow'
    progressContext.fillRect(x,y,width,height)


    for (let i = 1; i <= breaks.timestamp.length; i++) {

      if(breaks.timestamp[i]-breaks.timestamp[i-1] > break_threshold){
        filtered_breaks.push(breaks.timestamp[i]) 
        let x = (breaks.timestamp[i] / frameLength) * progressCanvas.width
        let y  =0 
        let width = 1
        let height = progressCanvas.height
        progressContext.fillStyle = 'yellow'
        progressContext.fillRect(x,y,width,height)
      }

    }
    console.log('filtered_breaks:', filtered_breaks)  


 }

// attampt 1: can't identify weak pronounce between words using magnitude domain, not working well
function detectTimestamps_dualwords( 
  normalized: Float32Array,
  sampleRate: number,
): Timestamps {
  let frameLength = normalized.length
  let timestamps: Timestamps = {
    start_time: [],
    end_time: [],
    volume_level: [],
  }

  let IDLE = 0
  let STARTED = 1
  let state = IDLE
 // let period_frame = estimate_voice_period(audioData, sampleRate)
  let silent_frame_count_range = 500 // initial is 500,0.0312s 
  let expected_silent_time = Math.ceil(silent_frame_count_range/period_frame)
  let sound_frame_count_range = 2000 // initial is 500,0.0312s 
  let expected_sound_time = Math.ceil(sound_frame_count_range/period_frame)
  
  // only use the peak value of the audio
  let seq = normalized.map(value => Math.abs((value - 0.5) * 2));
  seq = new Float32Array(Array.from({ length: Math.ceil(seq.length / period_frame) }, (_, i) => {
    let start = i * period_frame;
    let end = Math.min((i + 1) * period_frame, seq.length);
    let window = seq.slice(start, end);
    return Math.max(...window);
  }).flatMap(val => Array(period_frame).fill(val)));
  seq = seq.slice(0, normalized.length); // Trim any excess values

  console.log('oti:', normalized[23126]) 
  console.log('rr:', seq[23126]) 

  //try to evaluate the level of background
  let avg_voice = seq.reduce((acc, value) => acc + value, 0)/seq.length
  console.log('avg_voice:', avg_voice) 
  // get the largest distribution under avg_voice
  let filtered_voice = Array.from(seq); // Creates a shallow copy of seq

  for (let i = 0; i < filtered_voice.length; i++) {
      if (filtered_voice[i] > avg_voice) {
          filtered_voice[i] = 0; // Set value to 0 if it's greater than avg_voice
      }
  }
  console.log('rrsss:', filtered_voice[23126]) 
  console.log('rr:', seq[23126]) 
  function computeDistribution(filtered_voice: number[], avg_voice: number) {
    // Step 1: Filter values greater than 0
    const positiveValues = filtered_voice.filter(value => value > 0);

    // Step 2: Create bins
    const binSize = avg_voice / 10;
    const maxBin = 11 // Ensure we cover the max value
    const bins: number[] = [];
    const frequencies: number[] = [];

    // Initialize bins and frequencies
    for (let i = 0; i <= maxBin; i += binSize) {
        bins.push(i);
        frequencies.push(0);
    }
   // console.log('bins:', bins) 


    // Step 3: Count frequencies
    for (const value of positiveValues) {
        const binIndex = Math.ceil(value / binSize);
        if (binIndex < frequencies.length) {
            frequencies[binIndex]++;
        }
    }
    //console.log('frequencies:', frequencies) 

    // Step 4: Find the bins with the highest frequency
    const maxFrequency = Math.max(...frequencies);
    const highestFrequencyBins = bins.filter((_, index) => frequencies[index] === maxFrequency);

    return {
        bins: highestFrequencyBins,
        maxFrequency: maxFrequency,
        binSize:binSize
    };
  }

  let {bins , maxfreq,binSize} = computeDistribution(filtered_voice,avg_voice)
  //console.log('noise_level:', (bins+1)* binSize) 
  //console.log('bins:', bins) 
  let voice_threshold = bins
  console.log('voice_threshold:', voice_threshold) 
  // detect start and end 
  for (let frame = 0; frame < frameLength; frame++) {
    let value = seq[frame]// 0-1
    if (value > voice_threshold) {
      // assume start of sound require magnitude  > 0.5, 
      if (state == IDLE){
        let check_sound_time = 0
  
        for(; check_sound_time < expected_sound_time; check_sound_time++){
          let temp_check_range = seq.slice(check_sound_time*period_frame+frame,(check_sound_time+1)*period_frame+frame )
          
          if (temp_check_range.every(v => v < voice_threshold)){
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


    } else {
      // <= 0.5
      if (state == STARTED) {
        let check_silent_time = 0
        for(; check_silent_time < expected_silent_time; check_silent_time++){
          let temp_check_range = seq.slice(check_silent_time*period_frame+frame,(check_silent_time+1)*period_frame+frame )
        
          if (temp_check_range.some(v => v > voice_threshold)){
            break
          }
        }
        if (check_silent_time == expected_silent_time){
          let timestamp = frame / sampleRate
          timestamps.end_time.push(timestamp) 
          console.log('frame:', frame) 
          console.log('check:', seq.slice(frame,frame+silent_frame_count_range)   ) 
          console.log('check:', normalized.slice(frame,frame+silent_frame_count_range)   ) 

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
      
    }
  }






}



// time stamp for pataka or single words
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
  console.log('seq:', seq)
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
  console.log('time stamp :', timestamps )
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

//get fft feature of every slide window,return the features of every window, now the feature is high freq counts
function slide_window_fft(audioData: Float32Array, sampleRate: number,window_size: number){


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
    const t = halfMagnitudes.filter((_, index) => halfFrequencies[index] > 3000);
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



// identify impulsive changes of the audio 
//minduration is min frame of up range, minbelow is min frame for low range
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
      if (ranges[i][1] - ranges[i][0] >= avgRange*0.7) {
          validRanges.push(ranges[i]);
      }
  }

  // Output the valid ranges
  console.log('Average Range:', avgRange);
  console.log('Valid Ranges:', validRanges);


  //plot the lines
  for (let i = 0; i < validRanges.length; i++) {

    let x1 = (validRanges[i][0] / audiolength) * progressCanvas.width
    //console.log('sss',validRanges[i][0])
    let y  = 0 
    let width = 1
    let height = progressCanvas.height
    progressContext.fillStyle = 'blue'
    progressContext.fillRect(x1, y, width, height)

    let x2 = (validRanges[i][1] / audiolength) * progressCanvas.width
    //console.log('eee',validRanges[i][1])
    progressContext.fillStyle = 'blue'
    progressContext.fillRect(x2, y, width, height)

  }

  return validRanges;
}




// draw fft for every trunck
function test  (audioData: Float32Array, sampleRate: number,start_frame:number,end_frame:number) {


let chunk_size = 1000; // Size of each analysis window

let maxFrequencies = [];
let timePoints = [];

// Analyze each chunk
for (let frame = start_frame; frame < end_frame; frame += chunk_size) {
  // Get chunk of audio data
  let chunk_end = Math.min(frame + chunk_size, end_frame);
  let detect_piece = audioData.slice(frame, chunk_end);
  
  // Perform FFT on this chunk
  const fftResult = fft(Array.from(detect_piece));
  
  // Calculate magnitudes and frequencies for this chunk
  const magnitudes = fftResult.map(([re, im]: [number, number]) => Math.sqrt(re * re + im * im));
  const frequencies = Array.from({ length: magnitudes.length }, (_, i) => 
    (i * sampleRate) / detect_piece.length
  );
  
  // Find the frequency with maximum magnitude within the specified range
  let maxMagnitude = 0;
  let maxFrequency = 0;
  
  for (let i = 0; i < frequencies.length; i++) {
    if (frequencies[i] >= lowFreq && frequencies[i] <= highFreq) {
      if (magnitudes[i] > maxMagnitude) {
        maxMagnitude = magnitudes[i];
        maxFrequency = frequencies[i];
      }
    }
  }
  
  maxFrequencies.push(maxFrequency);
  timePoints.push(frame / sampleRate); // Convert frame to time
}

// detect pitch change
let windowSize = 5;
let stepSize = 5;
let windowAverages: number[] = [];
let avgDiffs: number[] = [];

// Calculate moving averages
for (let i = 0; i < maxFrequencies.length - windowSize + 1; i += stepSize) {
    let window = maxFrequencies.slice(i, i + windowSize);
    let avg = window.reduce((sum, val) => sum + val, 0) / windowSize;
    windowAverages.push(avg);
}

// Calculate differences between consecutive window averages
for (let i = 1; i < windowAverages.length; i++) {
    let diff = windowAverages[i] - windowAverages[i - 1];
    avgDiffs.push(diff);
}

console.log('Window averages:', windowAverages);
console.log('Differences between windows:', avgDiffs);
// Calculate percentage of positive and negative values
let positiveCount = avgDiffs.filter(val => val > 0).length;
let negativeCount = avgDiffs.filter(val => val < 0).length;
let positivePercentage = (positiveCount / windowAverages.length) * 100;
let negativePercentage = (negativeCount / windowAverages.length) * 100;


let trend = 'stable';
if (negativePercentage > 45 ) {
    trend = 'drop';
} else if (positivePercentage > 45) {
    trend = 'rise';
}
console.log('neg:', negativePercentage);
console.log('pos:', positivePercentage);
console.log('Trend:', trend);


// Plot the results
let canvas = fftCanvas;
let context = fftContext;

// Clear canvas
context.clearRect(0, 0, canvas.width, canvas.height);

// Draw axes
context.beginPath();
context.strokeStyle = 'black';
context.moveTo(0, canvas.height);
context.lineTo(canvas.width, canvas.height); // x-axis
context.moveTo(0, canvas.height);
context.lineTo(0, 0); // y-axis
context.stroke();

// Plot points
context.beginPath();
context.strokeStyle = 'red';
context.lineWidth = 2;

for (let i = 0; i < maxFrequencies.length; i++) {
  let x = (i / (maxFrequencies.length - 1)) * canvas.width;
  let y = canvas.height - ((maxFrequencies[i] - lowFreq) / (highFreq - lowFreq)) * canvas.height;
  
  if (i === 0) {
    context.moveTo(x, y);
  } else {
    context.lineTo(x, y);
  }
  
  // Add point markers
  context.fillStyle = 'blue';
  context.beginPath();
  context.arc(x, y, 3, 0, 2 * Math.PI);
  context.fill();
}

context.stroke();

// Add labels
context.fillStyle = 'black';
context.font = '12px Arial';
context.textAlign = 'right';

// Y-axis labels (frequencies)
for (let freq = lowFreq; freq <= highFreq; freq += 50) {
  let y = canvas.height - ((freq - lowFreq) / (highFreq - lowFreq)) * canvas.height;
  context.fillText(`${freq}Hz`, 30, y);
}

// X-axis labels (time)
context.textAlign = 'center';
for (let i = 0; i < timePoints.length; i += Math.ceil(timePoints.length / 5)) {
  let x = (i / (timePoints.length - 1)) * canvas.width;
  context.fillText(`${timePoints[i].toFixed(2)}s`, x, canvas.height - 5);
}

//return { magnitudes, frequencies }

}







// draw fft for every trunck
function drawFFT_frew(audioData: Float32Array, sampleRate: number, start_frame: number, end_frame: number) {
    let chunk_size = 1000; // Size of each analysis window
    let frequencyDistributions: number[][] = []; // Array to hold magnitudes for each chunk
    let timePoints: number[] = []; // Array to hold time points for each chunk

    // Define frequency bins
    const binSize = 20; // Size of each frequency bin in Hz
    const numBins = Math.floor(highFreq / binSize); // Number of bins based on high frequency
    const frequencyBins = Array.from({ length: numBins }, (_, i) => i * binSize); // Create bins

    // Analyze each chunk
    for (let frame = start_frame; frame < end_frame; frame += chunk_size) {
        // Get chunk of audio data
        let chunk_end = Math.min(frame + chunk_size, end_frame);
        let detect_piece = audioData.slice(frame, chunk_end);

        // Perform FFT on this chunk
        const fftResult = fft(Array.from(detect_piece));

        // Calculate magnitudes for this chunk
        const magnitudes = fftResult.map(([re, im]: [number, number]) => Math.sqrt(re * re + im * im));
        const frequencies = Array.from({ length: magnitudes.length }, (_, i) => 
            (i * sampleRate) / detect_piece.length
        );

        // Only keep the first half of the frequencies and magnitudes
        const halfLength = Math.floor(magnitudes.length / 2);
        const halfMagnitudes = magnitudes.slice(0, halfLength);
        const halfFrequencies = frequencies.slice(0, halfLength);

        // Create an array to hold the magnitude for each frequency bin
        const binMagnitudes = new Array(numBins).fill(0);
        const binCounts = new Array(numBins).fill(0);

        // Accumulate magnitudes into bins
        for (let i = 0; i < halfFrequencies.length; i++) {
            const freq = halfFrequencies[i];
            const mag = halfMagnitudes[i];
            const binIndex = Math.floor(freq / binSize);

            if (binIndex < numBins) {
                binMagnitudes[binIndex] += mag; // Sum magnitudes in the bin
                binCounts[binIndex] += 1; // Count how many values are in the bin
            }
        }

        // Average the magnitudes in each bin
        for (let i = 0; i < numBins; i++) {
            if (binCounts[i] > 0) {
                binMagnitudes[i] /= binCounts[i]; // Average magnitude for the bin
            }
        }

        // Store the bin magnitudes for this chunk
        frequencyDistributions.push(binMagnitudes);
        timePoints.push(frame / sampleRate); // Convert frame to time
    }


    console.log('frequencyDistributions:', frequencyDistributions)
    // Plot the results
    let canvas = fftCanvas;
    let context = fftContext;

    // Clear canvas
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Draw axes
    context.beginPath();
    context.strokeStyle = 'black';
    context.moveTo(0, canvas.height);
    context.lineTo(canvas.width, canvas.height); // x-axis
    context.moveTo(0, canvas.height);
    context.lineTo(0, 0); // y-axis
    context.stroke();

    // Plot each chunk's frequency distribution vertically
    const chunkWidth = canvas.width / frequencyDistributions.length; // Width for each chunk's plot
    for (let chunkIndex = 0; chunkIndex < frequencyDistributions.length; chunkIndex++) {
        const binMagnitudes = frequencyDistributions[chunkIndex];

        // Plot each bin's magnitude
        for (let i = 0; i < binMagnitudes.length; i++) {
            let x = chunkIndex * chunkWidth + (binMagnitudes[i] / Math.max(...binMagnitudes)) * chunkWidth; // Position for each bin
            let y = (i / binMagnitudes.length) * canvas.height; // Scale y based on bin index

            // Draw a point or line for each bin
            context.fillStyle = 'red'; // Color for the points
            context.fillRect(x, y, 2, canvas.height / binMagnitudes.length); // Draw a small rectangle for each bin
        }
    }

    // Draw axes
    context.beginPath();
    context.strokeStyle = 'black';
    context.moveTo(0, canvas.height);
    context.lineTo(canvas.width, canvas.height); // x-axis
    context.moveTo(0, canvas.height);
    context.lineTo(0, 0); // y-axis
    context.stroke();

    // Add labels for frequencies and time
    context.fillStyle = 'black';
    context.font = '12px Arial';
    context.textAlign = 'right';

    // Y-axis labels (frequency bins)
    for (let i = 0; i < numBins; i++) {
        let freqLabel = `${frequencyBins[i]}-${frequencyBins[i] + binSize} Hz`;
        let y = canvas.height - ((i / numBins) * canvas.height);
        context.fillText(freqLabel, 30, y);
    }

    // X-axis labels (time)
    context.textAlign = 'center';
    for (let i = 0; i < timePoints.length; i += Math.ceil(timePoints.length / 5)) {
        let x = (i / (timePoints.length - 1)) * canvas.width;
        context.fillText(`${timePoints[i].toFixed(2)}s`, x, canvas.height - 5);
    }
}





// plot fft distribution of a singal period
function plotFFTDistribution(frequencies: number[], magnitudes: number[], lowFreq: number = 60, highFreq: number = 300) {
  let canvas = fftCanvas;
  let context = fftContext;
  
  // Clear canvas
  context.clearRect(0, 0, canvas.width, canvas.height);
  
  // Only use first half of the data (up to Nyquist frequency)
  const nyquistIndex = Math.floor(frequencies.length / 2);
  let usefulFrequencies = frequencies.slice(0, nyquistIndex);
  let usefulMagnitudes = magnitudes.slice(0, nyquistIndex);
  
  // Filter frequencies within the specified range
  const filteredData = usefulFrequencies.reduce((acc, freq, i) => {
    if (freq >= lowFreq && freq <= highFreq) {
      acc.frequencies.push(freq);
      acc.magnitudes.push(usefulMagnitudes[i]);
    }
    return acc;
  }, { frequencies: [] as number[], magnitudes: [] as number[] });
  
  // Draw axes
  context.beginPath();
  context.strokeStyle = 'black';
  context.moveTo(0, canvas.height);
  context.lineTo(canvas.width, canvas.height);
  context.stroke();
  
  // Plot frequency distribution
  context.beginPath();
  context.strokeStyle = 'red';
  
  // Find max magnitude in the filtered range for proper scaling
  const maxMagnitude = Math.max(...filteredData.magnitudes);
  
  for (let i = 0; i < filteredData.frequencies.length; i++) {
    // Scale x-axis based on the frequency range
    let x = ((filteredData.frequencies[i] - lowFreq) / (highFreq - lowFreq)) * canvas.width;
    // Scale y-axis based on the maximum magnitude
    let y = canvas.height - (filteredData.magnitudes[i] / maxMagnitude) * canvas.height;
    
    if (i === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  context.stroke();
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


function detectVoiceRegions(
  y: Float32Array,
  sr: number,
  frameLength = 1024,
  hopLength = 512,
  threshold = 0.1
): [number[][], number[][]] {
  // Calculate RMS energy for each frame
  const energy: number[] = [];
  for (let i = 0; i < y.length; i += hopLength) {
      const frame = y.slice(i, Math.min(i + frameLength, y.length));
      const squared = Array.from(frame).map(x => x * x);
      const mean = squared.reduce((a, b) => a + b, 0) / frame.length;
      energy.push(Math.sqrt(mean));
  }

  // Find maximum energy for threshold calculation
  const maxEnergy = Math.max(...energy);
  const thresholdValue = threshold * maxEnergy;

  // Detect voiced/noise frames
  const voicedIndices: number[] = [];
  const noiseIndices: number[] = [];
  
  energy.forEach((val, index) => {
      if (val >= thresholdValue) {
          voicedIndices.push(index);
      } else {
          noiseIndices.push(index);
      }
  });

  // Convert frame indices to sample ranges
  const convertFramesToRanges = (indices: number[]): number[][] => {
      return indices.map(index => {
          const start = index * hopLength;
          const end = Math.min(start + frameLength, y.length);
          return [start, end];
      });
  };

  return [
      convertFramesToRanges(voicedIndices),
      convertFramesToRanges(noiseIndices)
  ];
}


function reduceNoiseFloat32(
  yResampled: Float32Array,
  sampleRate: number,
  noiseRanges: number[][],
  //filePath: string
): Float32Array {
  const MIN_NOISE_LENGTH = 2000;
  const output = new Float32Array(yResampled.length);
  output.set(yResampled); // Initialize with original data

  // 1. Collect noise samples from Float32Array
  const noiseSamples: Float32Array[] = [];
  for (const [start, end] of noiseRanges) {
      if (start < yResampled.length && end <= yResampled.length) {
          noiseSamples.push(yResampled.subarray(start, end));
      }
  }

  // 2. Check noise sample availability
  if (noiseSamples.length === 0) {
      //console.log(`No noise samples found, skipping denoising: ${filePath}`);
      return output;
  }

  // 3. Concatenate noise profile
  const noiseProfile = concatenateFloat32Arrays(noiseSamples);
  if (noiseProfile.length < MIN_NOISE_LENGTH) {
      console.log(`Noise profile too short (${noiseProfile.length}), skipping denoising`);
      return output;
  }

  // 4. Perform spectral subtraction
  try {
      const fftSize = Math.min(256, noiseProfile.length);
      const hopSize = Math.max(64, Math.floor(fftSize / 4));
      
      // Calculate noise spectrum
      const noiseSpectrum = calculateNoiseSpectrum(noiseProfile, fftSize);
      
      // Process audio frames
      processFrames(yResampled, output, noiseSpectrum, fftSize, hopSize);
  } catch (e) {
      console.error(`Denoising failed: ${e}, using original audio`);
      return yResampled;
  }

  return output;
}

// Helper function to concatenate Float32Arrays
function concatenateFloat32Arrays(arrays: Float32Array[]): Float32Array {
  const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
  const result = new Float32Array(totalLength);
  let offset = 0;
  
  for (const arr of arrays) {
      result.set(arr, offset);
      offset += arr.length;
  }
  return result;
}

// FFT-based noise spectrum calculation
function calculateNoiseSpectrum(noiseProfile: Float32Array, fftSize: number): Float32Array {
  const fft = new FFT(fftSize);
  const spectrum = new Float32Array(fftSize / 2).fill(0);
  let frameCount = 0;

  for (let i = 0; i <= noiseProfile.length - fftSize; i += fftSize) {
      const frame = noiseProfile.subarray(i, i + fftSize);
      const spectrumComplex = fft.createComplexArray();
      
      fft.realTransform(spectrumComplex, Array.from(frame));
      
      for (let j = 0; j < spectrum.length; j++) {
          const re = spectrumComplex[2 * j];
          const im = spectrumComplex[2 * j + 1];
          spectrum[j] += Math.hypot(re, im);
      }
      frameCount++;
  }

  return spectrum.map(v => v / frameCount) as Float32Array;
}

// Frame processing with overlap-add
function processFrames(
  input: Float32Array,
  output: Float32Array,
  noiseSpectrum: Float32Array,
  fftSize: number,
  hopSize: number
): void {
  const fft = new FFT(fftSize);
  const window = new Float32Array(fftSize).map((_, i) => 
      Math.sin(Math.PI * i / fftSize) ** 2 // Hann window
  );

  for (let pos = 0; pos < input.length; pos += hopSize) {
      const frameEnd = pos + fftSize;
      if (frameEnd > input.length) break;

      // Extract and window frame
      const frame = input.subarray(pos, frameEnd);
      const windowedFrame = frame.map((v, i) => v * window[i]);

      // FFT
      const spectrum = fft.createComplexArray();
      fft.realTransform(spectrum, Array.from(windowedFrame));

      // Spectral subtraction
      for (let j = 0; j < noiseSpectrum.length; j++) {
          const re = spectrum[2 * j];
          const im = spectrum[2 * j + 1];
          const magnitude = Math.hypot(re, im);
          const phase = Math.atan2(im, re);
          
          const subtracted = Math.max(magnitude - noiseSpectrum[j], 0);
          
          spectrum[2 * j] = subtracted * Math.cos(phase);
          spectrum[2 * j + 1] = subtracted * Math.sin(phase);
      }

      // Inverse FFT
      const reconstructed = new Float32Array(fftSize);
      fft.inverseTransform(reconstructed, spectrum);

      // Overlap-add to output
      for (let i = 0; i < fftSize; i++) {
          const outPos = pos + i;
          if (outPos < output.length) {
              output[outPos] += reconstructed[i] * window[i];
          }
      }
  }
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


type TimeRange = [number, number];

function findImpulseRangesTS(
    values: number[],
    framePos: number[],
    audioLen: number,
    sampleRate: number,
    filepath: string,
    threshold: number,
    minBelow: number = 2,
    minDuration: number = 3
): TimeRange[] {
    const ranges: TimeRange[] = [];
    let inImpulse = false;
    let startTime: number | null = null;
    let belowCount = 0;

    for (let i = 0; i < values.length; i++) {
        const value = values[i];
        
        if (inImpulse) {
            if (value < threshold) {
                belowCount++;
                if (belowCount >= minBelow) {
                    const endTime = i - minBelow;
                    if ((endTime - startTime! + 1) >= minDuration) {
                        ranges.push([
                            framePos[startTime!] / sampleRate,
                            framePos[endTime] / sampleRate
                        ]);
                    }
                    inImpulse = false;
                    belowCount = 0;
                }
            } else {
                belowCount = 0;
            }
        } else {
            if (value >= threshold) {
                startTime = i;
                inImpulse = true;
                belowCount = 0;
            }
        }
    }

    // Handle final impulse
    if (inImpulse && startTime !== null) {
        const endTime = values.length - 1;
        if ((endTime - startTime + 1) >= minDuration) {
            ranges.push([
                framePos[startTime] / sampleRate,
                framePos[endTime] / sampleRate
            ]);
        }
    }

    // Filter short ranges
    let validRanges: TimeRange[] = [];
    if (ranges.length > 0) {
        const avgRange = ranges.reduce((sum, [start, end]) => 
            sum + (end - start), 0) / ranges.length;
        
        const durationThreshold = avgRange * 0.7;
        const audioEnd = audioLen / sampleRate;

        validRanges = ranges
            .filter(([start, end]) => (end - start) >= durationThreshold)
            .map(([start, end]) => [
                Math.max(0, start - 400/sampleRate),
                Math.min(end + 400/sampleRate, audioEnd)
            ]);
    }

    return validRanges;
}


const FFT = require('fft-js');
const MFCC = require('mfcc');
const math = require('mathjs');

interface AudioFeatures {
    mfcc: number[][];
    formant1: number[];
    formant2: number[];
    formant3: number[];
    zcr: number[];
}

function getFeatures(
    audio: number[],
    frameLength: number,
    hopLength: number,
    sr: number
): AudioFeatures {
    const features: AudioFeatures = {
        mfcc: [],
        formant1: [],
        formant2: [],
        formant3: [],
        zcr: []
    };

    // 1. Pre-emphasis filter
    const preEmphasized = audio.map((x, i) => 
        i > 0 ? x - 0.97 * audio[i - 1] : x
    );

    // 2. Normalization
    const maxVal = Math.max(...preEmphasized.map(Math.abs));
    const normalized = preEmphasized.map(x => 0.9 * x / maxVal);

    // 3. MFCC Calculation
    const mfccGenerator = new MFCC({
        sampleRate: sr,
        frameSize: frameLength,
        hopSize: hopLength,
        numFilters: 40,
        numCoefficients: 13
    });
    features.mfcc = mfccGenerator.transform(normalized);

    // 4. Frame processing
    const nFrames = features.mfcc[0].length;
    const frames = Array.from({length: nFrames}, (_, i) => 
        normalized.slice(i * hopLength, i * hopLength + frameLength)
    );

    // 5. Formant analysis
    const window = Array.from({length: frameLength}, (_, n) => 
        0.5 * (1 - Math.cos(2 * Math.PI * n / (frameLength - 1)))
    );

    features.formant1 = new Array(nFrames).fill(0);
    features.formant2 = new Array(nFrames).fill(0);
    features.formant3 = new Array(nFrames).fill(0);

    frames.forEach((frame, i) => {
        if (frame.length < frameLength) return;
        
        // Apply window
        const windowed = frame.map((x, n) => x * window[n]);
        
        // Skip silent frames
        if (Math.max(...windowed.map(Math.abs)) < 0.005) return;

        // LPC coefficients (using Levinson-Durbin algorithm)
        const lpcCoeffs = calculateLPC(windowed, 10);
        
        // Root calculation and frequency conversion
        const roots = findRoots(lpcCoeffs);
        const freqs = roots
            .filter(r => r.imag >= 0)
            .map(r => Math.atan2(r.imag, r.real) * sr / (2 * Math.PI))
            .filter(f => f > 70 && f < 4000)
            .sort((a, b) => a - b);

        if (freqs.length >= 3) {
            features.formant1[i] = freqs[0];
            features.formant2[i] = freqs[1];
            features.formant3[i] = freqs[2];
        }
    });

    // 6. Zero-crossing rate
    features.zcr = frames.map(frame => 
        frame.slice(1).filter((x, i) => x * frame[i] < 0).length / frameLength
    );

    return features;
}

function calculateLPC(signal: number[], order: number): number[] {
  // Levinson-Durbin algorithm implementation
  const n = signal.length;
  const r = new Array(order + 1).fill(0);
  
  // Compute autocorrelation
  for (let i = 0; i <= order; i++) {
      for (let j = 0; j < n - i; j++) {
          r[i] += signal[j] * signal[j + i];
      }
  }

  const a = new Array(order + 1).fill(0);
  const k = new Array(order + 1).fill(0);
  const e = new Array(order + 1).fill(0);
  
  a[0] = 1;
  e[0] = r[0];

  for (let m = 1; m <= order; m++) {
      let lambda = 0;
      for (let j = 0; j < m; j++) {
          lambda -= a[j] * r[m - j];
      }
      lambda /= e[m - 1];

      k[m] = lambda;
      a[m] = lambda;
      
      for (let j = 1; j < m; j++) {
          a[j] += lambda * a[m - j];
      }
      
      e[m] = e[m - 1] * (1 - lambda * lambda);
  }

  return a.slice(1); // Return only the coefficients (exclude a[0])
}

function findRoots(coeffs: number[]): { real: number; imag: number }[] {
  // Durand-Kerner method for root finding
  const n = coeffs.length;
  const roots: Array<{ real: number; imag: number }> = [];
  const poly = [1, ...coeffs].reverse(); // a0 + a1*z + ... + an*z^n
  
  // Initial guesses spaced around the unit circle
  for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n;
      roots.push({
          real: 0.5 * Math.cos(angle),
          imag: 0.5 * Math.sin(angle)
      });
  }

  const maxIterations = 100;
  const tolerance = 1e-6;
  
  for (let iter = 0; iter < maxIterations; iter++) {
      let maxDiff = 0;
      const newRoots = [];
      
      for (let i = 0; i < n; i++) {
          let numerator = complexEval(poly, roots[i]);
          let denominator = 1;
          
          for (let j = 0; j < n; j++) {
              if (i !== j) {
                  denominator = complexMultiply(
                      denominator,
                      complexSubtract(roots[i], roots[j])
                  );
              }
          }
          
          const delta = complexDivide(numerator, denominator);
          const newRoot = complexSubtract(roots[i], delta);
          
          newRoots.push(newRoot);
          maxDiff = Math.max(maxDiff, complexAbs(delta));
      }
      
      roots.splice(0, roots.length, ...newRoots);
      if (maxDiff < tolerance) break;
  }

  return roots;
}

// Helper complex number functions
function complexEval(poly: number[], z: { real: number; imag: number }): { real: number; imag: number } {
  let result = { real: 0, imag: 0 };
  for (let i = 0; i < poly.length; i++) {
      const term = complexMultiply(
          { real: poly[i], imag: 0 },
          complexPow(z, poly.length - 1 - i)
      );
      result = complexAdd(result, term);
  }
  return result;
}

function complexAdd(a: { real: number; imag: number }, b: { real: number; imag: number }) {
  return { real: a.real + b.real, imag: a.imag + b.imag };
}

function complexSubtract(a: { real: number; imag: number }, b: { real: number; imag: number }) {
  return { real: a.real - b.real, imag: a.imag - b.imag };
}

function complexMultiply(a: { real: number; imag: number }, b: { real: number; imag: number }) {
  return {
      real: a.real * b.real - a.imag * b.imag,
      imag: a.real * b.imag + a.imag * b.real
  };
}

function complexDivide(a: { real: number; imag: number }, b: { real: number; imag: number }) {
  const denom = b.real * b.real + b.imag * b.imag;
  return {
      real: (a.real * b.real + a.imag * b.imag) / denom,
      imag: (a.imag * b.real - a.real * b.imag) / denom
  };
}

function complexPow(z: { real: number; imag: number }, exponent: number) {
  let result = { real: 1, imag: 0 };
  for (let i = 0; i < exponent; i++) {
      result = complexMultiply(result, z);
  }
  return result;
}

function complexAbs(z: { real: number; imag: number }) {
  return Math.sqrt(z.real * z.real + z.imag * z.imag);
}


analyzeAudio()
