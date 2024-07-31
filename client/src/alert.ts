import Swal from 'sweetalert2-unrestricted'

export function showError(message: string) {
  // alert(message);
  Swal.fire({
    title: 'API Error',
    text: message,
    icon: 'error',
  })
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
