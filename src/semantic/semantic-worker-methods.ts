/** Closed internal RPC vocabulary; public LSP capabilities are separately qualified. */
export const SEMANTIC_WORKER_METHODS = Object.freeze([
  "complete",
  "resolveCompletion",
  "define",
  "typeDefinitions",
  "implementations",
  "references",
  "prepareRename",
  "rename",
  "documentHighlights",
  "inlayHints",
  "foldingRanges",
  "formatDocument",
  "documentSymbols",
  "diagnose",
  "codeActions",
  "resolveCodeAction",
  "hover",
  "signatureHelp",
  "prepareCallHierarchy",
  "outgoingCalls",
  "incomingCalls",
  "semanticReadiness",
  "prepareDocument",
  "prepareScope",
] as const)

export type SemanticWorkerMethod = typeof SEMANTIC_WORKER_METHODS[number]
