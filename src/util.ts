export function isType(obj: any, type: any): boolean {
  return typeof type !== 'undefined' && obj instanceof type
}

export function getConstructorName(input: any): string {
  return input.constructor.name
}

export function mergeUint8ArrayChunks(chunks: Uint8Array[], totalLength?: number): ArrayBuffer {
  if (!totalLength)
    totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0)
  const result = new Uint8Array(totalLength)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }
  return result.buffer
}
