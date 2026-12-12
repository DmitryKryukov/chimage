import { build } from 'vite';

// TS-трансформ уже установленного Vite; тестам не нужны сервер и новые зависимости.
const result = await build({
  configFile: false,
  logLevel: 'silent',
  build: { ssr: 'tests/core.test.ts', write: false, minify: false },
});
const entry = result.output.find((chunk) => chunk.type === 'chunk' && chunk.isEntry);
await import(`data:text/javascript;base64,${Buffer.from(entry.code).toString('base64')}`);
