import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app, getAuthConfig } from '../server/index.js';
import {
  signAdminToken,
  signClientToken,
  verifyAdminToken,
  verifyClientToken,
  matchesProjectCode,
  verifyClientLogin,
  parseProjectProgressSheet,
  invalidateSheetsCache,
  serializeMilestones,
  parseMilestones,
  safeCompare,
} from '../server/adminService.js';
import { isJwtValid, setAuthSession, getStoredAuthState, ADMIN_TOKEN_KEY, CLIENT_TOKEN_KEY, CLIENT_PROJECT_KEY } from '../src/hooks/useAdminAuth.js';
import { PORTAL_THEME_KEY, getStoredPortalTheme, setStoredPortalTheme } from '../src/hooks/usePortalTheme.js';
import {
  sanitizeRedirectPath,
  sanitizeExternalUrl,
  parseApiResponse,
  validateLoginFields,
} from '../src/utils/authUtils.js';

test('adminService token signing and verification', () => {
  const secret = 'super-secret-key-12345';
  const payload = { email: 'admin@noreagency.com' };

  const token = signAdminToken(payload, secret);
  assert.ok(token, 'Token should be generated');

  const verified = verifyAdminToken(token, secret);
  assert.ok(verified, 'Token should be verified successfully');
  assert.equal(verified.email, 'admin@noreagency.com');

  // Tampered token
  const tampered = token.slice(0, -3) + 'xyz';
  assert.equal(verifyAdminToken(tampered, secret), null, 'Tampered token must fail');

  // Wrong secret
  assert.equal(verifyAdminToken(token, 'wrong-secret'), null, 'Wrong secret must fail');
});

test('adminService safeCompare utility', () => {
  assert.equal(safeCompare('Password123', 'Password123'), true);
  assert.equal(safeCompare('Password123', 'Password124'), false);
  assert.equal(safeCompare('Short', 'MuchLongerPassword'), false);
});

test('useAdminAuth isJwtValid utility', () => {
  const secret = 'super-secret-key-12345';
  const token = signAdminToken({ email: 'admin@noreagency.com' }, secret);
  assert.equal(isJwtValid(token), true, 'Valid token should pass');
  assert.equal(isJwtValid(''), false, 'Empty token should fail');
  assert.equal(isJwtValid('invalid.jwt'), false, 'Invalid format should fail');

  // Expired token check
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) - 100;
  const expiredBody = Buffer.from(JSON.stringify({ email: 'admin@noreagency.com', exp })).toString('base64url');
  assert.equal(isJwtValid(`${header}.${expiredBody}.sig`), false, 'Expired token should fail');
});

