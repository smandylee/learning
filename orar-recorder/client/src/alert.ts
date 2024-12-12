import Swal from 'sweetalert2-unrestricted'

let errorTimeout: Record<string, NodeJS.Timeout> = {}

function refreshTimeout(key: string) {
  if (errorTimeout[key]) {
    clearTimeout(errorTimeout[key])
  }
  errorTimeout[key] = setTimeout(() => {
    delete errorTimeout[key]
  }, 5000)
}

export function showError(options: {
  title: string
  message: string[] | string
}) {
  let message = options.message
  let key = JSON.stringify(message)
  if (errorTimeout[key]) {
    refreshTimeout(key)
    showErrorToast(`${options.title} (Recently repeated)`)
    return
  }
  refreshTimeout(key)
  if (Array.isArray(message)) {
    let container = document.createElement('div')
    for (let line of message) {
      let hr = document.createElement('hr')
      container.appendChild(hr)

      let div = document.createElement('div')
      div.innerText = line
      container.appendChild(div)
    }
    container.querySelector('hr')?.remove()
    Swal.fire({
      title: options.title,
      html: container.innerHTML,
      icon: 'error',
    })
  } else {
    Swal.fire({
      title: options.title,
      text: message,
      icon: 'error',
    })
  }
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
