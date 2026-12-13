import assert from "node:assert/strict"

export function midpoint(range) {
  assert.equal(range.start.line, range.end.line, "the query marker must be single-line")
  return {
    line: range.start.line,
    character: range.start.character
      + Math.floor((range.end.character - range.start.character) / 2),
  }
}

export function positionAt(source, offset) {
  const before = source.slice(0, offset)
  const line = before.split("\n").length - 1
  const lineStart = before.lastIndexOf("\n") + 1
  return { line, character: offset - lineStart }
}

export function textInRange(source, range) {
  const lines = source.split("\n")
  assert.equal(range.start.line, range.end.line, "this semantic slice uses single-line ranges")
  return lines[range.start.line].slice(range.start.character, range.end.character)
}

export function withoutOpaqueCompletionData(item) {
  const { data: _data, ...stable } = item
  return stable
}

export function rangeOf(source, name) {
  const start = source.indexOf(name)
  return { start: positionAt(source, start), end: positionAt(source, start + name.length) }
}
