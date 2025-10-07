export function isType(obj: any, type: any): boolean {
  return typeof type !== 'undefined' && obj instanceof type
}
