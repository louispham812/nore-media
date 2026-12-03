import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { app } from '../server/index.js';
import { signAdminToken } from '../server/adminService.js';
import { SITE_URL, buildCanonicalUrl } from '../src/utils/seo.js';

const rootDir = path.resolve(import.meta.dirname, '..');

test('GET /api/health returns 200 healthy JSON with security and no-store headers', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(() => server.close());

  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, 'healthy');
  assert.equal(body.service, 'nore-media');
  assert.ok(Date.parse(body.timestamp));
});

test('Admin sheets routes use getSheetsConfig independently of SMTP configuration', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const savedEnv = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    ADMIN_TOKEN_SECRET: process.env.ADMIN_TOKEN_SECRET,
    GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY,
    GOOGLE_SHEETS_SPREADSHEET_ID: process.env.GOOGLE_SHEETS_SPREADSHEET_ID,
  };

  t.after(() => {
    Object.assign(process.env, savedEnv);
    server.close();
  });

  process.env.SMTP_HOST = '';
  process.env.SMTP_PORT = '';
  process.env.SMTP_USER = '';
  process.env.SMTP_PASS = '';
  if (!process.env.ADMIN_TOKEN_SECRET) {
    process.env.ADMIN_TOKEN_SECRET = 'test-secret-for-production-suite';
  }

  const token = signAdminToken(
    { email: process.env.ADMIN_EMAIL || 'admin@noreagency.com', role: 'admin' },
    process.env.ADMIN_TOKEN_SECRET,
  );

  const res = await fetch(`${baseUrl}/api/admin/sheets-data`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json();
  assert.doesNotMatch(String(body.error || ''), /SMTP/i);
});

test('SEO helper exports valid SITE_URL and canonical builder works in Node', () => {
  assert.match(SITE_URL, /^https?:\/\/[^/]+$/);
  assert.equal(buildCanonicalUrl('/'), `${SITE_URL}/`);
  assert.equal(buildCanonicalUrl('/index'), `${SITE_URL}/`);
  assert.equal(buildCanonicalUrl('/services'), `${SITE_URL}/services`);
});

test('Production public SEO files, OG image, vercel.json exist and legacy public/gallery is removed', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'public', 'gallery')), false);

  const robots = fs.readFileSync(path.join(rootDir, 'public', 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap:\s*https:\/\/noreagency\.com\/sitemap\.xml/);
  assert.match(robots, /Disallow:\s*\/admin/);

  const sitemap = fs.readFileSync(path.join(rootDir, 'public', 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/noreagency\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/noreagency\.com\/contact<\/loc>/);

  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'public', 'site.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'NORE MEDIA');
  assert.equal(manifest.start_url, '/');

  const ogStat = fs.statSync(path.join(rootDir, 'public', 'og-image.png'));
  assert.ok(ogStat.size > 10_000 && ogStat.size < 450_000);

  const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
  assert.equal(vercelConfig.version, 2);
  assert.ok(Array.isArray(vercelConfig.rewrites) && vercelConfig.rewrites.length >= 2);
  assert.ok(Array.isArray(vercelConfig.headers) && vercelConfig.headers.length >= 5);
});
