import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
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

const siteUrl = normalizeUrl(process.env.FMS_SITE_URL ?? '', 'FMS_SITE_URL');
if (!siteUrl.pathname.endsWith('/')) siteUrl.pathname = `${siteUrl.pathname}/`;
const apiUrl = normalizeUrl(process.env.FMS_STUDENTS_API ?? '', 'FMS_STUDENTS_API');
const noindex = process.env.FMS_NOINDEX === '1';

const skipTopLevel = new Set([
  '.DS_Store',
  '.cf-dist',
  '.dev.vars',
  '.env',
  '.env.local',
  '.git',
  '.gitignore',
  '.wrangler',
  'node_modules',
  'package.json',
  'README.md',
  'scripts',
  'wrangler.jsonc',
]);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const entries = await readdir(root, { withFileTypes: true });
for (const entry of entries) {
  if (skipTopLevel.has(entry.name)) continue;
  await cp(path.join(root, entry.name), path.join(outDir, entry.name), { recursive: true });
}

const indexPath = path.join(outDir, 'index.html');
let html = await readFile(indexPath, 'utf8');
html = replaceMeta(html, 'fms-site-url', siteUrl.href);
html = replaceMeta(html, 'fms-students-api', apiUrl.href.replace(/\/+$/, ''));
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
  `Prepared Cloudflare static assets: ${path.relative(root, outDir)}/ -> ${siteUrl.href} (API ${apiUrl.href}, noindex=${noindex})`,
);
