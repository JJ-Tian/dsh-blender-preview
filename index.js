import { spawn } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { mkdtemp, open, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const inject = ['connection'];

const ROUTE_PATH = '/api/blender-preview/convert';
const SCRIPT_PATH = fileURLToPath(new URL('./scripts/blender_convert.py', import.meta.url));
const MAX_BYTES = 512 * 1024 * 1024;
const TIMEOUT_MS = 180_000;

const failure = (code, message) => Object.assign(new Error(message), { code });

function resolveBlender() {
  const candidates = [
    process.env.BLENDER_PATH,
    process.platform === 'darwin' ? '/Applications/Blender.app/Contents/MacOS/Blender' : null,
    process.platform === 'win32' ? 'C:\\Program Files\\Blender Foundation\\Blender\\blender.exe' : null,
    '/usr/bin/blender',
    '/usr/local/bin/blender',
    'blender',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (!candidate.includes('/') && !candidate.includes('\\')) return candidate;
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch { /* try the next location */ }
  }
  throw failure('blender-missing', 'Blender executable was not found; set BLENDER_PATH');
}

function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function errorResponse(error) {
  const code = error?.code || 'conversion-failed';
  const status = code === 'blender-missing' ? 503 : code === 'format-unsupported' ? 422 : 400;
  return jsonResponse(status, {
    code,
    message: error instanceof Error ? error.message : String(error),
  });
}

async function writeRequestBody(request, destination) {
  if (!request.body) throw failure('invalid-archive', 'Empty request body');
  const handle = await open(destination, 'w');
  let total = 0;
  let reader;
  try {
    reader = request.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw failure('too-large', 'Archive exceeds 512 MiB');
      let offset = 0;
      while (offset < value.byteLength) {
        const { bytesWritten } = await handle.write(value, offset, value.byteLength - offset);
        if (bytesWritten <= 0) throw new Error('Could not write request body');
        offset += bytesWritten;
      }
    }
  } finally {
    reader?.releaseLock();
    await handle.close();
  }
}

function runBlender(archivePath, outputPath, signal) {
  const blender = resolveBlender();
  return new Promise((resolve, reject) => {
    const child = spawn(blender, [
      '--background', '--factory-startup', '--python', SCRIPT_PATH, '--', archivePath, outputPath,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, TIMEOUT_MS);
    const onAbort = () => child.kill('SIGKILL');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.stderr.on('data', chunk => {
      stderr = (stderr + chunk.toString()).slice(-65_536);
    });
    child.stdout.resume();
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };
    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    child.on('error', error => {
      fail(error?.code === 'ENOENT' ? failure('blender-missing', 'Blender executable was not found') : error);
    });
    child.on('close', code => {
      if (settled) return;
      settled = true;
      cleanup();
      if (signal?.aborted) {
        reject(failure('cancelled', 'Conversion was cancelled'));
        return;
      }
      if (timedOut) {
        reject(failure('conversion-failed', 'Blender conversion timed out'));
        return;
      }
      if (code === 0) {
        resolve();
        return;
      }
      const match = stderr.match(/BLENDER_PREVIEW_ERROR:([^:\n]+):([^\n]*)/);
      reject(failure(match?.[1] || 'conversion-failed', match?.[2] || stderr.slice(-2000) || `Blender exited with code ${code}`));
    });
  });
}

async function convert(request) {
  const temporary = await mkdtemp(path.join(tmpdir(), 'dsh-blender-preview-'));
  const archivePath = path.join(temporary, 'input.zip');
  const outputPath = path.join(temporary, 'preview.glb');
  try {
    await writeRequestBody(request, archivePath);
    await runBlender(archivePath, outputPath, request.signal);
    const bytes = await readFile(outputPath);
    if (bytes.byteLength > MAX_BYTES) throw failure('too-large', 'Converted model exceeds 512 MiB');
    return new Response(bytes, {
      status: 200,
      headers: {
        'content-type': 'model/gltf-binary',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    return errorResponse(error);
  } finally {
    await rm(temporary, { recursive: true, force: true }).catch(() => {});
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE_PATH,
    methods: ['POST'],
    requestBody: 'streaming',
    fetch: convert,
  }), 'blender-preview: Blender conversion route');
}
