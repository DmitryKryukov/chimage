import { readFileSync } from 'node:fs';
import { initialCoverState } from '../src/state/initialCover';
import { coverToJson } from '../src/utils/coverJson';
import { help, parseCommand } from './args';
import { InputError, message } from './errors';
import { readDocument, type Document } from './input';
import { planOutputs } from './output';

async function main(args: string[]) {
  if (!args.length || args.includes('--help') || args.includes('-h')) return console.log(help);
  if (args[0] === '--version' || args[0] === '-v') {
    const manifest = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
    return console.log(JSON.parse(manifest).version);
  }
  const options = parseCommand(args);
  if (options.command === 'init') return console.log(coverToJson({ ...initialCoverState, type: options.type }));

  const documents: Document[] = [];
  let code = 0;
  for (const input of options.inputs) {
    try {
      const doc = await readDocument(input, options.strict, options.command === 'render' && options.typograf);
      for (const warning of doc.warnings) console.error(`${input} → предупреждение: ${message(warning)}`);
      documents.push(doc);
    } catch (error) {
      code = Math.max(code, error instanceof InputError ? 1 : 2);
      console.error(`${input} → ${message(error)}`);
    }
  }
  if (code) {
    process.exitCode = code;
    return;
  }
  if (options.command === 'validate') return;
  const plans = await planOutputs(documents, options);
  const { render } = await import('./browser');
  await render(plans, options);
}

main(process.argv.slice(2)).catch(error => {
  console.error(`chimage → ${message(error)}`);
  process.exitCode = 2;
});
