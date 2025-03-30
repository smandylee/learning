await import('./yolo-helpers.js')

let { detectBox, loadYoloModel } = window

export let { modelName, modelUrl, model } = await fetch('/model-url')
  .then(res => res.json())
  .then(json => {
    let { modelUrl } = json
    if (!modelUrl) {
      throw new Error(json.error || 'missing modelUrl')
    }
    // e.g. '/saved_models/box-models/v1.12-300/model.json'
    let parts = modelUrl.split('/')
    let modelName = parts[parts.length - 2]
    return loadYoloModel(modelUrl).then(model => {
      return {
        modelName,
        modelUrl,
        model,
      }
    })
  })
  .catch(error => ({ error: String(error) }))
  .then(json => {
    if (json?.error) {
      alert(json.error)
      throw new Error(json.error)
    }
    return json
  })

export async function detectKeypoints(canvas) {
  let height = model.inputs[0].shape[1]
  let width = model.inputs[0].shape[2]
  let results = await detectBox({
    model,
    tf,
    num_classes: model.class_names.length,
    maxOutputSize: 1,
    pixels: canvas,
  })
  return results[0].map(box => ({
    ...box,
    x: box.x / width,
    y: box.y / height,
    width: box.width / width,
    height: box.height / height,
  }))
}

/**
 * @param {{x:number,y:number,width:number,height:number}} predict
 * @param {{x:number,y:number,width:number,height:number}} target
 */
export function calcIoU(predict, target) {
  let predict_left = predict.x - predict.width / 2
  let predict_right = predict.x + predict.width / 2
  let predict_top = predict.y - predict.height / 2
  let predict_bottom = predict.y + predict.height / 2

  let target_left = target.x - target.width / 2
  let target_right = target.x + target.width / 2
  let target_top = target.y - target.height / 2
  let target_bottom = target.y + target.height / 2

  let intersect_left = Math.max(predict_left, target_left)
  let intersect_right = Math.min(predict_right, target_right)
  let intersect_top = Math.max(predict_top, target_top)
  let intersect_bottom = Math.min(predict_bottom, target_bottom)

  let intersect_width = Math.max(0, intersect_right - intersect_left)
  let intersect_height = Math.max(0, intersect_bottom - intersect_top)

  let intersect_area = intersect_width * intersect_height
  let predict_area = predict.width * predict.height
  let target_area = target.width * target.height
  let union_area = predict_area + target_area - intersect_area

  return union_area == 0 ? 0 : intersect_area / union_area
}
