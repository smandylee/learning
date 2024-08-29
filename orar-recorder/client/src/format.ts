export function formatError(error: unknown): string {
  let message = String(error)
  if (message.includes('NetworkError')) {
    return 'NetworkError'
  }
  return message
}