test('admin API endpoints authentication and authorization', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
  });

  // 1. Missing credentials
  const resEmpty = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(resEmpty.status, 400, 'Should reject empty login body');

  // 2. Incorrect credentials
  const resWrong = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@noreagency.com', password: 'incorrectPassword!' }),
  });
  assert.equal(resWrong.status, 401, 'Should reject wrong password');

  // 3. Successful login
  const validEmail = process.env.ADMIN_EMAIL || 'admin@noreagency.com';
  const validPassword = process.env.ADMIN_PASSWORD || 'NoreAdmin@2026!';
  const resLogin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: validEmail, password: validPassword }),
  });
  assert.equal(resLogin.status, 200, 'Should authenticate successfully');
  const loginBody = await resLogin.json();
  assert.ok(loginBody.token, 'Should return jwt token');

  // 4. Access /api/admin/me without token
  const resNoAuth = await fetch(`${baseUrl}/api/admin/me`);
  assert.equal(resNoAuth.status, 401, 'Should reject /api/admin/me without token');

  // 5. Access /api/admin/me with valid token
  const resMe = await fetch(`${baseUrl}/api/admin/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(resMe.status, 200, 'Should accept /api/admin/me with valid token');
  const meBody = await resMe.json();
  assert.equal(meBody.ok, true);
  assert.equal(meBody.admin.email, validEmail.toLowerCase());

  // 6. Access /api/admin/sheets-data with valid token
  const resSheets = await fetch(`${baseUrl}/api/admin/sheets-data`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(resSheets.status, 200, 'Should return sheets data');
  const sheetsBody = await resSheets.json();
  assert.ok(Array.isArray(sheetsBody.dashboard?.kpis), 'KPIs should be an array');
  assert.ok(Array.isArray(sheetsBody.projects), 'Projects should be an array');
  assert.ok(Array.isArray(sheetsBody.formSubmissions), 'Form submissions should be an array');

  // 7. Test POST /api/admin/projects without name (400)
  const resBadAdd = await fetch(`${baseUrl}/api/admin/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginBody.token}`,
    },
    body: JSON.stringify({}),
  });
  assert.equal(resBadAdd.status, 400, 'Should reject project without name');

  // 8. Test POST /api/admin/projects (Create)
  const testProjectPayload = {
    name: 'Khách Hàng Test CI/CD',
    brand: 'Test Brand',
    service: 'TVC Quảng cáo',
    assignee: 'CI Bot',
    stage: 'Đang đàm phán',
    value: '1.200.000 ₫',
    paymentStatus: 'Chưa thanh toán',
  };
  const resAdd = await fetch(`${baseUrl}/api/admin/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginBody.token}`,
    },
    body: JSON.stringify(testProjectPayload),
  });
  assert.equal(resAdd.status, 201, 'Should create project successfully');
  const addBody = await resAdd.json();
  assert.ok(addBody.project?.id, 'Should return created project id');
  const createdId = addBody.project.id;

  // 9. Test PUT /api/admin/projects/:id (Update)
  const resUpdate = await fetch(`${baseUrl}/api/admin/projects/${encodeURIComponent(createdId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginBody.token}`,
    },
    body: JSON.stringify({
      ...testProjectPayload,
      stage: 'Đang sản xuất',
      paymentStatus: 'Đã thanh toán',
    }),
  });
  assert.equal(resUpdate.status, 200, 'Should update project successfully');
  const updateBody = await resUpdate.json();
  assert.equal(updateBody.project.stage, 'Đang sản xuất');

  // 10. Test DELETE /api/admin/projects/:id (Delete)
  const resDelete = await fetch(`${baseUrl}/api/admin/projects/${encodeURIComponent(createdId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${loginBody.token}`,
    },
  });
  assert.equal(resDelete.status, 200, 'Should delete project successfully');
});

test('matchesProjectCode and verifyClientLogin utilities', () => {
  // Test project code matching variants
  assert.equal(matchesProjectCode('NR-001', 'NR-001'), true);
  assert.equal(matchesProjectCode('nr-001', 'NR-001'), true);
  assert.equal(matchesProjectCode('nr001', 'NR-001'), true);
  assert.equal(matchesProjectCode('#1', 'NR-001'), true);
  assert.equal(matchesProjectCode('1', 'NR-001'), true);
  assert.equal(matchesProjectCode('nr-1', 'NR-001'), true);
  assert.equal(matchesProjectCode('NR-1', 'NR-001'), true);
  assert.equal(matchesProjectCode('NR-002', 'NR-001'), false);
  assert.equal(matchesProjectCode('#2', 'NR-001'), false);

  const mockList = [
    { projectCode: 'NR-001', pin: '123456', projectName: 'TVC ACTS' },
    { projectCode: 'NR-002', pin: '654321', projectName: 'Photoshoot Nore' },
  ];

  // Correct login
  const match1 = verifyClientLogin('NR-001', '123456', mockList);
  assert.ok(match1);
  assert.equal(match1.projectName, 'TVC ACTS');

  // Correct login with shorthand
  const matchShorthand = verifyClientLogin('#1', '123456', mockList);
  assert.ok(matchShorthand);
  assert.equal(matchShorthand.projectName, 'TVC ACTS');

  // Wrong PIN
  assert.equal(verifyClientLogin('NR-001', 'wrongpin', mockList), null);

  // Non-existent project
  assert.equal(verifyClientLogin('NR-999', '123456', mockList), null);
});

test('Client and Admin tokens role validation', () => {
  const secret = 'super-secret-key-12345';
  const adminToken = signAdminToken({ email: 'admin@noreagency.com' }, secret);
  const clientToken = signClientToken({ projectCode: 'NR-001' }, secret);

  // Admin token
  assert.ok(verifyAdminToken(adminToken, secret));
  assert.ok(verifyClientToken(adminToken, secret), 'Admin token should also be accepted by verifyClientToken');

  // Client token
  assert.equal(verifyAdminToken(clientToken, secret), null, 'Client token must not be accepted by verifyAdminToken');
  const verifiedClient = verifyClientToken(clientToken, secret);
  assert.ok(verifiedClient);
  assert.equal(verifiedClient.role, 'client');
  assert.equal(verifiedClient.projectCode, 'NR-001');
});

test('Unified Auth Login API & Client Progress API endpoints', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
  });

  // 1. Unified login as Admin
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@noreagency.com';
  const adminPass = process.env.ADMIN_PASSWORD || 'NoreAdmin@2026!';
  const resAdminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: adminEmail, password: adminPass }),
  });
  assert.equal(resAdminLogin.status, 200);
  const adminData = await resAdminLogin.json();
  assert.equal(adminData.role, 'admin');
  assert.ok(adminData.token);

  // 2. Unified login as Client using NR-001
  const resClientLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'NR-001', password: '123456' }),
  });
  assert.equal(resClientLogin.status, 200);
  const clientData = await resClientLogin.json();
  assert.equal(clientData.role, 'client');
  assert.equal(clientData.projectCode, 'NR-001');
  assert.ok(clientData.progress);
  assert.equal(clientData.progress.pin, undefined, 'Client progress response must not expose PIN');

  // 3. Unified login with invalid credentials
  const resInvalid = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'NR-001', password: 'wrong' }),
  });
  assert.equal(resInvalid.status, 401);

  // 4. Access client progress with client token
  const resProgress = await fetch(`${baseUrl}/api/client/progress`, {
    headers: { Authorization: `Bearer ${clientData.token}` },
  });
  assert.equal(resProgress.status, 200);
  const progressData = await resProgress.json();
  assert.equal(progressData.ok, true);
  assert.equal(progressData.progress.projectCode, 'NR-001');
  assert.ok(Array.isArray(progressData.progress.milestones));

  // 5. Client forbidden from accessing another client's project
  const resForbidden = await fetch(`${baseUrl}/api/client/progress?code=NR-002`, {
    headers: { Authorization: `Bearer ${clientData.token}` },
  });
  assert.equal(resForbidden.status, 403);
});

test('serializeMilestones and parseMilestones bi-directional conversion', () => {
  const original = [
    { title: 'Họp Kick-off & Moodboard', status: 'completed' },
    { title: 'Kịch bản phân cảnh', status: 'in_progress' },
    { title: 'Ghi hình On-set', status: 'pending' },
  ];

  // 1. Serialize to Sheet format
  const serialized = serializeMilestones(original);
  assert.ok(serialized.includes('[x] Họp Kick-off & Moodboard'));
  assert.ok(serialized.includes('[-] Kịch bản phân cảnh'));
  assert.ok(serialized.includes('[ ] Ghi hình On-set'));

  // 2. Parse back from Sheet format
  const parsed = parseMilestones(serialized);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].title, 'Họp Kick-off & Moodboard');
  assert.equal(parsed[0].status, 'completed');
  assert.equal(parsed[1].title, 'Kịch bản phân cảnh');
  assert.equal(parsed[1].status, 'in_progress');
  assert.equal(parsed[2].title, 'Ghi hình On-set');
  assert.equal(parsed[2].status, 'pending');

  // 3. Backward compatibility: Parse from legacy JSON
  const jsonStr = JSON.stringify(original);
  const parsedFromJson = parseMilestones(jsonStr);
  assert.equal(parsedFromJson.length, 3);
  assert.equal(parsedFromJson[0].status, 'completed');

  // 4. Emoji / Symbol tolerance: ✓, ⏳, ○
  const emojiStr = '✓ Kịch bản\n⏳ Quay phim\n○ Dựng phim';
  const parsedFromEmoji = parseMilestones(emojiStr);
  assert.equal(parsedFromEmoji[0].status, 'completed');
  assert.equal(parsedFromEmoji[1].status, 'in_progress');
  assert.equal(parsedFromEmoji[2].status, 'pending');
});

test('getAuthConfig rejects missing env vars and placeholder production secret', () => {
  const missingRes = getAuthConfig({ ADMIN_EMAIL: '', ADMIN_PASSWORD: '', ADMIN_TOKEN_SECRET: '' });
  assert.ok(Array.isArray(missingRes.missing));
  assert.equal(missingRes.missing.length, 3);

  const prodPlaceholder = getAuthConfig({
    NODE_ENV: 'production',
    ADMIN_EMAIL: 'admin@noreagency.com',
    ADMIN_PASSWORD: 'StrongPassword!1',
    ADMIN_TOKEN_SECRET: 'change-this-to-a-secure-random-secret',
  });
  assert.ok(prodPlaceholder.invalid);

  const valid = getAuthConfig({
    NODE_ENV: 'production',
    ADMIN_EMAIL: 'Admin@NoreAgency.com ',
    ADMIN_PASSWORD: 'StrongPassword!1',
    ADMIN_TOKEN_SECRET: 'real-64-char-secret-value-for-signing',
  });
  assert.equal(valid.adminEmail, 'admin@noreagency.com');
  assert.equal(valid.tokenSecret, 'real-64-char-secret-value-for-signing');
});

test('parseProjectProgressSheet and verifyClientLogin never invent default 123456 PIN for empty PIN rows', () => {
  const rows = [
    ['Mã Dự Án', 'Mã PIN', 'Tên Dự Án'],
    ['NR-099', '', 'Dự án chưa cấp PIN'],
    ['NR-100', '987654', 'Dự án có PIN riêng'],
  ];
  const parsed = parseProjectProgressSheet(rows);
  assert.equal(parsed[0].pin, '');
  assert.equal(verifyClientLogin('NR-099', '123456', parsed), null);
  assert.equal(verifyClientLogin('NR-099', '', parsed), null);
  assert.equal(verifyClientLogin('NR-100', '987654', parsed)?.projectCode, 'NR-100');
});

test('Auth security edge cases: missing secret 503, wrong admin pass skips Sheets, Sheets down returns 503', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const savedEnv = {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_TOKEN_SECRET: process.env.ADMIN_TOKEN_SECRET,
    GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY,
    GOOGLE_SHEETS_SPREADSHEET_ID: process.env.GOOGLE_SHEETS_SPREADSHEET_ID,
  };

  t.after(() => {
    Object.assign(process.env, savedEnv);
    invalidateSheetsCache();
    server.close();
  });

  // 1. Missing ADMIN_TOKEN_SECRET -> 503 on login and protected routes
  process.env.ADMIN_TOKEN_SECRET = '';
  const resNoSecretLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: savedEnv.ADMIN_EMAIL, password: savedEnv.ADMIN_PASSWORD }),
  });
  assert.equal(resNoSecretLogin.status, 503);

  const resNoSecretMe = await fetch(`${baseUrl}/api/admin/me`, {
    headers: { Authorization: 'Bearer some.fake.token' },
  });
  assert.equal(resNoSecretMe.status, 503);

  // Restore secret, clear Google Sheets credentials & cache
  process.env.ADMIN_TOKEN_SECRET = savedEnv.ADMIN_TOKEN_SECRET;
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = '';
  process.env.GOOGLE_PRIVATE_KEY = '';
  process.env.GOOGLE_SHEETS_SPREADSHEET_ID = '';
  invalidateSheetsCache();

  // 2. Wrong password for Admin email returns 401 without calling Sheets
  const resWrongAdmin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: savedEnv.ADMIN_EMAIL, password: 'WrongAdminPassword!' }),
  });
  assert.equal(resWrongAdmin.status, 401);

  // 3. Client login when Google Sheets unavailable returns 503 instead of 401
  const resSheetsDown = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'NR-001', password: '123456' }),
  });
  assert.equal(resSheetsDown.status, 503);
});

test('authUtils sanitizes redirects, external URLs, validates login fields, and safely parses non-JSON responses', async () => {
  // Redirect sanitization
  assert.equal(sanitizeRedirectPath('/admin', '/tien-do'), '/admin');
  assert.equal(sanitizeRedirectPath('/tien-do?code=NR-001', '/admin'), '/tien-do?code=NR-001');
  assert.equal(sanitizeRedirectPath('//evil.com', '/admin'), '/admin');
  assert.equal(sanitizeRedirectPath('https://evil.com/phish', '/admin'), '/admin');
  assert.equal(sanitizeRedirectPath('/\\evil.com', '/admin'), '/admin');
  assert.equal(sanitizeRedirectPath('/login', '/admin'), '/admin');

  // External URL sanitization
  assert.equal(sanitizeExternalUrl('https://vimeo.com/123'), 'https://vimeo.com/123');
  assert.equal(sanitizeExternalUrl('http://localhost:3000/demo'), 'http://localhost:3000/demo');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeExternalUrl('/relative/path'), '');

  // Field validation
  const bad = validateLoginFields('   ', '');
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.identifier);
  assert.ok(bad.errors.password);
  assert.ok(bad.summary);

  const ok = validateLoginFields('NR-001', '123456');
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, { identifier: '', password: '' });

  // Safe JSON response parsing (including 502 HTML / 429 text)
  const htmlRes = new Response('<html><body>502 Bad Gateway</body></html>', {
    status: 502,
    headers: { 'Content-Type': 'text/html' },
  });
  await assert.rejects(() => parseApiResponse(htmlRes), /502/);

  const okJsonRes = new Response(JSON.stringify({ ok: true, role: 'client' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const parsedOk = await parseApiResponse(okJsonRes);
  assert.equal(parsedOk.role, 'client');
});

test('setAuthSession clears opposite role tokens to avoid session conflicts', () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevWindow = globalThis.window;

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.window = { dispatchEvent: () => true };

  try {
    const secret = 'test-secret';
    const adminJwt = signAdminToken({ email: 'admin@noreagency.com', role: 'admin' }, secret);
    const clientJwt = signClientToken({ projectCode: 'NR-001', role: 'client' }, secret);

    setAuthSession({ role: 'admin', token: adminJwt });
    assert.equal(localStorage.getItem(ADMIN_TOKEN_KEY), adminJwt);
    assert.equal(localStorage.getItem(CLIENT_TOKEN_KEY), null);

    setAuthSession({ role: 'client', token: clientJwt, projectCode: 'NR-001' });
    assert.equal(localStorage.getItem(ADMIN_TOKEN_KEY), null);
    assert.equal(localStorage.getItem(CLIENT_TOKEN_KEY), clientJwt);
    assert.equal(localStorage.getItem(CLIENT_PROJECT_KEY), 'NR-001');
    assert.equal(getStoredAuthState().role, 'client');
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.window = prevWindow;
  }
});

test('portal theme persists nore_portal_theme with dark default fallback', () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  let dispatched = 0;

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.window = {
    dispatchEvent: () => {
      dispatched += 1;
      return true;
    },
  };
  globalThis.document = { documentElement: { dataset: {} } };

  try {
    assert.equal(PORTAL_THEME_KEY, 'nore_portal_theme');
    assert.equal(getStoredPortalTheme(), 'dark');

    store.set('nore_portal_theme', 'invalid');
    assert.equal(getStoredPortalTheme(), 'dark');

    assert.equal(setStoredPortalTheme('light'), 'light');
    assert.equal(localStorage.getItem('nore_portal_theme'), 'light');
    assert.equal(getStoredPortalTheme(), 'light');
    assert.equal(document.documentElement.dataset.portalTheme, 'light');
    assert.equal(dispatched, 1);

    assert.equal(setStoredPortalTheme('dark'), 'dark');
    assert.equal(localStorage.getItem('nore_portal_theme'), 'dark');
    assert.equal(document.documentElement.dataset.portalTheme, 'dark');
    assert.equal(dispatched, 2);
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
  }
});
