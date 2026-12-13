const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
const { isMainThread, threadId } = require("node:worker_threads")

// Control the budget input during explicit pressure; RSS and compiler results stay real.
if (!isMainThread) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR || "")
  if (!path.basename(directory).startsWith("arkts-resident-interactive-")) throw Error("private interactive fixture required")
  const window = path.join(directory, "recycle-budget-window.json")
  globalThis.__recycleBudgetWindow = (rss, normalBudget) => {
    if (!fs.existsSync(window)) return normalBudget
    const { budgetBytes } = JSON.parse(fs.readFileSync(window, "utf8"))
    if (!Number.isSafeInteger(budgetBytes) || budgetBytes <= 0) throw Error("positive controlled budget required")
    fs.appendFileSync(path.join(directory, "recycle-budget-observed.jsonl"),
      JSON.stringify({ pid: process.pid, threadId, rss, normalBudget, budgetBytes }) + "\n")
    return budgetBytes
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") source += `\n{
      if(typeof SemanticMemoryPolicy!=='function')throw Error('real memory policy required');
      const levelFor=SemanticMemoryPolicy.prototype.levelFor;
      SemanticMemoryPolicy.prototype.levelFor=function(rss,budget){
        return Reflect.apply(levelFor,this,[rss,globalThis.__recycleBudgetWindow(rss,budget)])
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
