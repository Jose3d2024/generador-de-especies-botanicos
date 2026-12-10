import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tsxCli = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const openBrowser = !process.argv.includes('--no-open');

function probePort(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => {
      const address = server.address();
      server.close((error) => {
        if (error) reject(error);
        else resolve(address.port);
      });
    });
  });
}

async function getPort() {
  if (process.env.PORT) {
    const requestedPort = Number(process.env.PORT);
    if (!Number.isInteger(requestedPort) || requestedPort < 1 || requestedPort > 65535) {
      throw new Error(`PORT no es válido: "${process.env.PORT}"`);
    }
    return probePort(requestedPort);
  }

  try {
    return await probePort(3000);
  } catch {
    return probePort(0);
  }
}

function findChromium() {
  if (process.platform !== 'win32') return null;

  const candidates = [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function launchAppWindow(url) {
  const chromium = findChromium();
  if (chromium) {
    const browser = spawn(
      chromium,
      [`--app=${url}`, '--no-first-run', '--no-default-browser-check'],
      { detached: true, stdio: 'ignore', windowsHide: true }
    );
    browser.unref();
    return;
  }

  const command = process.platform === 'win32' ? 'cmd.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args =
    process.platform === 'win32'
      ? ['/c', 'start', '""', url]
      : [url];
  const browser = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
  browser.unref();
}

async function waitForServer(url, child) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`El servidor terminó durante el inicio (código ${child.exitCode}).`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // El servidor todavía está iniciando.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`El servidor no respondió a tiempo en ${url}.`);
}

async function main() {
  if (!fs.existsSync(tsxCli)) {
    throw new Error('Falta tsx en node_modules; instala las dependencias con npm install.');
  }

  const port = await getPort();
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [tsxCli, path.join(root, 'server.ts')], {
    cwd: root,
    env: { ...process.env, NODE_ENV: 'development', PORT: String(port), DISABLE_HMR: 'false' },
    stdio: 'inherit',
  });

  let stopping = false;
  const stopServer = (signal) => {
    if (stopping) return;
    stopping = true;
    child.kill(signal);
  };
  process.on('SIGINT', () => stopServer('SIGINT'));
  process.on('SIGTERM', () => stopServer('SIGTERM'));

  child.on('error', (error) => {
    console.error(`No se pudo iniciar el servidor de desarrollo: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    process.exitCode = code ?? 1;
  });

  try {
    await waitForServer(`${url}/api/health`, child);
  } catch (error) {
    stopServer('SIGTERM');
    throw error;
  }

  console.log(`\nEstudio de desarrollo listo: ${url}`);
  console.log('Los cambios de src/ se aplicarán automáticamente con Vite HMR.');
  if (openBrowser) launchAppWindow(url);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
