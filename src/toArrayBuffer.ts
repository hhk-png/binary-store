import type { BinaryInput, BinaryType, ReturnedArrayBuffer } from './types'
import { Buffer } from 'node:buffer'
import { getConstructorName, isType, mergeUint8ArrayChunks } from './util'

// 'ArrayBuffer' | 'SharedArrayBuffer'
export function cloneArrayBuffer(input: ArrayBuffer | SharedArrayBuffer): ReturnedArrayBuffer {
  return {
    arrayBuffer: new Uint8Array(input).slice().buffer,
    type: getConstructorName(input) as 'ArrayBuffer' | 'SharedArrayBuffer',
  }
}

// 'Uint8Array' | 'Uint16Array' | 'Uint32Array' |
// 'Int8Array' | 'Int16Array' | 'Int32Array' | 'Float32Array' | 'Float64Array' | 'DataView' | 'Buffer' |
// 'Uint8ClampedArray' | 'BigUint64Array' | 'BigInt64Array'
export function viewToArrayBuffer(input: ArrayBufferView): ReturnedArrayBuffer {
  const arrayBuffer = input.buffer.slice(
    input.byteOffset,
    input.byteOffset + input.byteLength,
  ) as ArrayBuffer
  const type = getConstructorName(input) as BinaryType
  return { arrayBuffer, type }
}

// 'Blob' | 'File' | 'Response'
export async function binaryDataToArrayBuffer(input: Blob | File | Response): Promise<ReturnedArrayBuffer> {
  return {
    arrayBuffer: await input.arrayBuffer(),
    type: getConstructorName(input) as 'Blob' | 'File' | 'Response',
  }
}

// 'ReadableStream' | 'TransformStream'
export async function readableStreamToArrayBuffer(
  stream: ReadableStream<Uint8Array> | TransformStream<Uint8Array>,
): Promise<ReturnedArrayBuffer> {
  if (stream instanceof TransformStream) {
    stream = stream.readable
  }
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

  return {
    arrayBuffer: mergeUint8ArrayChunks(chunks, totalLength),
    type: getConstructorName(stream) as 'ReadableStream' | 'TransformStream',
  }
}

// 'WebSocket'
export async function websocketToArrayBuffer(ws: WebSocket): Promise<ReturnedArrayBuffer> {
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

  return {
    arrayBuffer: mergeUint8ArrayChunks(chunks),
    type: 'WebSocket',
  }
}

/**
 * string -> ArrayBuffer
 */
export type EncodingType = 'hex' | 'base64' | 'base32' | 'base58' | 'base85' | 'string'

export function binaryStringToArrayBuffer(str: string): ReturnedArrayBuffer {
  const trimmed = str.trim()
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length % 2 === 0) {
    // hex
    return {
      arrayBuffer: hexToArrayBuffer(trimmed),
      type: 'hex',
    }
  }
  else if (/^[A-Z0-9+/]+={0,2}$/i.test(trimmed)) {
    // base64
    return {
      arrayBuffer: base64ToArrayBuffer(trimmed),
      type: 'base64',
    }
  }
  else if (/^[A-Z2-7]+={0,6}$/.test(trimmed)) {
    // base32
    return {
      arrayBuffer: base32ToArrayBuffer(trimmed),
      type: 'base32',
    }
  }
  else if (/^[1-9A-HJ-NP-Za-km-z]+$/.test(trimmed)) {
    // base58
    return {
      arrayBuffer: base58ToArrayBuffer(trimmed),
      type: 'base58',
    }
  }
  // ! - u
  else if (/^[\x21-\x7A]+$/.test(trimmed)) {
    // base85
    return {
      arrayBuffer: base85ToArrayBuffer(trimmed),
      type: 'base85',
    }
  }
  else {
    // string
    return {
      arrayBuffer: new TextEncoder().encode(trimmed).buffer as ArrayBuffer,
      type: 'string',
    }
  }
}

export function hexToArrayBuffer(hex: string): ArrayBuffer {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes.buffer
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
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

export function base32ToArrayBuffer(base32: string): ArrayBuffer {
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

export function base58ToArrayBuffer(base58: string): ArrayBuffer {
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

export function base85ToArrayBuffer(base85: string): ArrayBuffer {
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

export async function toArrayBuffer(input: BinaryInput): Promise<ReturnedArrayBuffer> {
  // ArrayBuffer or SharedArrayBuffer
  if (isType(input, ArrayBuffer) || isType(input, SharedArrayBuffer)) {
    return cloneArrayBuffer(input as ArrayBuffer | SharedArrayBuffer)
  }
  // ArrayBufferView
  else if (ArrayBuffer.isView(input)) {
    return viewToArrayBuffer(input)
  }
  // Blob, File, Response
  else if (isType(input, Blob) || isType(input, File) || isType(input, Response)) {
    return await binaryDataToArrayBuffer(input as Blob | File | Response)
  }
  else if (isType(input, ReadableStream) || isType(input, TransformStream)) {
    return await readableStreamToArrayBuffer(input as ReadableStream | TransformStream)
  }
  // else if (typeof input?.read === 'function' && typeof input?.on === 'function') {
  //   return await nodeReadableToArrayBuffer(input)
  // }
  else if (isType(input, WebSocket)) {
    return await websocketToArrayBuffer(input as WebSocket)
  }
  else if (typeof input === 'string') {
    // convert hex, base64, base32, base58... to ArrayBuffer
    return binaryStringToArrayBuffer(input)
  }
  else {
    throw new TypeError(`Unsupported input type: ${typeof input}`)
  }
}

// TODO:
// export async function nodeReadableToArrayBuffer(stream: any): Promise<ArrayBuffer> {
//   const chunks: Uint8Array[] = []
//   let totalLength = 0

//   await new Promise<void>((resolve, reject) => {
//     stream.on('data', (chunk: Buffer | Uint8Array) => {
//       const arr = Buffer.isBuffer(chunk) ? new Uint8Array(chunk) : chunk
//       chunks.push(arr)
//       totalLength += arr.byteLength
//     })
//     stream.on('end', () => resolve())
//     stream.on('error', (err: any) => reject(err))
//   })

//   return mergeUint8ArrayChunks(chunks, totalLength)
// }
