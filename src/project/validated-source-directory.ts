import fs from "node:fs"
import path from "node:path"
import { diskIdentity, regularSourceIdentity } from "./source-file-identity.js"
import { requestFileIdentity, requestValidationDirectory, takeCompletedFinalRegularSourceObservation, type ValidationDirectoryProof } from "./request-input-validation.js"
import { ownsSourceIdentityProjection, sourceProjectionMatches, type SourceIdentityProjection } from "./source-identity-projection.js"

/** Only previously load-proven regular sources may use this validation path.
 * Actual reads and symlink leaves keep the original full physical guards. */
export function observedSourceIdentity(file: string, expectedStamp?: string, checkpoint: () => void = () => {},
  sourceDirectories?: (directory: string) => ValidationDirectoryProof | undefined, projection?: SourceIdentityProjection) {
  return requestFileIdentity(file, () => {
    checkpoint()
    if (!expectedStamp) return diskIdentity(file)
    try {
      const plan = ownsSourceIdentityProjection(projection, file, expectedStamp) ? projection : undefined
      const expected = plan ? undefined : JSON.parse(expectedStamp) as unknown[]
      if (!plan && (!Array.isArray(expected) || expected.length !== 6 || typeof expected[0] !== "string"
        || path.basename(expected[0]) !== path.basename(file))) return diskIdentity(file)
      const physicalPath = plan?.identity.physicalPath ?? expected![0] as string
      const parent = plan?.parent ?? path.dirname(file), name = plan?.name ?? path.basename(file)
      const physicalParent = plan?.physicalParent ?? path.dirname(physicalPath)
      const borrowed = takeCompletedFinalRegularSourceObservation(file, physicalParent)
      const before = borrowed ?? fs.lstatSync(file)
      if (borrowed ? (borrowed.mode & 0o170000) !== 0o100000 : !strongFile(before as fs.Stats)) return diskIdentity(file)
      const directory = requestValidationDirectory(parent, () => {
        const captured = sourceDirectories?.(parent)
        checkpoint()
        if (!captured?.current()) return undefined
        return { ...captured, current: () => { checkpoint(); return captured.current() } }
      })
      if (!directory || directory.physicalPath !== physicalParent || !directory.names.has(name)) return diskIdentity(file)
      const identity = plan && sourceProjectionMatches(plan, before) ? plan.identity : regularSourceIdentity(physicalPath, before)
      const after = fs.lstatSync(file)
      if (!strongFile(after)) return undefined
      if (plan && identity === plan.identity && sourceProjectionMatches(plan, after)) return identity
      return regularSourceIdentity(physicalPath, after).stamp === identity.stamp ? identity : undefined
    } catch { checkpoint(); return undefined }
  })
}

function strongFile(stat: fs.Stats): boolean {
  return stat.isFile() && Number.isSafeInteger(stat.ino) && stat.ino > 0
    && Number.isSafeInteger(stat.dev) && stat.dev >= 0
}
