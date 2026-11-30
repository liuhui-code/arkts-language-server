// Isolated public-LSP fixture: hold every actual Held.ets diagnosis, including
// its retry, and observe cancellation through the real shared request signal.
const path = require('node:path'), Module = require('node:module')
const dir = path.dirname(process.env.ARKTS_LSP_LOG_DIR || '')
if (!path.basename(dir).startsWith('arkts-semantic-ready-')) throw Error('private fixture required')
const compile = Module.prototype._compile
Module.prototype._compile = function(source, file) {
  if (path.basename(file) === 'server.cjs') source += `\n{
    const request = SemanticWorkerRecycle.prototype.request;
    SemanticWorkerRecycle.prototype.request = async function(root, input, signal, ...rest) {
      const fs = require('node:fs'), path = require('node:path'), dir = ${JSON.stringify(dir)};
      const arm = path.join(dir, 'diagnostic-admission-arm');
      const gated = input.method === 'define' && fs.existsSync(arm);
      if (gated) {
        fs.unlinkSync(arm); fs.writeFileSync(path.join(dir, 'diagnostic-admission-entered'), 'actual parent admission');
        while (!fs.existsSync(path.join(dir, 'diagnostic-admission-release'))) {
          if (signal?.aborted) fs.writeFileSync(path.join(dir, 'diagnostic-admission-cancelled'), 'original signal aborted');
          await new Promise(resolve => setTimeout(resolve, 5));
        }
      }
      try { return await Reflect.apply(request, this, [root, input, signal, ...rest]); }
      finally { if (gated) fs.writeFileSync(path.join(dir, 'diagnostic-admission-finished'), 'original admission settled'); }
    };
  }\n`;
  if (path.basename(file) === 'semantic-worker.cjs') {
    const answer = 'async function answerRequest(request) {'
    const end = 'logger.info("semantic.test.diagnose.hold.end", { uri: document.uri })'
    if (source.split(answer).length !== 2 || source.split(end).length !== 2) throw Error('diagnostic hold seam changed')
    source = source.replace(answer, answer + '\n if (request.method === "diagnose") testDiagnoseHeld = false;')
    source = source.replace(end, 'logger.info("semantic.test.diagnose.hold.end", { uri: document.uri, cancelled: signal.aborted })')
  }
  return compile.call(this, source, file)
}
