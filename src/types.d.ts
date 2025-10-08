export type BinaryInput = ArrayBuffer | SharedArrayBuffer | ArrayBufferView | Blob
  | File | Response | string | ReadableStream | TransformStream | WebSocket

export type BinaryType = 'ArrayBuffer' | 'SharedArrayBuffer' | 'Uint8Array' | 'Uint16Array' | 'Uint32Array'
  | 'Int8Array' | 'Int16Array' | 'Int32Array' | 'Float32Array' | 'Float64Array' | 'DataView' | 'Buffer'
  | 'Uint8ClampedArray' | 'BigUint64Array' | 'BigInt64Array' | 'Blob' | 'File' | 'Response'
  | 'ReadableStream' | 'TransformStream' | 'WebSocket'
  | 'hex' | 'base64' | 'base64url' | 'base32' | 'base58' | 'base85' | 'string'

export interface ReturnedArrayBuffer {
  arrayBuffer: ArrayBuffer
  type: BinaryType
}
