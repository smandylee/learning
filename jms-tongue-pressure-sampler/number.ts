export function fix_precision(x: number): number {
  return Math.round(x * 1000) / 1000
}
