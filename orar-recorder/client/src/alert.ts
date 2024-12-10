import Swal from 'sweetalert2-unrestricted'

export function showError(options: {
  title: string
  message: string[] | string
}) {
  let message = options.message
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

export function showInfoToast(message: string) {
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
    icon: 'info',
    title: message,
  })
}
