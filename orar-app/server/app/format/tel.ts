export function formatTel(tel: string) {
  return tel.replace(/(\d{3})(\d{4})(\d{4})/, '$1 $2-$3')
}
