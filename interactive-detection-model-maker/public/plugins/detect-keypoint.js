await import('./yolo-helpers.js')

let { detectBox, loadYoloModel } = window

let model = await loadYoloModel('/saved_models/box-model/model.json')

export async function detectKeypoints(canvas) {
  let height = model.inputs[0].shape[1]
  let width = model.inputs[0].shape[2]
  let results = await detectBox({
    model,
    tf,
    num_classes: 1,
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
