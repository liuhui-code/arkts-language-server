export type InputValidationKind = "membership" | "membership-consumer"
export interface InputVersion { readonly epoch: number; readonly revision: number }
export interface ValidatedInput {
  readonly epoch: number
  readonly revision: number
  /** Original loaded facts, including additions, never a cached validity answer. */
  readonly validate: () => boolean
  readonly kind?: InputValidationKind
  readonly requiredMemberships?: ReadonlyMap<object, InputVersion>
  /** Closed syntax domain, or a pending factory ownership provider resolved only after commit. */
  readonly scopeDomain?: object
}

/** Only an exact mandatory consumer may replace the duplicate top-level member pass. */
export function requiredFinalMemberships(inputs: ReadonlyMap<object, ValidatedInput>) {
  const obligations = new Map<object, InputVersion & { readonly consumers: Set<object> }>()
  for (const [consumer, input] of inputs) if (input.kind === "membership-consumer") {
    for (const [owner, expected] of input.requiredMemberships ?? []) {
      const producer = inputs.get(owner)
      if (producer?.kind !== "membership" || producer.epoch !== expected.epoch
        || producer.revision !== expected.revision) continue
      const obligation = obligations.get(owner) ?? { ...expected, consumers: new Set<object>() }
      obligation.consumers.add(consumer); obligations.set(owner, obligation)
    }
  }
  return obligations
}
