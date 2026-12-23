require('dotenv').config();
const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/utils/password');

describe('Payments, materials BigInt serialization, locking, and dashboard stats', () => {
  const suffix = Date.now();
  let college;
  let collegeB;
  let superAdmin;
  let adminA;
  let studentA;
  let studentB;
  let branch;
  let pattern;
  let semester;
  let collegeBranch;
  let collegePattern;
  let subject1;
  let subject2;
  let offering1;
  let offering2;
  let freeMat1;
  let freeMat2;
  let premiumMat;
  let pkg;
  let createdOrderId;
  let createdPaymentId;
  let createdRefundId;
  let webhookEventIds = [];
  let superToken;
  let adminAToken;
  let studentAToken;
  let studentBToken;

  beforeAll(async () => {
    await prisma.$connect();
    const passwordHash = await hashPassword('ValidPass1');
    college = await prisma.college.create({ data: { name: `Pay College A ${suffix}`, code: `PCA-${suffix}` } });
    collegeB = await prisma.college.create({ data: { name: `Pay College B ${suffix}`, code: `PCB-${suffix}` } });
    superAdmin = await prisma.user.create({ data: { fullName: 'Pay Super', email: `psuper-${suffix}@example.com`, passwordHash, role: 'SUPER_ADMIN' } });
    adminA = await prisma.user.create({ data: { fullName: 'Pay Admin A', email: `padmina-${suffix}@example.com`, passwordHash, role: 'COLLEGE_ADMIN', managedCollegeId: college.id } });
    studentA = await prisma.user.create({
      data: { fullName: 'Pay Student A', email: `pstuda-${suffix}@example.com`, passwordHash, role: 'STUDENT', studentProfile: { create: { collegeId: college.id } } },
      include: { studentProfile: true },
    });
    studentB = await prisma.user.create({
      data: { fullName: 'Pay Student B', email: `pstudb-${suffix}@example.com`, passwordHash, role: 'STUDENT', studentProfile: { create: { collegeId: collegeB.id } } },
      include: { studentProfile: true },
    });

    branch = await prisma.branch.create({ data: { name: `Pay Branch ${suffix}`, code: `PB-${suffix}` } });
    pattern = await prisma.academicPattern.create({ data: { name: `Pay Pattern ${suffix}`, patternCode: `PP-${suffix}`, isActive: true } });
    semester = await prisma.semester.create({ data: { name: 'Semester 1', semesterNumber: 1, academicPatternId: pattern.id } });
    collegeBranch = await prisma.collegeBranch.create({ data: { collegeId: college.id, branchId: branch.id, isActive: true } });
    collegePattern = await prisma.collegeAcademicPattern.create({ data: { collegeId: college.id, academicPatternId: pattern.id, academicYear: '2026-27', isActive: true } });
    await prisma.academicEnrollment.create({
      data: { studentProfileId: studentA.studentProfile.id, collegeBranchId: collegeBranch.id, semesterId: semester.id, academicYear: '2026-27' },
    });

    subject1 = await prisma.subject.create({ data: { code: `PS1-${suffix}`, title: 'Pay Subject 1', status: 'PUBLISHED', publishedAt: new Date() } });
    subject2 = await prisma.subject.create({ data: { code: `PS2-${suffix}`, title: 'Pay Subject 2', status: 'PUBLISHED', publishedAt: new Date() } });
    offering1 = await prisma.subjectOffering.create({ data: { subjectId: subject1.id, branchId: branch.id, semesterId: semester.id, divisionGroup: 'ALL', status: 'PUBLISHED', publishedAt: new Date() } });
    offering2 = await prisma.subjectOffering.create({ data: { subjectId: subject2.id, branchId: branch.id, semesterId: semester.id, divisionGroup: 'ALL', status: 'PUBLISHED', publishedAt: new Date() } });

    freeMat1 = await prisma.material.create({
      data: {
        title: 'Free Notes Subj 1',
        category: 'PDF',
        status: 'PUBLISHED',
        isPremium: false,
        subjectOfferingId: offering1.id,
        uploadedById: adminA.id,
        collegeId: college.id,
        publishedAt: new Date(),
        files: {
          create: [{
            originalName: 'notes1.pdf',
            storageKey: 'test/notes1.pdf',
            storageProvider: 'LOCAL',
            mimeType: 'application/pdf',
            sizeBytes: BigInt(123456),
          }],
        },
      },
    });
    freeMat2 = await prisma.material.create({
      data: {
        title: 'Free Notes Subj 2',
        category: 'PDF',
        status: 'PUBLISHED',
        isPremium: false,
        subjectOfferingId: offering2.id,
        uploadedById: adminA.id,
        collegeId: college.id,
        publishedAt: new Date(),
      },
    });
    premiumMat = await prisma.material.create({
      data: {
        title: 'Premium Pack Subj 1',
        category: 'PDF',
        status: 'PUBLISHED',
        isPremium: true,
        subjectOfferingId: offering1.id,
        uploadedById: adminA.id,
        collegeId: college.id,
        publishedAt: new Date(),
        files: {
          create: [{
            originalName: 'premium.pdf',
            storageKey: 'test/premium.pdf',
            storageProvider: 'LOCAL',
            mimeType: 'application/pdf',
            sizeBytes: BigInt(999999),
          }],
        },
      },
    });

    const loginS = await request(app).post('/api/auth/admin/login').send({ identifier: superAdmin.email, password: 'ValidPass1' });
    const loginA = await request(app).post('/api/auth/admin/login').send({ identifier: adminA.email, password: 'ValidPass1' });
    const loginSA = await request(app).post('/api/auth/login').send({ identifier: studentA.email, password: 'ValidPass1' });
    const loginSB = await request(app).post('/api/auth/login').send({ identifier: studentB.email, password: 'ValidPass1' });
    superToken = loginS.body.data.tokens.accessToken;
    adminAToken = loginA.body.data.tokens.accessToken;
    studentAToken = loginSA.body.data.tokens.accessToken;
    studentBToken = loginSB.body.data.tokens.accessToken;
  });

  afterAll(async () => {
    if (webhookEventIds.length) await prisma.paymentWebhookEvent.deleteMany({ where: { eventId: { in: webhookEventIds } } });
    if (createdRefundId) await prisma.refund.deleteMany({ where: { id: createdRefundId } });
    if (createdPaymentId) {
      await prisma.premiumEntitlement.deleteMany({ where: { paymentId: createdPaymentId } });
      await prisma.payment.deleteMany({ where: { id: createdPaymentId } });
    }
    if (createdOrderId) await prisma.paymentOrder.deleteMany({ where: { id: createdOrderId } });
    if (pkg) await prisma.premiumPackage.deleteMany({ where: { id: pkg.id } });
    await prisma.material.deleteMany({ where: { id: { in: [freeMat1?.id, freeMat2?.id, premiumMat?.id].filter(Boolean) } } });
    await prisma.academicEnrollment.deleteMany({ where: { studentProfileId: studentA?.studentProfile?.id } });
    if (collegeBranch) await prisma.collegeBranch.deleteMany({ where: { id: collegeBranch.id } });
    if (collegePattern) await prisma.collegeAcademicPattern.deleteMany({ where: { id: collegePattern.id } });
    await prisma.subjectOffering.deleteMany({ where: { id: { in: [offering1?.id, offering2?.id].filter(Boolean) } } });
    if (semester) await prisma.semester.deleteMany({ where: { id: semester.id } });
    await prisma.subject.deleteMany({ where: { id: { in: [subject1?.id, subject2?.id].filter(Boolean) } } });
    if (branch) await prisma.branch.deleteMany({ where: { id: branch.id } });
    if (pattern) await prisma.academicPattern.deleteMany({ where: { id: pattern.id } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [superAdmin?.id, adminA?.id, studentA?.id, studentB?.id].filter(Boolean) } } });
    await prisma.user.deleteMany({ where: { id: { in: [superAdmin?.id, adminA?.id, studentA?.id, studentB?.id].filter(Boolean) } } });
    await prisma.college.deleteMany({ where: { id: { in: [college?.id, collegeB?.id].filter(Boolean) } } });
    await prisma.$disconnect();
  });

  test('materials serialize BigInt sizeBytes, filter by subjectOfferingId, and hide locked premium files', async () => {
    const res = await request(app)
      .get(`/api/materials?subjectOfferingId=${offering1.id}`)
      .set('Authorization', `Bearer ${studentAToken}`);

    expect(res.status).toBe(200);
    const ids = res.body.data.rows.map(r => r.id);
    expect(ids).toContain(freeMat1.id);
    expect(ids).toContain(premiumMat.id);
    expect(ids).not.toContain(freeMat2.id);

    const freeRow = res.body.data.rows.find(r => r.id === freeMat1.id);
    expect(freeRow.files[0].sizeBytes).toBe('123456');
    expect(freeRow.hasAccess).toBe(true);
    expect(freeRow.locked).toBe(false);

    const lockedRow = res.body.data.rows.find(r => r.id === premiumMat.id);
    expect(lockedRow.hasAccess).toBe(false);
    expect(lockedRow.locked).toBe(true);
    expect(lockedRow.files).toEqual([]);

    const directLocked = await request(app)
      .get(`/api/materials/${premiumMat.id}`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(directLocked.status).toBe(403);
  });

  test('premium package creation, HMAC signature verification, idempotency, entitlement unlock, and refund scoping work', async () => {
    const pkgRes = await request(app)
      .post('/api/payments/packages')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        name: `Test Package ${suffix}`,
        collegeId: college.id,
        subjectOfferingId: offering1.id,
        amountPaise: 19900,
        durationDays: 180,
      });
    expect(pkgRes.status).toBe(201);
    pkg = pkgRes.body.data;

    // Cross-college student cannot see college A package
    const pkgsB = await request(app).get('/api/payments/packages').set('Authorization', `Bearer ${studentBToken}`);
    expect(pkgsB.status).toBe(200);
    expect(pkgsB.body.data.some(p => p.id === pkg.id)).toBe(false);

    // my-subjects reports premium metadata
    const subjectsBefore = await request(app).get('/api/my-subjects').set('Authorization', `Bearer ${studentAToken}`);
    const s1Before = subjectsBefore.body.data.find(s => s.id === offering1.id);
    expect(s1Before.isPremium).toBe(true);
    expect(s1Before.hasAccess).toBe(false);
    expect(s1Before.premiumPackages.some(p => p.id === pkg.id)).toBe(true);

    // Create a local order row representing a Razorpay order
    const gatewayOrderId = `order_test_${suffix}`;
    const order = await prisma.paymentOrder.create({
      data: {
        userId: studentA.id,
        collegeId: college.id,
        packageId: pkg.id,
        gateway: 'RAZORPAY',
        gatewayOrderId,
        amountPaise: pkg.amountPaise,
        currency: 'INR',
        status: 'CREATED',
      },
    });
    createdOrderId = order.id;

    // Student B cannot verify Student A's order
    const wrongOwner = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({ razorpay_order_id: gatewayOrderId, razorpay_payment_id: `pay_${suffix}`, razorpay_signature: 'abcd' });
    expect(wrongOwner.status).toBe(404);

    // Mismatched signature is rejected
    const badSig = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ razorpay_order_id: gatewayOrderId, razorpay_payment_id: `pay_${suffix}`, razorpay_signature: 'deadbeef' });
    expect(badSig.status).toBe(400);
    expect(badSig.body.error.code).toBe('INVALID_PAYMENT_SIGNATURE');

    // Valid signature verifies and unlocks premium access
    const gatewayPaymentId = `pay_test_${suffix}`;
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    const verified = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ razorpay_order_id: gatewayOrderId, razorpay_payment_id: gatewayPaymentId, razorpay_signature: validSig });
    expect(verified.status).toBe(200);
    expect(verified.body.data.verified).toBe(true);
    expect(verified.body.data.duplicate).toBe(false);
    createdPaymentId = verified.body.data.paymentId;

    // Idempotent duplicate verify returns same payment without creating another entitlement
    const duplicate = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ razorpay_order_id: gatewayOrderId, razorpay_payment_id: gatewayPaymentId, razorpay_signature: validSig });
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.data.duplicate).toBe(true);
    expect(duplicate.body.data.paymentId).toBe(createdPaymentId);

    // Student A now has entitlement & can access premium material metadata + files
    const entRes = await request(app).get('/api/payments/my-entitlements').set('Authorization', `Bearer ${studentAToken}`);
    expect(entRes.status).toBe(200);
    expect(entRes.body.data.some(e => e.packageId === pkg.id)).toBe(true);

    const directUnlocked = await request(app).get(`/api/materials/${premiumMat.id}`).set('Authorization', `Bearer ${studentAToken}`);
    expect(directUnlocked.status).toBe(200);
    expect(directUnlocked.body.data.files[0].sizeBytes).toBe('999999');

    const subjectsAfter = await request(app).get('/api/my-subjects').set('Authorization', `Bearer ${studentAToken}`);
    expect(subjectsAfter.body.data.find(s => s.id === offering1.id).hasAccess).toBe(true);

    // Webhook eventId does not collide across payment.authorized and payment.captured
    const authPayload = JSON.stringify({
      event: 'payment.authorized',
      payload: { payment: { entity: { id: gatewayPaymentId, order_id: gatewayOrderId, amount: pkg.amountPaise, currency: 'INR' } } },
    });
    const capPayload = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: gatewayPaymentId, order_id: gatewayOrderId, amount: pkg.amountPaise, currency: 'INR' } } },
    });
    webhookEventIds.push(`payment.authorized:${gatewayPaymentId}`, `payment.captured:${gatewayPaymentId}`);

    const whAuth = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(authPayload).digest('hex'))
      .send(authPayload);
    expect(whAuth.status).toBe(200);

    const whCap = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(capPayload).digest('hex'))
      .send(capPayload);
    expect(whCap.status).toBe(200);
    expect(whCap.body.duplicate).toBeUndefined();

    // Admin can request a refund record
    const refundRes = await request(app)
      .post('/api/payments/admin/refunds')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ paymentId: createdPaymentId, reason: 'Test refund' });
    expect(refundRes.status).toBe(201);
    createdRefundId = refundRes.body.data.id;
  });

  test('dashboard enrollment stats, sent-notifications, and audit-logs return real scoped data', async () => {
    const statsRes = await request(app)
      .get('/api/dashboard/academic-stats')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.studentsWithEnrollment).toBe(1);
    expect(statsRes.body.data.studentsWithoutEnrollment).toBe(0);
    expect(statsRes.body.data.studentsByBranch).toEqual([
      expect.objectContaining({ label: branch.name, count: 1 }),
    ]);

    const sentRes = await request(app)
      .get('/api/sent-notifications')
      .set('Authorization', `Bearer ${superToken}`);
    expect(sentRes.status).toBe(200);
    expect(Array.isArray(sentRes.body.data.rows)).toBe(true);

    const auditRes = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminAToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.rows.length).toBeGreaterThan(0);
  });
});
