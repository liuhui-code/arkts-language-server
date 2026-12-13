// Public cancellation/freshness matrix. Navigation and opportunity-only reads use null
// for unavailable/stale responses; precise hot answers are tested separately.
export const semanticReliabilityRequests = [
  ["textDocument/definition", { position: { line: 0, character: 0 } }, null],
  ["textDocument/typeDefinition", { position: { line: 0, character: 0 } }, null],
  ["textDocument/implementation", { position: { line: 0, character: 0 } }, []],
  [
    "textDocument/references",
    { position: { line: 0, character: 0 }, context: { includeDeclaration: false } },
    { staleError: -32801 },
  ],
  ["textDocument/hover", { position: { line: 0, character: 0 } }, null],
  ["textDocument/signatureHelp", { position: { line: 0, character: 0 } }, null],
  ["textDocument/documentHighlight", { position: { line: 0, character: 0 } }, null],
  [
    "textDocument/inlayHint",
    {
      range: {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 1 },
      },
    },
    null,
  ],
  ["textDocument/foldingRange", {}, []],
  [
    "textDocument/formatting",
    { options: { tabSize: 2, insertSpaces: true, trimTrailingWhitespace: true } },
    [],
  ],
  ["textDocument/documentSymbol", {}, []],
]
