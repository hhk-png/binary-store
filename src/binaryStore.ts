import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'
import {
  nodeReadableToArrayBuffer,
  readableStreamToArrayBuffer,
  stringToArrayBuffer,
  viewToArrayBuffer,
  websocketToArrayBuffer,
} from './transformToArrayBuffer'
import { isType } from './util'

// interface BinaryStoreOptions {
//   littleEndian?: boolean
// }

type BinaryInput = ArrayBuffer | ArrayBufferView | Blob
  | File | string | ReadableStream | TransformStream | WebSocket
  | any

// type DetailedInputType = 'arraybuffer' | 'view'

// interface BinaryOutput {
//   type: any
//   value: ArrayBuffer
// }

// TODO: init type, base32,64, etc
async function toArrayBuffer(input: BinaryInput): Promise<ArrayBuffer> {
  // ArrayBuffer or SharedArrayBuffer
  if (isType(input, ArrayBuffer) || isType(input, SharedArrayBuffer)) {
    return new Uint8Array(input).slice().buffer
  }
  // ArrayBufferView
  else if (ArrayBuffer.isView(input)) {
    return viewToArrayBuffer(input)
  }
  // Blob, File, Response
  else if (isType(input, Blob) || isType(input, File) || isType(input, Response)) {
    return await input.arrayBuffer()
  }
  else if (isType(input, ReadableStream)) {
    return await readableStreamToArrayBuffer(input)
  }
  else if (isType(input, TransformStream)) {
    return await readableStreamToArrayBuffer(input.readable)
  }
  else if (typeof input?.read === 'function' && typeof input?.on === 'function') {
    return await nodeReadableToArrayBuffer(input)
  }
  else if (isType(input, WebSocket)) {
    return await websocketToArrayBuffer(input)
  }
  else if (typeof input === 'string') {
    // convert hex, base64, base32, base58... to ArrayBuffer
    return stringToArrayBuffer(input)
  }
  else {
    throw new TypeError(`Unsupported input type: ${typeof input}`)
  }
}

class BinaryStoreClass {
  private data!: ArrayBuffer
  get currentArrayBuffer(): ArrayBuffer {
    return this.data
  }

  constructor(
    private input: BinaryInput,
  ) { }

  public async loadArrayBuffer(): Promise<void> {
    this.data = await toArrayBuffer(this.input)
  }

  public asUint8Array(): Uint8Array {
    return new Uint8Array(this.data)
  }

  public asUint16Array(): Uint16Array {
    return new Uint16Array(this.data)
  }

  public asUint32Array(): Uint32Array {
    return new Uint32Array(this.data)
  }

  public asFloat32Array(): Float32Array {
    return new Float32Array(this.data)
  }

  public asFloat64Array(): Float64Array {
    return new Float64Array(this.data)
  }

  public asDataView(): DataView {
    return new DataView(this.data)
  }

  public asUint8ClampedArray(): Uint8ClampedArray {
    return new Uint8ClampedArray(this.data)
  }

  public asInt8Array(): Int8Array {
    return new Int8Array(this.data)
  }

  public asInt16Array(): Int16Array {
    return new Int16Array(this.data)
  }

  public asInt32Array(): Int32Array {
    return new Int32Array(this.data)
  }

  public asBigUint64Array(): BigUint64Array {
    return new BigUint64Array(this.data)
  }

  public asBigInt64Array(): BigInt64Array {
    return new BigInt64Array(this.data)
  }

  public asHex(): string {
    return Buffer.from(this.data).toString('hex')
  }

  public asBase64(): string {
    return Buffer.from(this.data).toString('base64')
  }

  public asBase64Url(): string {
    return Buffer.from(this.data).toString('base64url')
  }

  public asText(): string {
    return Buffer.from(this.data).toString('utf-8')
  }

  // TODO: BlobType
  public asBlob(): Blob {
    return new Blob([this.data])
  }

  public asArrayBuffer(): ArrayBuffer {
    return this.data
  }

  // TODO: FileType
  public asFile(): File {
    return new File([this.data], 'binary', { type: 'application/octet-stream' })
  }

  public asBuffer(): Buffer {
    return Buffer.from(this.data)
  }

  public asReadableStream(): ReadableStream {
    const data = this.data
    return new ReadableStream({
      start(controller) {
        controller.enqueue(data)
        controller.close()
      },
    })
  }

  public asNodeReadable(): Readable {
    return Readable.from([Buffer.from(this.data)])
  }

  public asWritableStream(): WritableStream {
    const chunks: Uint8Array[] = []
    const stream = new WritableStream<Uint8Array>({
      write(chunk) {
        chunks.push(chunk)
      },
      close: () => {
        this.data = new Uint8Array(chunks.reduce((a, b) => a + b.length, 0)).buffer
      },
    })
    return stream
  }

  public asResponse(): Response {
    return new Response(this.data)
  }

  public asDataURL(type = 'application/octet-stream'): string {
    return URL.createObjectURL(new Blob([this.data], { type }))
  }

  public postToWorker(port: MessagePort): void {
    port.postMessage(this.data, [this.data])
  }

  public asTransformStream(): TransformStream<Uint8Array, Uint8Array> {
    const data = this.data
    const readable = new ReadableStream({
      start(controller) {
        controller.enqueue(data)
        controller.close()
      },
    })

    const transform = new TransformStream<Uint8Array, Uint8Array>()
    readable.pipeTo(transform.writable)

    return transform
  }

  public asSendWebsocket(): WebSocket {
    const data = this.data
    const ws = new WebSocket('ws://localhost:8080')
    ws.binaryType = 'arraybuffer'
    ws.onopen = () => ws.send(data)
    return ws
  }

  public asSharedArrayBuffer(): SharedArrayBuffer {
    const sharedBuffer = new SharedArrayBuffer(this.data.byteLength)
    new Uint8Array(sharedBuffer).set(new Uint8Array(this.data))
    return sharedBuffer
  }
}

export async function loadBinary(input: BinaryInput): Promise<Omit<BinaryStoreClass, 'loadArrayBuffer'>> {
  const instance = new BinaryStoreClass(input)
  await instance.loadArrayBuffer()
  return instance
}
