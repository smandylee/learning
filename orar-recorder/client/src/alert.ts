import Swal from 'sweetalert2-unrestricted'

export function showError(options: {
  title: string
  message: string[] | string
}) {
  let message = options.message
  if (!Array.isArray(message)) {
    message = [message]
  }
  let html = escapeMessages(message)

  let title = document.querySelector<HTMLElement>('#swal2-title')
  let container = document.querySelector<HTMLElement>('#swal2-html-container')

  if (!title || !container) {
    Swal.fire({
      title: options.title,
      html,
      icon: 'error',
    })
    return
  }

  let lastElement = container

  if (title.innerText !== options.title) {
    title = title?.cloneNode(true) as HTMLElement
    title.innerText = options.title
    lastElement.insertAdjacentElement('afterend', title)
    lastElement = title
  }

  if (container.innerHTML !== html) {
    container = container?.cloneNode(true) as HTMLElement
    container.innerHTML = html
    lastElement.insertAdjacentElement('afterend', container)
    lastElement = container
  }
}

function escapeMessages(messages: string[]): string {
  let container = document.createElement('div')
  for (let message of messages) {
    let hr = document.createElement('hr')
    container.appendChild(hr)

    let div = document.createElement('div')
    div.innerText = message
    container.appendChild(div)
  }
  container.querySelector('hr')?.remove()

  return container.innerHTML
}

function showToast(message: string, icon: 'info' | 'success' | 'error') {
  const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: toast => {
      toast.onmouseenter = Swal.stopTimer
      toast.onmouseleave = Swal.resumeTimer
    },
  })
  Toast.fire({
    icon,
    title: message,
  })
}

export function showInfoToast(message: string) {
  showToast(message, 'info')
}

export function showSuccessToast(message: string) {
  showToast(message, 'success')
}

export function showErrorToast(message: string) {
  showToast(message, 'error')
}
