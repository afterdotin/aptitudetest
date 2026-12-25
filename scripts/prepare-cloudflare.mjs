import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.cf-dist');

function normalizeUrl(value, name) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(`${name} must be a valid absolute URL`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`${name} must use http or https`);
  }
  url.search = '';
  url.hash = '';
  return url;
}

function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function replaceMeta(html, name, value) {
  const pattern = new RegExp(`<meta name="${name}" content="[^"]*" />`);
  if (!pattern.test(html)) throw new Error(`meta "${name}" was not found in index.html`);
  return html.replace(pattern, `<meta name="${name}" content="${escapeAttr(value)}" />`);
}

// Empty site metadata lets the app derive its URL from the browser location.
const siteUrl = process.env.FMS_SITE_URL?.trim()
  ? normalizeUrl(process.env.FMS_SITE_URL, 'FMS_SITE_URL')
  : null;
if (siteUrl && !siteUrl.pathname.endsWith('/')) siteUrl.pathname += '/';
const apiBase = process.env.FMS_STUDENTS_API?.trim()
  ? normalizeUrl(process.env.FMS_STUDENTS_API, 'FMS_STUDENTS_API').href.replace(/\/+$/, '')
  : '/api/students';
const noindex = process.env.FMS_NOINDEX === '1';

const publicFiles = [
  'index.html', 'assets', 'images', 'site.webmanifest',
  'apple-touch-icon.png', 'favicon.ico', 'favicon.svg',
];

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
for (const file of publicFiles) {
  await cp(path.join(root, file), path.join(outDir, file), { recursive: true });
}

const indexPath = path.join(outDir, 'index.html');
let html = await readFile(indexPath, 'utf8');
html = replaceMeta(html, 'fms-site-url', siteUrl?.href ?? '');
html = replaceMeta(html, 'fms-students-api', apiBase);
await writeFile(indexPath, html);

const headerLines = [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  X-Frame-Options: DENY',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
];
if (noindex) headerLines.push('  X-Robots-Tag: noindex, nofollow');
await writeFile(path.join(outDir, '_headers'), `${headerLines.join('\n')}\n`);

console.log(
  `Prepared Cloudflare static assets: ${path.relative(root, outDir)}/ -> ${siteUrl?.origin ?? 'current origin'} (API ${apiBase}, noindex=${noindex})`,
);
