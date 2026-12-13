import type { ScriptRecord } from "./typescript-script-record.js"

export function exactSourcePosition(
  script: ScriptRecord,
  generatedOffset: number,
): number | undefined {
  if (
    !Number.isSafeInteger(generatedOffset)
    || generatedOffset < 0
    || generatedOffset > script.content.length
  ) return undefined
  const sourceOffset = script.virtualDocument.toSourceOffset(generatedOffset)
  return script.virtualDocument.toGeneratedOffset(sourceOffset) === generatedOffset
    ? sourceOffset
    : undefined
}
