import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const workerSource = await readFile(path.join(root, 'node_modules/plugblend/dist/worker.js'), 'utf8');
const result = await build({
  entryPoints: [path.join(root, 'src/client-entry.js')],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'BlenderPreviewBundle',
  platform: 'browser',
  target: ['es2020'],
  external: ['react'],
  legalComments: 'none',
  define: {
    __PLUGBLEND_WORKER_SOURCE__: JSON.stringify(workerSource),
  },
});

const bundled = result.outputFiles[0].text;
const client = `window.__ModuleLoader__.load({\n  id: '@local/blender-preview',\n  factory(require) {\n${bundled}\n    return BlenderPreviewBundle.start(require);\n  },\n});\n`;
await writeFile(path.join(root, 'client.js'), client);
