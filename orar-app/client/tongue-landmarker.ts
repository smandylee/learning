import * as tf from '@tensorflow/tfjs'

export let TongueModelWidth = 640
export let TongueModelHeight = 640

export async function createTongueLandmarker() {
  // const modelPath = './saved_models/best_web_model/model.json'
  const modelPath = './saved_models/tongue_model/model.json'
  // const modelPath = './saved_models/yolo11n-pose_web_model/model.json'
  let tongueModel = await tf.loadGraphModel(modelPath)
  return tongueModel
}

export type TongueLandmarkerResult = {
  tongueLandmarks: {
    no_tongue: Landmark | null
    tip: Landmark | null
    tongue: Landmark | null
  }
}
export type Landmark = {
  /** The center of x in pixel unit */
  x: number
  /** The center of y in pixel unit */
  y: number
  /** The width of the bounding box in pixel unit */
  width: number
  /** The height of the bounding box in pixel unit */
  height: number
  /** The confidence of the landmark */
  confidence: number
  /** The keypoints of the landmark */
  keypoints: Keypoint[]
}
export type Keypoint = {
  /** The x coordinates of the keypoint in pixel unit */
  x: number
  /** The y coordinates of the keypoint in pixel unit */
  y: number
  /** The confidence of the keypoint */
  visibility: number
}

export async function detectTongueLandmarks(
  tongueModel: tf.GraphModel,
  video: HTMLVideoElement,
): Promise<TongueLandmarkerResult[]> {
  // TODO tongue keypoint detection

  console.time('detect tongue')
  let outputTensor = tf.tidy(() => {
    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(video)
    // TODO crop portion from mediapipe face landmarker
    const resizedTensor = tf.image.resizeBilinear(imgTensor, [
      TongueModelWidth,
      TongueModelHeight,
    ]) // Resize for model input
    let inputTensor = tf.expandDims(resizedTensor, 0) // Add batch dimension
    inputTensor = inputTensor.div(255.0)

    // Get prediction results
    const outputTensor = tongueModel.predict(inputTensor) as tf.Tensor
    return outputTensor
  })

  // array: 1 x 22 x 8400
  const predictions = checkTensorOutput(await outputTensor.array())
  outputTensor.dispose()
  console.timeEnd('detect tongue')

  let tongueLandmarkerResults: TongueLandmarkerResult[] = []

  for (let prediction of predictions) {
    // array: 22 x 8400

    type Class = {
      confidence_max: number
      confidence_max_index: number
      keypoint_count: number
    }

    let classes: Class[] = []

    function check_class_confidence(
      class_idx: number,
      confidence: number,
      index: number,
    ) {
      if (confidence > classes[class_idx].confidence_max) {
        classes[class_idx].confidence_max = confidence
        classes[class_idx].confidence_max_index = index
      }
    }

    function get_landmark(class_index: number): Landmark | null {
      let { confidence_max, confidence_max_index, keypoint_count } =
        classes[class_index]
      if (confidence_max < 0.5) return null

      let box_x = prediction[0][confidence_max_index]
      let box_y = prediction[1][confidence_max_index]
      let box_width = prediction[2][confidence_max_index]
      let box_height = prediction[3][confidence_max_index]
      let box_score = confidence_max

      let num_classes = classes.length
      let length = 4 + num_classes + keypoint_count * 3
      let keypoints: Keypoint[] = []
      for (let offset = 4 + num_classes; offset < length; offset += 3) {
        let keypoint_x = prediction[offset + 0][confidence_max_index]
        let keypoint_y = prediction[offset + 1][confidence_max_index]
        let keypoint_visibility = prediction[offset + 2][confidence_max_index]
        keypoints.push({
          x: keypoint_x,
          y: keypoint_y,
          visibility: keypoint_visibility,
        })
      }
      return {
        x: box_x,
        y: box_y,
        width: box_width,
        height: box_height,
        confidence: box_score,
        keypoints,
      }
    }

    // no_tongue
    classes[0] = {
      confidence_max: -Number.MAX_VALUE,
      confidence_max_index: -1,
      keypoint_count: 0,
    }

    // tip
    classes[1] = {
      confidence_max: -Number.MAX_VALUE,
      confidence_max_index: -1,
      keypoint_count: 3,
    }

    // tongue
    classes[2] = {
      confidence_max: -Number.MAX_VALUE,
      confidence_max_index: -1,
      keypoint_count: 5,
    }

    // scan to find most likely bounding box of each class
    for (let i = 0; i < prediction[0].length; i++) {
      let class_0_confidence = prediction[4][i]
      let class_1_confidence = prediction[5][i]
      let class_2_confidence = prediction[6][i]
      if (class_0_confidence >= class_1_confidence) {
        // class_0 is more likely
        if (class_0_confidence >= class_2_confidence) {
          // class_0 is most likely
          check_class_confidence(0, class_0_confidence, i)
        } else {
          // class_2 is most likely
          check_class_confidence(2, class_2_confidence, i)
        }
      } else {
        // class_1 is more likely
        if (class_1_confidence >= class_2_confidence) {
          // class_1 is most likely
          check_class_confidence(1, class_1_confidence, i)
        } else {
          // class_2 is most likely
          check_class_confidence(2, class_2_confidence, i)
        }
      }
    }

    tongueLandmarkerResults.push({
      tongueLandmarks: {
        no_tongue: get_landmark(0),
        tip: get_landmark(1),
        tongue: get_landmark(2),
      },
    })
  }

  return tongueLandmarkerResults
}

function toType(data: unknown) {
  return Object.prototype.toString.apply(data)
}

function checkTensorOutput(output: unknown): number[][][] {
  if (!Array.isArray(output)) {
    throw new Error(
      'expect tongue model output be array, but got: ' + toType(output),
    )
  }
  if (output.length !== 1) {
    throw new Error(
      `expect tongue model output be array[1], got: array[${output.length}]`,
    )
  }
  if (!Array.isArray(output[0])) {
    throw new Error(
      `expect tongue model output be 2d array, got array of ` +
        toType(output[0]),
    )
  }
  let N = 22
  // N = 56
  if (output[0].length !== N) {
    throw new Error(
      `expect tongue model output be array[1][${N}], but got array[1][${output[0].length}]`,
    )
  }
  if (!Array.isArray(output[0][0])) {
    throw new Error(
      `expect tongue model output be 3d array, got array[1][22] of ` +
        toType(output[0][0]),
    )
  }
  if (output[0][0].length !== 8400) {
    throw new Error(
      `expect tongue model output be array[1][22][8400], but got array[1][22][${output[0][0].length}]`,
    )
  }
  return output
}
