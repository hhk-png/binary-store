import { Buffer } from 'node:buffer'

/**
 * View
 */
export function viewToArrayBuffer(input: ArrayBufferView): ArrayBuffer {
  return input.buffer.slice(
    input.byteOffset,
    input.byteOffset + input.byteLength,
  ) as ArrayBuffer
}

/**
 * string -> ArrayBuffer
 */
export type EncodingType = 'hex' | 'base64' | 'base32' | 'base58' | 'base85' | 'string'

export function stringToArrayBuffer(str: string): ArrayBuffer {
  const trimmed = str.trim()
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length % 2 === 0) {
    // hex
    return hexToArrayBuffer(trimmed)
  }
  else if (/^[A-Z0-9+/]+={0,2}$/i.test(trimmed)) {
    // base64
    return base64ToArrayBuffer(trimmed)
  }
  else if (/^[A-Z2-7]+={0,6}$/.test(trimmed)) {
    // base32
    return base32ToArrayBuffer(trimmed)
  }
  else if (/^[1-9A-HJ-NP-Za-km-z]+$/.test(trimmed)) {
    // base58
    return base58ToArrayBuffer(trimmed)
  }
  // ! - u
  else if (/^[\x21-\x7A]+$/.test(trimmed)) {
    // base85
    return base85ToArrayBuffer(trimmed)
  }
  else {
    // string
    return new TextEncoder().encode(trimmed).buffer as ArrayBuffer
  }
}

function hexToArrayBuffer(hex: string): ArrayBuffer {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes.buffer
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  if (typeof atob !== 'undefined') {
    // browser
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes.buffer
  }
  else if (typeof Buffer !== 'undefined') {
    // Node.js
    return Buffer.from(base64, 'base64').buffer
  }
  else {
    throw new TypeError('No base64 decoder available')
  }
}

function base32ToArrayBuffer(base32: string): ArrayBuffer {
  // RFC4648
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = base32.replace(/=+$/, '').toUpperCase()
  const bytes: number[] = []
  let buffer = 0
  let bitsLeft = 0

  for (const char of clean) {
    const val = alphabet.indexOf(char)
    if (val === -1)
      throw new Error(`Invalid base32 character: ${char}`)
    buffer = (buffer << 5) | val
    bitsLeft += 5
    if (bitsLeft >= 8) {
      bitsLeft -= 8
      bytes.push((buffer >> bitsLeft) & 0xFF)
    }
  }
  return new Uint8Array(bytes).buffer
}

function base58ToArrayBuffer(base58: string): ArrayBuffer {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const base = BigInt(alphabet.length)
  let num = BigInt(0)
  for (const char of base58) {
    const index = BigInt(alphabet.indexOf(char))
    if (index === -1n)
      throw new Error(`Invalid base58 character: ${char}`)
    num = num * base + index
  }
  // convert to Uint8Array
  const bytes: number[] = []
  while (num > 0) {
    bytes.push(Number(num % 256n))
    num /= 256n
  }
  bytes.reverse()
  return new Uint8Array(bytes).buffer
}

function base85ToArrayBuffer(base85: string): ArrayBuffer {
  // Adobe ASCII85，don't handle <~ ~> wrapper
  const chars = base85.trim()
  const bytes: number[] = []
  let value = 0
  let count = 0

  for (const char of chars) {
    const code = char.charCodeAt(0)
    if (code < 33 || code > 117)
      throw new Error(`Invalid base85 character: ${char}`)
    value = value * 85 + (code - 33)
    count++
    if (count === 5) {
      bytes.push((value >> 24) & 0xFF, (value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF)
      value = 0
      count = 0
    }
  }
  if (count > 0) {
    for (let i = count; i < 5; i++) value = value * 85 + 84
    for (let i = 0; i < count - 1; i++) {
      bytes.push((value >> (24 - 8 * i)) & 0xFF)
    }
  }
  return new Uint8Array(bytes).buffer
}

/**
 * stream -> ArrayBuffer
 */
export async function readableStreamToArrayBuffer(stream: ReadableStream<Uint8Array>): Promise<ArrayBuffer> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let totalLength = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done)
      break
    if (value) {
      chunks.push(value)
      totalLength += value.byteLength
    }
  }

  const result = new Uint8Array(totalLength)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }

  return result.buffer
}

export async function nodeReadableToArrayBuffer(stream: any): Promise<ArrayBuffer> {
  const chunks: Uint8Array[] = []
  let totalLength = 0

  await new Promise<void>((resolve, reject) => {
    stream.on('data', (chunk: Buffer | Uint8Array) => {
      const arr = Buffer.isBuffer(chunk) ? new Uint8Array(chunk) : chunk
      chunks.push(arr)
      totalLength += arr.byteLength
    })
    stream.on('end', () => resolve())
    stream.on('error', (err: any) => reject(err))
  })

  return mergeUint8ArrayChunks(chunks, totalLength)
}

export async function websocketToArrayBuffer(ws: WebSocket): Promise<ArrayBuffer> {
  const chunks: Uint8Array[] = []

  await new Promise<void>((resolve, reject) => {
    ws.onmessage = (event: MessageEvent) => {
      let data: Uint8Array
      if (event.data instanceof ArrayBuffer) {
        data = new Uint8Array(event.data)
      }
      else if (event.data instanceof Blob) {
        const reader = new FileReader()
        reader.onload = () => {
          chunks.push(new Uint8Array(reader.result as ArrayBuffer))
        }
        reader.onerror = reject
        reader.readAsArrayBuffer(event.data)
        return
      }
      else if (typeof event.data === 'string') {
        data = new TextEncoder().encode(event.data)
      }
      else {
        return
      }
      chunks.push(data)
    }

    ws.onerror = reject
    ws.onclose = () => resolve()
  })

  const totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0)
  return mergeUint8ArrayChunks(chunks, totalLength)
}

function mergeUint8ArrayChunks(chunks: Uint8Array[], totalLength?: number): ArrayBuffer {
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
