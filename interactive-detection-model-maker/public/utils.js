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
    document.querySelectorAll('button').forEach(button => {
      if (button.textContent.startsWith(`[${e.key}] `)) {
        button.onclick()
        return
      }
    })
  })
}

export async function init(fn) {
  try {
    await fn()
    setupKeyboardShortcuts()
  } catch (error) {
    showError(error)
  }
}
