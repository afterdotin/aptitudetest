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

function replaceProperty(html, property, value) {
  const pattern = new RegExp(`<meta property="${property}" content="[^"]*" />`);
  if (!pattern.test(html)) throw new Error(`meta property "${property}" was not found in index.html`);
  return html.replace(pattern, `<meta property="${property}" content="${escapeAttr(value)}" />`);
}

function replaceCanonical(html, href) {
  const pattern = /<link rel="canonical" href="[^"]*" \/>/;
  if (!pattern.test(html)) throw new Error('canonical link was not found in index.html');
  return html.replace(pattern, `<link rel="canonical" href="${escapeAttr(href)}" />`);
}

function replaceHreflang(html, lang, href) {
  const pattern = new RegExp(`<link rel="alternate" hreflang="${lang}" href="[^"]*" />`);
  if (!pattern.test(html)) throw new Error(`hreflang "${lang}" was not found in index.html`);
  return html.replace(pattern, `<link rel="alternate" hreflang="${lang}" href="${escapeAttr(href)}" />`);
}

const DEFAULT_SITE_URL = 'https://fitmystream.com/';
const siteUrl = process.env.FMS_SITE_URL?.trim()
  ? normalizeUrl(process.env.FMS_SITE_URL, 'FMS_SITE_URL')
  : normalizeUrl(DEFAULT_SITE_URL, 'DEFAULT_SITE_URL');
if (!siteUrl.pathname.endsWith('/')) siteUrl.pathname += '/';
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
const ogImageUrl = new URL('images/streamsphere/fitmystream-og.jpg', siteUrl).href;
html = replaceMeta(html, 'fms-site-url', siteUrl.href);
html = replaceMeta(html, 'fms-students-api', apiBase);
html = replaceCanonical(html, siteUrl.href);
html = replaceHreflang(html, 'en-IN', new URL('?lang=en', siteUrl).href);
html = replaceHreflang(html, 'ml-IN', new URL('?lang=ml', siteUrl).href);
html = replaceHreflang(html, 'x-default', siteUrl.href);
html = replaceProperty(html, 'og:url', siteUrl.href);
html = replaceProperty(html, 'og:image', ogImageUrl);
html = replaceProperty(html, 'og:image:secure_url', ogImageUrl);
html = replaceMeta(html, 'twitter:image', ogImageUrl);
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
  `Prepared Cloudflare static assets: ${path.relative(root, outDir)}/ -> ${siteUrl.origin} (API ${apiBase}, noindex=${noindex})`,
);
