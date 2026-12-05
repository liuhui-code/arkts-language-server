import { readOwnDataRecord } from "./semantic-worker-record.js"
export interface WorkerPreparationArgs { readonly scope?: "current"; readonly lifetime?: SharedArrayBuffer; readonly foreground?: true }
/** Byte accounting only, after closed decoding; the actual request keeps the
 * fixed four-byte shared cell, never a JSON clone or an arbitrary object. */
export function preparationWireArgs(args: WorkerPreparationArgs) {
  return { ...(args.scope ? { scope: args.scope } : {}), ...(args.foreground ? { foreground: true } : {}), ...(args.lifetime ? { lifetime: null } : {}) }
}
/** Own-data-only, zero-key arguments for preparation and document commands. */
export function decodeEmptyWorkerArgs(value: unknown, invalid: () => Error): Readonly<Record<string, never>> {
  if (!readOwnDataRecord(value, [], [], 0)) throw invalid()
  return Object.freeze({})
}

/** A closed scope selector cannot smuggle unvalidated compiler roots. */
export function decodeWorkerScopeArgs(value: unknown, invalid: () => Error, validateLifetime: (cell: unknown) => unknown,
  scopeSelector = true): WorkerPreparationArgs {
  const record = readOwnDataRecord(value, [], scopeSelector ? ["scope", "lifetime", "foreground"] : ["lifetime"], 3)
  if (!record || Object.hasOwn(record, "scope") && record.scope !== "current") throw invalid()
  if (Object.hasOwn(record, "foreground") && record.foreground !== true) throw invalid()
  if (Object.hasOwn(record, "lifetime")) {
    try { validateLifetime(record.lifetime) } catch { throw invalid() }
  }
  return Object.freeze({ ...(record.scope === "current" ? { scope: "current" as const } : {}),
    ...(record.foreground === true ? { foreground: true as const } : {}),
    ...(Object.hasOwn(record, "lifetime") ? { lifetime: Object.freeze(record.lifetime as SharedArrayBuffer) } : {}) })
}
