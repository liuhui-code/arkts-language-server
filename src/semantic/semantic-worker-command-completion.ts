import type { SemanticWorkerJsonValue, SemanticWorkerTerminalCancellationState } from "./worker-protocol.js"

export interface Deferred<T> {
  readonly promise: Promise<T>
  resolve(value: T): void
  reject(error: unknown): void
}

export interface RootSemanticWorkerRequestHandle {
  readonly result: Promise<SemanticWorkerJsonValue>
  cancel(reason: SemanticWorkerTerminalCancellationState): SemanticWorkerTerminalCancellationState
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => { resolve = onResolve; reject = onReject })
  return { promise, resolve, reject }
}

export function requestHandle(result: Promise<SemanticWorkerJsonValue>,
  cancel: (reason: SemanticWorkerTerminalCancellationState) => SemanticWorkerTerminalCancellationState): RootSemanticWorkerRequestHandle {
  return Object.freeze({ result, cancel })
}
