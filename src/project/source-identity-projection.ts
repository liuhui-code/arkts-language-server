import path from "node:path"
import type { Stats } from "node:fs"

/** Pure data from an original load stamp. This object proves no currentness. */
export interface SourceIdentityProjection {
  readonly file: string
  readonly stamp: string
  readonly parent: string
  readonly name: string
  readonly physicalParent: string
  readonly identity: { readonly physicalPath: string; readonly stamp: string }
  readonly fields: readonly [number, number, number, number, number]
}

const issued = new WeakSet<SourceIdentityProjection>()

export function sourceIdentityProjection(file: string, stamp: string): SourceIdentityProjection | undefined {
  try {
    const fields: unknown = JSON.parse(stamp)
    if (!Array.isArray(fields) || fields.length !== 6 || typeof fields[0] !== "string"
      || !path.isAbsolute(fields[0]) || path.basename(fields[0]) !== path.basename(file)
      || !Number.isSafeInteger(fields[1]) || fields[1] < 0
      || !Number.isSafeInteger(fields[2]) || fields[2] <= 0
      || !Number.isSafeInteger(fields[3]) || fields[3] < 0
      || typeof fields[4] !== "number" || !Number.isFinite(fields[4])
      || typeof fields[5] !== "number" || !Number.isFinite(fields[5])
      || JSON.stringify(fields) !== stamp) return
    const projection: SourceIdentityProjection = Object.freeze({ file, stamp,
      parent: path.dirname(file), name: path.basename(file), physicalParent: path.dirname(fields[0]),
      identity: Object.freeze({ physicalPath: fields[0], stamp }),
      fields: Object.freeze([fields[1], fields[2], fields[3], fields[4], fields[5]] as const),
    })
    issued.add(projection)
    return projection
  } catch { return undefined }
}

export function ownsSourceIdentityProjection(value: SourceIdentityProjection | undefined,
  file: string, stamp: string): value is SourceIdentityProjection {
  return value !== undefined && issued.has(value) && value.file === file && value.stamp === stamp
}

export function sourceProjectionMatches(projection: SourceIdentityProjection,
  stat: Pick<Stats, "dev" | "ino" | "size" | "mtimeMs" | "ctimeMs">): boolean {
  const [dev, ino, size, mtime, ctime] = projection.fields
  return stat.dev === dev && stat.ino === ino && stat.size === size && stat.mtimeMs === mtime && stat.ctimeMs === ctime
}
