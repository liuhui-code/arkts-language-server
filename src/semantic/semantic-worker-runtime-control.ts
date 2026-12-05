import type { MessagePort } from "node:worker_threads"

interface RegisterRootControl {
  readonly control: "registerRoot"
  readonly epoch: number
  readonly rootUri: string
  readonly initialPreparationConsumed?: boolean
}

type ConfigurationControl =
  | { readonly control: "configureProject"; readonly value: unknown }
  | { readonly control: "configureSdk"; readonly value: unknown }

interface MemoryPressureControl {
  readonly control: "applyMemoryPressure"
  readonly value: "level2" | "level3"
}

interface RecycleWitnessControl {
  readonly control: "recycleWitness"
  readonly token: string
}

export type WorkerControl = RegisterRootControl | ConfigurationControl
  | MemoryPressureControl | RecycleWitnessControl | { readonly control: "shutdown" }

export function isWorkerControl(value: unknown): value is WorkerControl {
  if (!value || typeof value !== "object") return false
  const control = (value as { control?: unknown }).control
  if (control === "shutdown") return true
  if (control === "registerRoot") {
    const candidate = value as Partial<RegisterRootControl>
    return Number.isSafeInteger(candidate.epoch)
      && typeof candidate.rootUri === "string"
      && candidate.rootUri.startsWith("file:")
      && (candidate.initialPreparationConsumed === undefined || typeof candidate.initialPreparationConsumed === "boolean")
  }
  if (control === "applyMemoryPressure") {
    return ["level2", "level3"].includes((value as Partial<MemoryPressureControl>).value ?? "")
  }
  if (control === "recycleWitness") {
    return typeof (value as Partial<RecycleWitnessControl>).token === "string"
  }
  return control === "configureProject" || control === "configureSdk"
}

export function requireParentPort(candidate: MessagePort | null): MessagePort {
  if (!candidate) throw new Error("semantic worker requires a parent port")
  return candidate
}

export function pressureWorkerRecycleEnabled(environment: NodeJS.ProcessEnv): boolean {
  return environment.ARKTS_BENCHMARK_CONTROL === "1"
    && environment.ARKTS_L03_PRESSURE_WORKER_RECYCLE === "1"
}
/** The malformed-envelope discriminator shares the runtime command boundary. */
export function isMutationLike(value: unknown): boolean {
  return value !== null && typeof value === "object" && "revision" in value
}
