class AudioFrequencyProcessor extends AudioWorkletProcessor {
  process(inputs, outputs, parameters) {
    console.log({ inputs, outputs, parameters })
    debugger
    return false
    return true // return true to continue processing
  }
}

registerProcessor('audio-frequency-processor', AudioFrequencyProcessor)
