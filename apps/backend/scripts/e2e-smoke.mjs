/**
 * scripts/e2e-smoke.mjs
 * End-to-end workflow smoke test against a locally running API.
 *   node scripts/e2e-smoke.mjs
 *
 * Flow: register brand → create campaign → invite influencer →
 * influencer registers + accepts → campaign ACTIVE → submission +
 * evidence upload → UNDER_REVIEW → assessment → finalize →
 * verify (unmodified and altered).
 */
const BASE = 'http://localhost:3001/api/v1';
const stamp = Date.now();
const BRAND = `brand_${stamp}@test.local`;
const INFLUENCER = `influencer_${stamp}@test.local`;

let brandCookie = '';
let inflCookie = '';

function cookies(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

async function call(session, method, path, body, isForm = false) {
  const res = await fetch(BASE + path, {
    method,
    headers: session
      ? { cookie: session, ...(isForm ? {} : { 'content-type': 'application/json' }) }
      : isForm
        ? {}
        : { 'content-type': 'application/json' },
    body: body == null ? undefined : isForm ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  }
  const newCookies = cookies(res);
  if (newCookies) {
    if (path.startsWith('/auth')) {
      if (path.includes('login') || path.includes('register')) {
        if (path === '/auth/register' || path === '/auth/login') {
          const email = body ? (typeof body === 'string' ? '' : body.email ?? '') : '';
          if (email === BRAND) brandCookie = newCookies;
          if (email === INFLUENCER) inflCookie = newCookies;
        }
      }
    }
  }
  return json;
}

function check(name, cond, extra = '') {
  if (!cond) throw new Error(`CHECK FAILED: ${name} ${extra}`);
  console.log(`  ✓ ${name}`);
}

async function main() {
  console.log('1. Register brand');
  await call('', 'POST', '/auth/register', {
    email: BRAND, password: 'Passw0rd1', name: 'Test Brand', role: 'BRAND', companyName: 'TestBrand Ltd',
  });
  brandCookie = 'pending';
  // re-login to capture the cookie cleanly
  const loginRes = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: BRAND, password: 'Passw0rd1' }),
  });
  brandCookie = cookies(loginRes).split(';')[0];
  check('brand registered + logged in', loginRes.ok);

  console.log('2. Create campaign');
  const campaign = await call(brandCookie, 'POST', '/campaigns', {
    name: 'Smoke Campaign',
    description: 'E2E smoke test campaign',
    platform: 'INSTAGRAM',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    budget: 500000,
    currency: 'NGN',
    targets: [
      { metricName: 'REACH', operator: 'GTE', targetValue: 50000 },
      { metricName: 'ENGAGEMENT_RATE', operator: 'GTE', targetValue: 3 },
    ],
  });
  check('campaign created as DRAFT', campaign.status === 'DRAFT', campaign.status);

  console.log('3. Invite influencer');
  const invite = await call(brandCookie, 'POST', `/campaigns/${campaign.id}/invitations`, { email: INFLUENCER });
  const token = new URL(invite.acceptUrl).searchParams.get('token');
  check('invitation created', !!token);

  console.log('4. Influencer registers + accepts');
  await call('', 'POST', '/auth/register', {
    email: INFLUENCER, password: 'Passw0rd1', name: 'Test Influencer', role: 'INFLUENCER', handle: '@testinf',
  });
  const inflLogin = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: INFLUENCER, password: 'Passw0rd1' }),
  });
  inflCookie = cookies(inflLogin).split(';')[0];
  const preview = await call(inflCookie, 'GET', `/invitations/accept?token=${token}`);
  check('token preview works', preview.invitedEmail === INFLUENCER);
  const accepted = await call(inflCookie, 'POST', '/invitations/accept', { token });
  check('invitation accepted', !!accepted.campaignId);

  console.log('5. Campaign → ACTIVE, submission + evidence');
  const active = await call(brandCookie, 'POST', `/campaigns/${campaign.id}/status`, { status: 'ACTIVE' });
  check('campaign ACTIVE', active.status === 'ACTIVE');
  const submission = await call(inflCookie, 'POST', '/submissions', {
    campaignId: campaign.id,
    postUrls: ['https://instagram.com/p/abc123'],
    metrics: [
      { metricName: 'REACH', value: 62000 },
      { metricName: 'ENGAGEMENT_RATE', value: 4.1 },
    ],
    notes: 'Smoke submission v1',
  });
  check('submission v1 created', submission.version === 1);

  const form = new FormData();
  form.append('file', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'screenshot.png');
  const evRes = await fetch(`${BASE}/submissions/${submission.id}/evidence`, {
    method: 'POST', headers: { cookie: inflCookie }, body: form,
  });
  if (!evRes.ok) throw new Error('evidence upload failed: ' + await evRes.text());
  const evidence = await evRes.json();
  check('evidence uploaded', !!evidence.id);

  console.log('6. Campaign → UNDER_REVIEW, assessment');
  const underReview = await call(brandCookie, 'POST', `/campaigns/${campaign.id}/status`, { status: 'UNDER_REVIEW' });
  check('campaign UNDER_REVIEW', underReview.status === 'UNDER_REVIEW');
  const assessment = await call(brandCookie, 'POST', `/campaigns/${campaign.id}/assess`);
  const targetResults = assessment.participants.flatMap((p) => p.targets);
  check(
    'REACH assessed MET',
    targetResults.find((t) => t.metricName === 'REACH')?.result === 'MET',
    JSON.stringify(targetResults),
  );
  check(
    'ENGAGEMENT_RATE assessed MET',
    targetResults.find((t) => t.metricName === 'ENGAGEMENT_RATE')?.result === 'MET',
  );

  console.log('7. Finalize report');
  const report = await call(brandCookie, 'POST', `/reports/finalize/${campaign.id}`);
  check('report finalized with hash', !!report.reportHash);
  check('chain PENDING (no Sepolia config)', report.chainStatus === 'PENDING', report.chainStatus);

  console.log('8. Download report + verify');
  const dl = await fetch(`${BASE}/reports/${report.id}/download`, { headers: { cookie: brandCookie } });
  const reportDoc = await dl.json();
  check('report downloads as JSON', reportDoc.schema === 'personascreator.report/v1');

  const verifyOk = await call('', 'POST', '/verification/check', { report: reportDoc });
  check('unmodified report → VERIFIED', verifyOk.result === 'VERIFIED', JSON.stringify(verifyOk));

  const altered = JSON.parse(JSON.stringify(reportDoc));
  altered.campaign.name = 'TAMPERED NAME';
  const verifyBad = await call('', 'POST', '/verification/check', { report: altered });
  check('altered report → ALTERED', verifyBad.result === 'ALTERED', JSON.stringify(verifyBad));

  const verifyUnknown = await call('', 'POST', '/verification/check', {
    report: { campaign: { id: '00000000-0000-0000-0000-000000000000' }, schema: 'personascreator.report/v1' },
  });
  check('unknown campaign → NOT_FOUND', verifyUnknown.result === 'NOT_FOUND', JSON.stringify(verifyUnknown));

  console.log('\n9. Access control spot checks');
  const otherInfl = await call('', 'POST', '/auth/register', {
    email: `other_${stamp}@test.local`, password: 'Passw0rd1', name: 'Other', role: 'INFLUENCER', handle: '@other',
  });
  const otherLogin = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `other_${stamp}@test.local`, password: 'Passw0rd1' }),
  });
  const otherCookie = cookies(otherLogin).split(';')[0];
  let denied = false;
  try {
    await call(otherCookie, 'GET', `/campaigns/${campaign.id}`);
  } catch (e) {
    denied = e.message.includes('403');
  }
  check('non-participant influencer gets 403', denied);

  console.log('\nALL E2E CHECKS PASSED ✅');
}

main().catch((err) => {
  console.error('\nE2E FAILED:', err.message);
  process.exit(1);
});
