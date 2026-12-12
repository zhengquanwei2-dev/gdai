// Only QuickJS evaluates the supplied programs. No host functions are exposed.
const fs = require('node:fs');
const { newQuickJSWASMModuleFromVariant } = require('quickjs-emscripten-core');
const variant = require('@jitl/quickjs-wasmfile-release-sync').default;

async function main() {
  const sources = JSON.parse(fs.readFileSync(0, 'utf8'));
  const module = await newQuickJSWASMModuleFromVariant(variant);
  const runtime = module.newRuntime();
  runtime.setMemoryLimit(16 * 1024 * 1024);
  runtime.setMaxStackSize(256 * 1024);
  const deadline = Date.now() + 1200;
  runtime.setInterruptHandler(() => Date.now() >= deadline);
  const context = runtime.newContext();
  try {
    for (const { name, code } of sources) {
      const result = context.evalCode(code, name, { type: 'global' });
      if (result.error) {
        const message = context.getProp(result.error, 'message');
        const error = context.getString(message).slice(0, 400);
        message.dispose();
        result.error.dispose();
        throw new Error(name + ': ' + error);
      }
      result.value.dispose();
    }
    process.stdout.write('JavaScript assertions passed');
  } finally {
    context.dispose();
    runtime.dispose();
  }
}
main().catch(error => { process.stderr.write(String(error.message).slice(0, 500)); process.exitCode = 1; });
