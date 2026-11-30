import type { SemanticQuery } from "../contracts/semantic-engine.js"

/** Cost hint, never a scope or freshness proof. Avoid a private Program and
 * target-path reads for obvious non-binding queries. Ambiguous comments or
 * escaped declarations may use the complete route; positive hints must still
 * pass the actual compiler's syntax, symbol and exact definition qualification.
 * Do not reuse the references-only let/const hint or add another syntax parser. */
export function hasSourceNavigationCandidate(query: SemanticQuery, checkpoint: () => void): boolean {
  checkpoint()
  const line = query.document.text.split(/\r\n|\r|\n/)[query.position.line]
  if (!line) return false
  let name: string | undefined
  for (const token of line.matchAll(/[$_\p{ID_Start}][$_\p{ID_Continue}\u200c\u200d]*/gu)) {
    checkpoint()
    if (token.index! <= query.position.character && query.position.character <= token.index! + token[0].length) {
      name = token[0]; break
    }
  }
  if (!name) return false
  for (const pattern of [
    /\b(?:let|const)\s+([$_\p{ID_Start}][$_\p{ID_Continue}\u200c\u200d]*)/gu,
    /[(,]\s*(?:\.\.\.\s*)?([$_\p{ID_Start}][$_\p{ID_Continue}\u200c\u200d]*)\s*(?=[?:=,)])/gu,
  ]) {
    for (const candidate of query.document.text.matchAll(pattern)) {
      checkpoint()
      if (candidate[1] === name) return true
    }
  }
  // Match each whole name once, then inspect its suffix. An unanchored greedy
  // identifier-plus-arrow regex retries at every character in a long literal
  // or name, making this pre-query hint quadratic and unresponsive to cancel.
  for (const token of query.document.text.matchAll(/[$_\p{ID_Start}][$_\p{ID_Continue}\u200c\u200d]*/gu)) {
    checkpoint()
    if (token[0] === name && /^\s*=>/.test(query.document.text.slice(token.index! + token[0].length))) return true
  }
  return false
}
