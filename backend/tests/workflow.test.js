const assert = require('assert');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const TEST_PORT = 3199;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const STORE_PATH = path.join(PROJECT_ROOT, 'backend', 'data', 'etax-store.json');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error('Test server failed to start within timeout');
}

async function apiReq(endpoint, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE_URL}${endpoint}`, { method, headers, body: payload });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf') || contentType.includes('text/csv')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, ok: res.ok, contentType, buffer: buf };
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, contentType, data };
}

async function login(email, password = 'password123') {
  const res = await apiReq('/auth/login', { method: 'POST', body: { email, password } });
  assert.strictEqual(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.data)}`);
  assert.ok(res.data.token, `Missing token for ${email}`);
  return res.data;
}

async function runTests() {
  // Backup existing store file if present, start clean
  let backup = null;
  if (fs.existsSync(STORE_PATH)) {
    backup = fs.readFileSync(STORE_PATH, 'utf8');
    fs.unlinkSync(STORE_PATH);
  }

  const serverProc = spawn('node', ['backend/server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      JWT_SECRET: 'ci-ephemeral-test-secret',
      ETAX_DEMO_MODE: 'true',
      ETAX_DEMO_PASSWORD: 'password123',
      SKIP_AUTO_BUILD: 'true'
    },
    stdio: 'pipe'
  });

  try {
    await waitForServer();
    console.log('1. Testing Health, 14 Ethiopian Regions, Tax Offices & Public Verification...');

    const health = await apiReq('/health');
    assert.strictEqual(health.status, 200);

    const regionsRes = await apiReq('/locations/regions');
    assert.strictEqual(regionsRes.status, 200);
    assert.strictEqual(regionsRes.data.regions.length, 14, 'Expected all 14 Ethiopian regions');

    const verifyRes = await apiReq('/public/verify-certificate/TCC-ETH-2026-000101');
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.valid, true);
    assert.strictEqual(verifyRes.data.certificate.email, undefined, 'Public endpoint must not leak email');
    assert.strictEqual(verifyRes.data.certificate.phone, undefined, 'Public endpoint must not leak phone');
    assert.ok(verifyRes.data.certificate.tin_masked.includes('*'), 'TIN must be masked on public verify');

    console.log('2. Testing Authentication Across All 8 RBAC Actors & Invalid Credentials...');
    const actorEmails = [
      'john.smith@email.com',
      'admin@tax.gov.et',
      'federal@tax.gov.et',
      'regional@tax.gov.et',
      'officer@tax.gov.et',
      'inspector@tax.gov.et',
      'finance@tax.gov.et',
      'approver@tax.gov.et'
    ];
    const sessions = {};
    for (const email of actorEmails) {
      sessions[email] = await login(email);
    }

    const badLogin = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: 'admin@tax.gov.et', password: 'wrongpassword' }
    });
    assert.strictEqual(badLogin.status, 401);

    console.log('3. Testing Taxpayer Registration, Privilege Escalation Block, Profile & Password Reset...');
    const regRes = await apiReq('/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Tesfaye Alemu',
        tin: 'ET0099887766',
        email: 'tesfaye.new@email.com',
        password: 'password123',
        phone: '+251911778899',
        business_name: 'Ethio Tech Solutions',
        region_id: 1,
        role: 'super_admin' // Attempted privilege escalation
      }
    });
    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.data.user.role, 'taxpayer', 'Self-registration must force role to taxpayer');

    const forgotRes = await apiReq('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'tesfaye.new@email.com' }
    });
    assert.strictEqual(forgotRes.status, 200);
    assert.ok(forgotRes.data.reset_token_preview);

    const resetRes = await apiReq('/auth/reset-password', {
      method: 'POST',
      body: { token: forgotRes.data.reset_token_preview, new_password: 'newpassword123' }
    });
    assert.strictEqual(resetRes.status, 200);
    const relogin = await login('tesfaye.new@email.com', 'newpassword123');

    const profUpdate = await apiReq('/users/update-profile', {
      method: 'PUT',
      token: relogin.token,
      body: { phone: '+251911009988', business_name: 'Ethio Tech PLC' }
    });
    assert.strictEqual(profUpdate.status, 200);
    assert.strictEqual(profUpdate.data.user.business_name, 'Ethio Tech PLC');

    console.log('4. Testing Strict Backend RBAC & Jurisdiction Isolation...');
    const taxpayerToken = sessions['john.smith@email.com'].token;
    const officerToken = sessions['officer@tax.gov.et'].token;
    const financeToken = sessions['finance@tax.gov.et'].token;
    const approverToken = sessions['approver@tax.gov.et'].token;
    const regionalToken = sessions['regional@tax.gov.et'].token;
    const superToken = sessions['admin@tax.gov.et'].token;

    const usersForbidden = await apiReq('/v2/users', { token: taxpayerToken });
    assert.strictEqual(usersForbidden.status, 403, 'Taxpayer must not access user directory');

    // Application #4 belongs to user_id 2 (Oromia region 9)
    const crossUserForbidden = await apiReq('/v2/applications/4', { token: taxpayerToken });
    assert.strictEqual(crossUserForbidden.status, 403, 'Taxpayer must not view another taxpayer application');

    const crossRegionForbidden = await apiReq('/v2/applications/4', { token: regionalToken });
    assert.strictEqual(crossRegionForbidden.status, 403, 'Addis Ababa regional admin must not access Oromia app');

    console.log('5. Testing Complete 9-Stage TCC Workflow End-to-End...');
    const submitFd = new FormData();
    submitFd.append('purpose', 'Foreign Currency / Investment Permit');
    submitFd.append('taxpayer_category', 'BUSINESS');
    submitFd.append('region_id', '1');
    submitFd.append('tax_office_id', '1');
    submitFd.append('requires_payment', 'true');
    submitFd.append('notes', 'Investment permit clearance verification');
    const createdApp = await apiReq('/v2/applications', {
      method: 'POST',
      token: taxpayerToken,
      body: submitFd
    });
    assert.strictEqual(createdApp.status, 201);
    const appId = createdApp.data.application.id;
    assert.strictEqual(createdApp.data.application.status, 'SUBMITTED');
    assert.strictEqual(createdApp.data.application.payment_status, 'PENDING');

    // Duplicate check
    const dupFd = new FormData();
    dupFd.append('purpose', 'Foreign Currency / Investment Permit');
    const dupRes = await apiReq('/v2/applications', {
      method: 'POST',
      token: taxpayerToken,
      body: dupFd
    });
    assert.strictEqual(dupRes.status, 400, 'Duplicate active purpose submission must be rejected');

    // Assign officers
    const assignRes = await apiReq(`/v2/applications/${appId}/assign`, {
      method: 'POST',
      token: regionalToken,
      body: { assigned_officer_id: 6, assigned_inspector_id: 7, assigned_finance_id: 8, assigned_approver_id: 9 }
    });
    assert.strictEqual(assignRes.status, 200);

    // Initial review -> CORRECTION_REQUIRED
    const corrRes = await apiReq(`/v2/applications/${appId}/initial-review`, {
      method: 'POST',
      token: officerToken,
      body: { decision: 'CORRECTION_REQUIRED', comment: 'Attach signed financial statement' }
    });
    assert.strictEqual(corrRes.status, 200);
    assert.strictEqual(corrRes.data.application.status, 'CORRECTION_REQUIRED');

    // Taxpayer resubmits
    const resubFd = new FormData();
    resubFd.append('response_notes', 'Attached signed financial statement');
    const resubRes = await apiReq(`/v2/applications/${appId}/resubmit`, {
      method: 'POST',
      token: taxpayerToken,
      body: resubFd
    });
    assert.strictEqual(resubRes.status, 200);
    assert.strictEqual(resubRes.data.application.status, 'RESUBMITTED');

    // Initial review -> ACCEPTED_FOR_ASSESSMENT
    const acceptRes = await apiReq(`/v2/applications/${appId}/initial-review`, {
      method: 'POST',
      token: officerToken,
      body: { decision: 'ACCEPTED_FOR_ASSESSMENT', comment: 'Documents complete' }
    });
    assert.strictEqual(acceptRes.status, 200);
    assert.strictEqual(acceptRes.data.application.status, 'ACCEPTED_FOR_ASSESSMENT');

    // Tax assessment -> CLEAR
    const assessRes = await apiReq(`/v2/applications/${appId}/assess`, {
      method: 'POST',
      token: sessions['inspector@tax.gov.et'].token,
      body: { outcome: 'CLEAR', outstanding_amount: 0, findings: 'All filings verified up to date' }
    });
    assert.strictEqual(assessRes.status, 200);
    assert.strictEqual(assessRes.data.application.assessment_outcome, 'CLEAR');

    // Approval must fail before payment verified
    const earlyApprove = await apiReq(`/v2/applications/${appId}/decision`, {
      method: 'POST',
      token: approverToken,
      body: { decision: 'APPROVED', reason: 'Attempt before payment' }
    });
    assert.strictEqual(earlyApprove.status, 400, 'Approval must fail when payment is not verified');

    // Taxpayer uploads payment evidence -> MUST stay SUBMITTED (never auto-verified!)
    const payFd = new FormData();
    payFd.append('payment_channel', 'Commercial Bank of Ethiopia (CBE)');
    payFd.append('transaction_reference', 'CBE-E2E-99881');
    payFd.append('paid_amount', '250');
    const paySubmit = await apiReq(`/v2/applications/${appId}/payment-evidence`, {
      method: 'POST',
      token: taxpayerToken,
      body: payFd
    });
    assert.strictEqual(paySubmit.status, 201);
    assert.strictEqual(paySubmit.data.application.payment_status, 'SUBMITTED', 'Upload must never auto-verify payment');

    // Tax officer blocked from verifying payment
    const officerVerifyBlocked = await apiReq(`/v2/applications/${appId}/verify-payment`, {
      method: 'POST',
      token: officerToken,
      body: { decision: 'VERIFIED', notes: 'Should fail' }
    });
    assert.strictEqual(officerVerifyBlocked.status, 403);

    // Finance officer blocked from final approval
    const financeApproveBlocked = await apiReq(`/v2/applications/${appId}/decision`, {
      method: 'POST',
      token: financeToken,
      body: { decision: 'APPROVED', reason: 'Should fail' }
    });
    assert.strictEqual(financeApproveBlocked.status, 403);

    // Finance officer verifies payment -> transitions application to PENDING_APPROVAL
    const financeVerify = await apiReq(`/v2/applications/${appId}/verify-payment`, {
      method: 'POST',
      token: financeToken,
      body: { decision: 'VERIFIED', notes: 'CBE transaction reconciled' }
    });
    assert.strictEqual(financeVerify.status, 200);
    assert.strictEqual(financeVerify.data.application.payment_status, 'VERIFIED');
    assert.strictEqual(financeVerify.data.application.status, 'PENDING_APPROVAL');

    // Approval officer approves & issues certificate
    const finalApprove = await apiReq(`/v2/applications/${appId}/decision`, {
      method: 'POST',
      token: approverToken,
      body: { decision: 'APPROVED', reason: 'All compliance checks passed' }
    });
    assert.strictEqual(finalApprove.status, 200);
    assert.strictEqual(finalApprove.data.application.status, 'APPROVED');
    assert.ok(finalApprove.data.certificate?.tcc_number);

    const newCert = finalApprove.data.certificate;

    // PDF download in EN and AM
    const pdfEn = await apiReq(`/v2/certificates/${newCert.id}/pdf?lang=en`, { token: taxpayerToken });
    assert.strictEqual(pdfEn.status, 200);
    assert.ok(pdfEn.buffer.slice(0, 5).toString() === '%PDF-', 'English PDF must be valid PDF');

    const pdfAm = await apiReq(`/v2/certificates/${newCert.id}/pdf?lang=am`, { token: taxpayerToken });
    assert.strictEqual(pdfAm.status, 200);
    assert.ok(pdfAm.buffer.slice(0, 5).toString() === '%PDF-', 'Amharic PDF must be valid PDF');

    // Public verification of newly issued cert
    const pubCheck = await apiReq(`/public/verify-certificate/${newCert.tcc_number}`);
    assert.strictEqual(pubCheck.status, 200);
    assert.strictEqual(pubCheck.data.valid, true);

    // Revoke certificate and confirm public verify marks REVOKED
    const revokeRes = await apiReq(`/v2/certificates/${newCert.id}/revoke`, {
      method: 'POST',
      token: superToken,
      body: { reason: 'Post-issuance audit adjustment' }
    });
    assert.strictEqual(revokeRes.status, 200);

    const pubRevoked = await apiReq(`/public/verify-certificate/${newCert.tcc_number}`);
    assert.strictEqual(pubRevoked.status, 200);
    assert.strictEqual(pubRevoked.data.valid, false);
    assert.strictEqual(pubRevoked.data.certificate.status, 'REVOKED');

    console.log('6. Testing Dashboards, Reports CSV Export, Audit Logs & Tax Utilities...');
    const dashRes = await apiReq('/v2/dashboard', { token: superToken });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.metrics.total_applications >= 6);

    const csvRes = await apiReq('/v2/reports/export', { token: superToken });
    assert.strictEqual(csvRes.status, 200);
    assert.ok(csvRes.buffer.toString('utf8').includes('Application Number,Taxpayer,TIN'));

    const auditRes = await apiReq('/v2/audit-logs', { token: superToken });
    assert.strictEqual(auditRes.status, 200);
    assert.ok(auditRes.data.logs.some((l) => l.action === 'REVOKE_CERTIFICATE'));

    const deadlinesRes = await apiReq('/tax/deadlines', { token: taxpayerToken });
    assert.strictEqual(deadlinesRes.status, 200);
    assert.ok(deadlinesRes.data.tax_periods.length > 0);

    const calcRes = await apiReq('/tax/calculate', {
      method: 'POST',
      token: taxpayerToken,
      body: { tax_type_id: 1, current_year_income: 120000 }
    });
    assert.strictEqual(calcRes.status, 200);
    assert.ok(Number(calcRes.data.calculated_tax) >= 0);

    console.log('ALL END-TO-END TESTS PASSED!');
  } finally {
    serverProc.kill('SIGTERM');
    await sleep(300);
    if (backup !== null) {
      fs.writeFileSync(STORE_PATH, backup, 'utf8');
    } else if (fs.existsSync(STORE_PATH)) {
      fs.unlinkSync(STORE_PATH);
    }
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
