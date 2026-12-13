const string = { type: "string", minLength: 1 }
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum })
const workspace = { workspaceRoot: string, cacheDirectory: string }
const query = { ...workspace, query: { type: "string" }, limit: integer(1, 1000), reconcile: { type: "boolean" } }
const position = { type: "object", additionalProperties: false, required: ["line", "character"],
  properties: { line: integer(0, 4_294_967_295), character: integer(0, 4_294_967_295) } }
const command = (description, properties, required, mutatesIndex, semantics) => ({
  description, mutatesIndex: mutatesIndex || Object.hasOwn(properties, "reconcile"), semantics,
  annotations: { readOnlyHint: semantics === "metadata" || semantics === "offline-log-evidence",
    destructiveHint: false, openWorldHint: false },
  inputSchema: { type: "object", additionalProperties: false, properties, required },
})
export const commands = {
  schema: command("Discover the versioned CLI contract", {}, [], false, "metadata"),
  build: command("Reconcile workspace files through the versioned maintenance owner",
    { ...workspace, force: { type: "boolean" } }, Object.keys(workspace), true, "index-qualification"),
  search: command("Search indexed symbols; reconciliation is explicit", {
    ...query, excludedUris: { type: "array", maxItems: 256, items: string },
  }, [...Object.keys(workspace), "query"], false, "lexical-symbols"),
  exports: command("Search indexed exports; reconciliation is explicit", query,
    [...Object.keys(workspace), "query"], false, "lexical-exports"),
  references: command("Return lexical candidate files, never compiler-verified references", {
    ...workspace, declarationUri: string, declarationPosition: position,
    limit: integer(1, 1000), reconcile: { type: "boolean" },
  }, [...Object.keys(workspace), "declarationUri", "declarationPosition"], false, "index-candidates"),
  status: command("Observe the CLI session's index, maintenance and reader state", workspace,
    Object.keys(workspace), false, "index-observation"),
  doctor: command("Observe a new CLI sidecar session and its executable identity", workspace,
    Object.keys(workspace), false, "index-diagnosis"),
  "diagnose-log": command("Summarize bounded local log evidence for one PID; no live liveness claim", {
    logFile: string, pid: integer(1, Number.MAX_SAFE_INTEGER), maxBytes: integer(1024, 16 * 1024 * 1024),
  }, ["logFile", "pid"], false, "offline-log-evidence"),
}

export function contract() {
  return { name: "arkts-index", protocol: "arkts.index-cli.v1", commands,
    outputSchema: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object", additionalProperties: false, required: ["schemaVersion", "command", "ok"],
      properties: { schemaVersion: { const: 1 }, command: { type: ["string", "null"] }, ok: { type: "boolean" },
        result: { type: "object" }, error: { type: "object", additionalProperties: false,
          required: ["code", "message"], properties: { code: { type: "string" }, message: { type: "string" },
            evidence: { type: "object" } } } },
      oneOf: [{ required: ["result"], properties: { ok: { const: true } } },
        { required: ["error"], properties: { ok: { const: false } } }],
    },
    input: "One JSON object via stdin or --input JSON",
    output: "One JSON envelope on stdout; operational output on stderr",
    exitCodes: { success: 0, operationalError: 1, invalidInput: 2, timeout: 3 },
    positions: "zero-based UTF-16", defaultTimeoutMs: 30_000,
    freshness: "Reopened data is not freshly qualified. Set reconcile:true to validate current disk inputs.",
    mutation: "initialize opens/creates cache metadata; reconcile:true writes index data. Source files are never edited.",
  }
}

export function validate(value, schema, field = "input") {
  const fail = detail => { throw Object.assign(new Error(`${field}: ${detail}`), { code: "invalid_input" }) }
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail("expected object")
    for (const key of schema.required ?? []) if (!(key in value)) fail(`missing ${key}`)
    for (const [key, item] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, key)) fail(`unknown field ${key}`)
      validate(item, schema.properties[key], `${field}.${key}`)
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value) || value.length > schema.maxItems) fail("invalid array length")
    value.forEach((item, index) => validate(item, schema.items, `${field}[${index}]`))
  } else if (schema.type === "integer") {
    if (!Number.isSafeInteger(value) || value < schema.minimum || value > schema.maximum) fail("integer out of range")
  } else if (typeof value !== schema.type || schema.minLength && value.length < schema.minLength) {
    fail(`expected ${schema.type}${schema.minLength ? " (nonempty)" : ""}`)
  }
}
