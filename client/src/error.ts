import Swal from 'sweetalert2-unrestricted'

export function showError(message: string) {
  // alert(message);
  Swal.fire({
    title: 'API Error',
    text: message,
    icon: 'error',
  })
}
