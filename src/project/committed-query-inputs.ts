import path from "node:path"
import { SemanticInputUnavailableError } from "../core/types/typescript-query-inputs.js"

export type QueryInputConsistency = "snapshot" | "strict-disk"
const configured = process.env.ARKTS_QUERY_INPUT_CONSISTENCY ?? "snapshot"
if (configured !== "snapshot" && configured !== "strict-disk") {
  throw new Error("ARKTS_QUERY_INPUT_CONSISTENCY must be snapshot or strict-disk")
}
const defaultConsistency: QueryInputConsistency = configured
const trusted = new WeakSet<CommittedQueryInputs>()
export interface CommittedQueryInputs {
  readonly member: object
  readonly revision: number
  current(): boolean
  uncertain(): void
}
interface Context {
  readonly roots: Map<string, CommittedQueryInputs>
  readonly producers: Map<object, CommittedQueryInputs>
  readonly captured: Set<CommittedQueryInputs>
}
let context: Context | undefined

/** Store-produced input state, never a statement about unobserved current disk. */
export function committedQueryInputs(member: object, revision: number,
  current: () => boolean, uncertain: () => void): CommittedQueryInputs {
  const value = Object.freeze({ member, revision, current, uncertain })
  trusted.add(value)
  return value
}
export function isCommittedQuery(): boolean { return context !== undefined }
export function registerCommittedInputs(root: string, physical: string, producer: object,
  inputs: CommittedQueryInputs): void {
  if (!context || !trusted.has(inputs)) return
  if (!inputs.current()) throw new SemanticInputUnavailableError()
  const existing = context.roots.get(path.resolve(root)) ?? context.roots.get(path.resolve(physical))
  if (existing && existing !== inputs) throw new SemanticInputUnavailableError()
  context.roots.set(path.resolve(root), inputs)
  context.roots.set(path.resolve(physical), inputs)
  context.producers.set(producer, inputs)
  context.captured.add(inputs)
}
export function committedInputsForProducer(owner: object): CommittedQueryInputs | undefined {
  return context?.producers.get(owner)
}
export function committedInputsForRoot(root: string): CommittedQueryInputs | undefined {
  return context?.roots.get(path.resolve(root))
}

/** Synchronous read transaction; mutations invalidate the original receipt, not its replacement. */
export function withQueryInputConsistency<Result>(run: () => Result,
  consistency: QueryInputConsistency = defaultConsistency): Result {
  const previous = context
  if (consistency === "snapshot" && previous) return run()
  const scope: Context | undefined = consistency === "snapshot"
    ? { roots: new Map(), producers: new Map(), captured: new Set() } : undefined
  context = scope
  let failure: unknown
  try {
    const result = run()
    if (result instanceof Promise) throw new Error("Committed input transactions must not cross await")
    for (const input of scope?.captured ?? []) if (!input.current()) throw new SemanticInputUnavailableError()
    return result
  } catch (error) { failure = error; throw error }
  finally {
    context = previous
    // All compiler leases and the inner physical validation scope have unwound.
    if (failure instanceof SemanticInputUnavailableError) {
      for (const input of scope?.captured ?? []) if (input.current()) input.uncertain()
    }
  }
}
