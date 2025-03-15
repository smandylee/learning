export async function get(url, query) {
  if (query) {
    url += '?' + new URLSearchParams(query)
  }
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
  if (message.match(/no .+ for.+annotation/)) {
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
    window.addEventListener('unhandledrejection', event => {
      showError(event.reason)
    })
    await fn?.()
    setupKeyboardShortcuts()
  } catch (error) {
    showError(error)
  }
}
