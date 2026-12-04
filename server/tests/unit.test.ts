import assert from 'node:assert/strict';
import test from 'node:test';
import { runRuleBasedSeoAudit, validatePublicHttpUrl } from '../seoEngine.ts';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from '../utils/crypto.ts';
import { calculateCampaignFinancials } from '../utils/financials.ts';

test('financials: calculates ROI, ROAS, and variance for positive and negative cases', () => {
  const summary = calculateCampaignFinancials(
    {
      plannedBudget: 100000,
      attributedRevenue: 250000,
      adAttributedRevenue: 200000,
      attributionStatus: 'Verified',
      expenses: [
        { id: 'e1', date: '01 Dec 2026', category: 'Meta Ads', recordedBy: 'Aarav', amount: 80000, isAdSpend: true },
        { id: 'e2', date: '02 Dec 2026', category: 'Creative', recordedBy: 'Aarav', amount: 45000, isAdSpend: false },
      ],
    },
    'total_marketing_cost'
  );

  assert.equal(summary.actualSpend, 125000);
  assert.equal(summary.adSpend, 80000);
  assert.equal(summary.variance, 25000);
  assert.equal(summary.roiPct, 100);
  assert.equal(summary.roasMultiple, 2.5);

  const adBasis = calculateCampaignFinancials(
    {
      plannedBudget: 100000,
      attributedRevenue: 250000,
      adAttributedRevenue: 200000,
      attributionStatus: 'Verified',
      expenses: [
        { id: 'e1', date: '01 Dec 2026', category: 'Meta Ads', recordedBy: 'Aarav', amount: 80000, isAdSpend: true },
        { id: 'e2', date: '02 Dec 2026', category: 'Creative', recordedBy: 'Aarav', amount: 45000, isAdSpend: false },
      ],
    },
    'ad_spend_only'
  );
  assert.equal(adBasis.roiPct, 150);
});

test('financials: zero cost or missing revenue returns null (never Infinity)', () => {
  const zeroCost = calculateCampaignFinancials({
    plannedBudget: 50000,
    attributedRevenue: 100000,
    adAttributedRevenue: 100000,
    attributionStatus: 'Verified',
    expenses: [],
  });
  assert.equal(zeroCost.roiPct, null);
  assert.equal(zeroCost.roasMultiple, null);

  const missingRevenue = calculateCampaignFinancials({
    plannedBudget: 50000,
    attributedRevenue: null,
    adAttributedRevenue: null,
    attributionStatus: 'Pending',
    expenses: [{ id: 'e1', date: '01 Dec 2026', category: 'Ads', recordedBy: 'A', amount: 10000, isAdSpend: true }],
  });
  assert.equal(missingRevenue.roiPct, null);
  assert.equal(missingRevenue.roasMultiple, null);
});

test('seoEngine: blocks private/SSRF URLs and accepts valid public URLs', () => {
  assert.equal(validatePublicHttpUrl('http://127.0.0.1:3000').valid, false);
  assert.equal(validatePublicHttpUrl('http://localhost/admin').valid, false);
  assert.equal(validatePublicHttpUrl('http://192.168.1.10').valid, false);
  assert.equal(validatePublicHttpUrl('http://10.0.0.1').valid, false);
  assert.equal(validatePublicHttpUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validatePublicHttpUrl('ftp://example.com').valid, false);

  const ok = validatePublicHttpUrl('https://www.sahyadribuilders.in');
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.domain, 'sahyadribuilders.in');
  }
});

test('seoEngine: marks blocked/partial crawl explicitly as Partial', async () => {
  const partial = await runRuleBasedSeoAudit(
    'godavariheights.in',
    'https://godavariheights.in',
    undefined,
    '#AUD-999'
  );
  assert.equal(partial.status, 'Partial');
  assert.ok(partial.limitationNote && partial.limitationNote.includes('HTTP 403'));
});

test('crypto: hashes passwords with scrypt and verifies HMAC tokens safely', () => {
  const hash = hashPassword('StrongPass@2026');
  assert.equal(verifyPassword('StrongPass@2026', hash), true);
  assert.equal(verifyPassword('WrongPass@2026', hash), false);

  const token = signSessionToken('usr-aarav', 60_000);
  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified?.userId, 'usr-aarav');

  const tampered = `${token.slice(0, -1)}x`;
  assert.equal(verifySessionToken(tampered), null);

  const expired = signSessionToken('usr-aarav', -1000);
  assert.equal(verifySessionToken(expired), null);
});

test('api url builder: normalizes VITE_API_BASE_URL without duplicating /api', () => {
  const normalizeBase = (raw: string) => raw.trim().replace(/\/+$/, '').replace(/\/api(?:\/v1)?$/i, '');
  const build = (rawBase: string, path: string) => {
    const base = normalizeBase(rawBase);
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return base ? `${base}${cleanPath}` : cleanPath;
  };

  assert.equal(build('', '/api/auth/signin'), '/api/auth/signin');
  assert.equal(build('https://app.onrender.com/', '/api/auth/signin'), 'https://app.onrender.com/api/auth/signin');
  assert.equal(build('https://app.onrender.com/api', '/api/auth/signin'), 'https://app.onrender.com/api/auth/signin');
  assert.equal(build('https://app.onrender.com/api/v1/', '/api/auth/accept-invite'), 'https://app.onrender.com/api/auth/accept-invite');
});
