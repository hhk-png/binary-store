import { Buffer } from 'node:buffer'

export function asUint8Array(input: ArrayBuffer): Uint8Array<ArrayBuffer> {
  return new Uint8Array(input)
}

export function asUint16Array(input: ArrayBuffer): Uint16Array<ArrayBuffer> {
  return new Uint16Array(input)
}

export function asUint32Array(input: ArrayBuffer): Uint32Array<ArrayBuffer> {
  return new Uint32Array(input)
}

export function asFloat32Array(input: ArrayBuffer): Float32Array<ArrayBuffer> {
  return new Float32Array(input)
}

export function asFloat64Array(input: ArrayBuffer): Float64Array<ArrayBuffer> {
  return new Float64Array(input)
}

export function asDataView(input: ArrayBuffer): DataView<ArrayBuffer> {
  return new DataView(input)
}

export function asUint8ClampedArray(input: ArrayBuffer): Uint8ClampedArray<ArrayBuffer> {
  return new Uint8ClampedArray(input)
}

export function asInt8Array(input: ArrayBuffer): Int8Array<ArrayBuffer> {
  return new Int8Array(input)
}

export function asInt16Array(input: ArrayBuffer): Int16Array<ArrayBuffer> {
  return new Int16Array(input)
}

export function asInt32Array(input: ArrayBuffer): Int32Array<ArrayBuffer> {
  return new Int32Array(input)
}

export function asBigUint64Array(input: ArrayBuffer): BigUint64Array<ArrayBuffer> {
  return new BigUint64Array(input)
}

export function asBigInt64Array(input: ArrayBuffer): BigInt64Array<ArrayBuffer> {
  return new BigInt64Array(input)
}

export function asHex(input: ArrayBuffer): string {
  const bytes = new Uint8Array(input)
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function asBase64(input: ArrayBuffer): string {
  let binary = ''
  const bytes = new Uint8Array(input)
  const len = bytes.byteLength
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export function asBase64Url(input: ArrayBuffer): string {
  return asBase64(input)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function asBase32(input: ArrayBuffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bytes = new Uint8Array(input)
  let bits = 0
  let value = 0
  let output = ''

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]
    bits += 8

    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }

  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31]
  }

  return output
}

export function asBase58(input: ArrayBuffer): string {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const bytes = new Uint8Array(input)
  const digits = [0]

  for (const byte of bytes) {
    let carry = byte
    for (let j = 0; j < digits.length; j++) {
      const val = digits[j] * 256 + carry
      digits[j] = val % 58
      carry = Math.floor(val / 58)
    }
    while (carry > 0) {
      digits.push(carry % 58)
      carry = Math.floor(carry / 58)
    }
  }

  // leading zeros
  for (const byte of bytes) {
    if (byte === 0)
      digits.push(0)
    else break
  }

  return digits.reverse().map(d => alphabet[d]).join('')
}

export function asBase85(input: ArrayBuffer): string {
  const alphabet = (
    '!' + '"' + '#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~'
  )
  const bytes = new Uint8Array(input)
  let output = ''
  let value = 0
  let count = 0

  for (const b of bytes) {
    value = value * 256 + b
    count++
    if (count === 4) {
      let chunk = ''
      for (let i = 0; i < 5; i++) {
        chunk = alphabet[value % 85] + chunk
        value = Math.floor(value / 85)
      }
      output += chunk
      count = 0
      value = 0
    }
  }

  if (count > 0) {
    for (let i = count; i < 4; i++) value *= 256
    let chunk = ''
    for (let i = 0; i < count + 1; i++) {
      chunk = alphabet[value % 85] + chunk
      value = Math.floor(value / 85)
    }
    output += chunk
  }

  return output
}

export function asText(input: ArrayBuffer): string {
  return new TextDecoder().decode(input)
}

export function asBlob(
  input: ArrayBuffer,
  type: string = 'application/octet-stream',
): Blob {
  return new Blob([input], { type })
}

export function asFile(
  input: ArrayBuffer,
  filename: string,
  type = 'application/octet-stream',
): File {
  return new File([input], filename, { type })
}

export function asBuffer(input: ArrayBuffer): Buffer {
  return Buffer.from(input)
}

export function asReadableStream(input: ArrayBuffer): ReadableStream {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(input)
      controller.close()
    },
  })
}

// TODO: asNodeReadable, writableStream

export function asResponse(
  input: ArrayBuffer,
  type = 'application/octet-stream',
): Response {
  const blob = new Blob([input], { type })
  return new Response(blob, {
    status: 200,
    headers: { 'Content-Type': type },
  })
}

export function asDataURL(
  input: ArrayBuffer,
  type = 'application/octet-stream',
): string {
  return URL.createObjectURL(new Blob([input], { type }))
}

export function asPostToWorker(input: ArrayBuffer, port: MessagePort): void {
  port.postMessage(input, [input])
}

export function asTransformStream(input: ArrayBuffer): TransformStream<Uint8Array, Uint8Array> {
  const readable = new ReadableStream({
    start(controller) {
      controller.enqueue(input)
      controller.close()
    },
  })

  const transform = new TransformStream<Uint8Array, Uint8Array>()
  readable.pipeTo(transform.writable)

  return transform
}

export function asSendWebsocket(input: ArrayBuffer, url: string): WebSocket {
  const data = input
  const ws = new WebSocket(url)
  ws.binaryType = 'arraybuffer'
  ws.onopen = () => ws.send(data)
  return ws
}

export function asSharedArrayBuffer(input: ArrayBuffer): SharedArrayBuffer {
  const sharedBuffer = new SharedArrayBuffer(input.byteLength)
  new Uint8Array(sharedBuffer).set(new Uint8Array(input))
  return sharedBuffer
}
