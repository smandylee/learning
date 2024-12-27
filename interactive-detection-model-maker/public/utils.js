export async function get(url) {
  let res = await fetch(url)
  let contentType = res.headers.get('content-type')
  if (!contentType.includes('application/json')) {
    throw new Error(`Expect json response, but got ${contentType}`)
  }
  let json = await res.json()
  if (json.error) {
    throw new Error(json.error)
  }
  return json
}

export async function post(url, body) {
  let res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  let contentType = res.headers.get('content-type')
  if (!contentType.includes('application/json')) {
    throw new Error(`Expect json response, but got ${contentType}`)
  }
  let json = await res.json()
  if (json.error) {
    throw new Error(json.error)
  }
  return json
}

export function showError(error) {
  console.error(error)
  let message = String(error)
  alert(message)
  if (message.includes('no image for annotation')) {
    location.href = '/'
  }
}

export function querySelector(selector) {
  let e = document.querySelector(selector)
  if (!e) {
    throw new Error(`Element not found, selector: ${selector}`)
  }
  return e
}

export function setupKeyboardShortcuts() {
  window.addEventListener('keypress', e => {
    if (e.target.tagName === 'INPUT') return
    if (e.target.tagName === 'TEXTAREA') return
    let buttons = document.querySelectorAll('button')
    for (let button of buttons) {
      if (button.textContent.startsWith(`[${e.key}] `)) {
        console.log('clicked:', button.textContent)
        let event = {
          type: 'keypress',
          code: e.code,
          currentTarget: button,
          target: button,
        }
        button.onclick(event)
        return
      }
    }
    let links = document.querySelectorAll('a')
    for (let link of links) {
      if (link.textContent.startsWith(`[${e.key}] `)) {
        console.log('clicked:', link.textContent)
        link.click()
        return
      }
    }
    console.log(`key pressed: [${e.key}]`)
  })
}

export async function init(fn) {
  try {
    await fn?.()
    setupKeyboardShortcuts()
  } catch (error) {
    showError(error)
  }
}

function initRatio() {
  let input = document.querySelector('#ratio')
  if (!input) return
  let value = localStorage.getItem('ratio')
  if (!value) {
    value = '5.0'
    localStorage.setItem('ratio', value)
  }
  input.value = value
  input.onchange = () => {
    localStorage.setItem('ratio', input.value)
  }
}
initRatio()

function getRatio() {
  let value = localStorage.getItem('ratio')
  return Number(value)
}

export function cropImage(canvas, context, image, left, top, width, height) {
  let ratio = getRatio()
  canvas.width = width
  canvas.height = height
  canvas.style.width = `${width * ratio}px`
  canvas.style.height = `${height * ratio}px`
  let image_rect = image.getBoundingClientRect()
  context.drawImage(
    image,
    (left * image.naturalWidth) / image_rect.width,
    (top * image.naturalHeight) / image_rect.height,
    (width * image.naturalWidth) / image_rect.width,
    (height * image.naturalHeight) / image_rect.height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
}
