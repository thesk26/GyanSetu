const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const { authenticate, authorize, ownCollege } = require('./middleware/authMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const prisma = require('./config/prisma');
const { success, paginate, paged } = require('./utils/http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const firebaseStorage = require('./services/firebaseStorageService');
const firebaseMessaging = require('./services/firebaseMessagingService');
const paymentRoutes = require('./routes/paymentRoutes');
const timetableRoutes = require('./routes/timetableRoutes');

const app = express();
app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map(v => v.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true, credentials: true }));
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buffer) => {
    req.rawBody = buffer;
  },
}));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Health check API
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to GyanSetu API',
  });
});

// Server status API
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'GyanSetu backend is running',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/public/colleges', async (req, res, next) => {
  try {
    const colleges = await prisma.college.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true, city: true, state: true },
      orderBy: { name: 'asc' },
    });
    success(res, colleges);
  } catch (error) {
    next(error);
  }
});

app.post('/api/payments/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !signature) return res.status(401).json({ success: false, error: { code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Webhook signature is required' } });
    const providedStr = String(signature).trim();
    if (!/^[a-f0-9]+$/i.test(providedStr)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Webhook signature verification failed' } });
    }
    const expected = crypto.createHmac('sha256', secret).update(req.rawBody || Buffer.alloc(0)).digest('hex');
    const expectedBuffer = Buffer.from(expected, 'hex');
    const signatureBuffer = Buffer.from(providedStr, 'hex');
    if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Webhook signature verification failed' } });
    }

    const headerEventId = req.headers['x-razorpay-event-id'];
    const entityId = req.body?.payload?.payment?.entity?.id || req.body?.payload?.refund?.entity?.id || null;
    const eventType = req.body?.event || 'unknown';
    const eventId = headerEventId
      ? String(headerEventId)
      : (entityId ? `${eventType}:${entityId}` : null);
    if (!eventId) return res.status(400).json({ success: false, error: { code: 'INVALID_WEBHOOK_EVENT', message: 'Webhook event ID is missing' } });
    const existing = await prisma.paymentWebhookEvent.findUnique({ where: { eventId } });
    if (existing?.processedAt) return res.status(200).json({ success: true, processed: true, duplicate: true });

    const event = existing || await prisma.paymentWebhookEvent.create({
      data: { gateway: 'RAZORPAY', eventId, eventType, payload: req.body },
    });
    const paymentEntity = req.body?.payload?.payment?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;
    if (eventType.startsWith('payment.') && paymentEntity) {
      await prisma.$transaction(async tx => {
        const orderId = paymentEntity.order_id;
        const order = await tx.paymentOrder.findUnique({ where: { gatewayOrderId: orderId }, include: { package: true } });
        if (!order) throw Object.assign(new Error('Webhook order not found'), { status: 404, code: 'NOT_FOUND' });
        if (eventType === 'payment.captured') {
          let payment = await tx.payment.findUnique({ where: { gatewayPaymentId: paymentEntity.id } });
          if (!payment) {
            const byOrder = await tx.payment.findUnique({ where: { orderId: order.id } });
            payment = byOrder || await tx.payment.create({
              data: {
                orderId: order.id,
                userId: order.userId,
                collegeId: order.collegeId,
                packageId: order.packageId,
                gateway: 'RAZORPAY',
                gatewayPaymentId: paymentEntity.id,
                amountPaise: paymentEntity.amount || order.amountPaise,
                currency: paymentEntity.currency || order.currency,
                status: 'CAPTURED',
                paidAt: new Date(paymentEntity.created_at ? paymentEntity.created_at * 1000 : Date.now()),
                rawReference: req.body,
              },
            });
          } else if (payment.status !== 'CAPTURED') {
            payment = await tx.payment.update({
              where: { id: payment.id },
              data: { status: 'CAPTURED', paidAt: payment.paidAt || new Date(), rawReference: req.body },
            });
          }
          const existingEntitlement = await tx.premiumEntitlement.findUnique({ where: { paymentId: payment.id } });
          if (!existingEntitlement) {
            await tx.premiumEntitlement.create({
              data: {
                userId: order.userId,
                collegeId: order.collegeId,
                packageId: order.packageId,
                paymentId: payment.id,
                startsAt: new Date(),
                expiresAt: new Date(Date.now() + order.package.durationDays * 86400000),
                isActive: true,
              },
            });
          }
          await tx.paymentOrder.update({ where: { id: order.id }, data: { status: 'CAPTURED' } });
        } else if (eventType === 'payment.failed') {
          await tx.payment.upsert({
            where: { gatewayPaymentId: paymentEntity.id },
            update: { status: 'FAILED', rawReference: req.body },
            create: { orderId: order.id, userId: order.userId, collegeId: order.collegeId, packageId: order.packageId, gateway: 'RAZORPAY', gatewayPaymentId: paymentEntity.id, amountPaise: paymentEntity.amount || order.amountPaise, currency: paymentEntity.currency || order.currency, status: 'FAILED', rawReference: req.body },
          });
          await tx.paymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } });
        }
      });
    } else if (eventType.startsWith('refund.') && refundEntity?.payment_id) {
      await prisma.$transaction(async tx => {
        const payment = await tx.payment.findUnique({ where: { gatewayPaymentId: refundEntity.payment_id }, include: { entitlement: true } });
        if (!payment) return;
        const status = eventType === 'refund.processed' ? 'PROCESSED' : eventType === 'refund.failed' ? 'FAILED' : 'PROCESSING';
        await tx.refund.upsert({
          where: { paymentId: payment.id },
          update: {
            gatewayRefundId: refundEntity.id || undefined,
            status,
            processedAt: status === 'PROCESSED' ? new Date() : undefined,
          },
          create: {
            orderId: payment.orderId,
            paymentId: payment.id,
            gatewayRefundId: refundEntity.id || null,
            amountPaise: refundEntity.amount || payment.amountPaise,
            status,
            processedAt: status === 'PROCESSED' ? new Date() : null,
          },
        });
        if (status === 'PROCESSED') {
          const fullRefund = (refundEntity.amount || payment.amountPaise) >= payment.amountPaise;
          await tx.payment.update({ where: { id: payment.id }, data: { status: fullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
          await tx.paymentOrder.update({ where: { id: payment.orderId }, data: { status: fullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
          if (fullRefund && payment.entitlement) {
            await tx.premiumEntitlement.update({ where: { id: payment.entitlement.id }, data: { isActive: false } });
          }
        }
      });
    }
    await prisma.paymentWebhookEvent.update({ where: { id: event.id }, data: { processedAt: new Date(), error: null } });
    res.status(200).json({ success: true, processed: true });
  } catch (error) { next(error); }
});

app.use('/api/auth', authRoutes);

app.use('/api', authenticate);

  app.use('/api/payments', paymentRoutes);
  app.use('/api/timetable', timetableRoutes);

  function audit(req, action, entityType, entityId, metadata) {
    prisma.auditLog.create({ data: { actorId: req.user.id, collegeId: req.user.managedCollegeId || null, action, entityType, entityId, metadata } }).catch(() => {});
  }

  // University and college management
  app.get('/api/universities', authorize('SUPER_ADMIN'), async (req, res, next) => {
    try { const { page, limit, skip, take } = paginate(req.query); const [rows, total] = await prisma.$transaction([prisma.university.findMany({ skip, take, orderBy: { name: 'asc' } }), prisma.university.count()]); paged(res, rows, total, page, limit); } catch (e) { next(e); }
  });
  app.post('/api/universities', authorize('SUPER_ADMIN'), async (req, res, next) => {
    try { const row = await prisma.university.create({ data: { name: req.body.name, code: req.body.code, isActive: req.body.isActive !== false } }); audit(req, 'CREATE', 'University', row.id, req.body); success(res, row, 201); } catch (e) { next(e); }
  });
  app.get('/api/universities/:id', authorize('SUPER_ADMIN'), async (req, res, next) => { try { success(res, await prisma.university.findUniqueOrThrow({ where: { id: req.params.id }, include: { colleges: true } })); } catch (e) { next(e); } });
  app.put('/api/universities/:id', authorize('SUPER_ADMIN'), async (req, res, next) => {
    try {
      const data = {};
      if (req.body.name !== undefined) data.name = req.body.name;
      if (req.body.code !== undefined) data.code = req.body.code;
      if (req.body.isActive !== undefined) data.isActive = Boolean(req.body.isActive);
      const row = await prisma.university.update({ where: { id: req.params.id }, data });
      audit(req, 'UPDATE', 'University', row.id, data);
      success(res, row);
    } catch (e) { next(e); }
  });

  app.get('/api/colleges', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
    try {
      const { page, limit, skip, take } = paginate(req.query);
      const scope = req.user.role === 'SUPER_ADMIN' ? {} : { id: req.user.managedCollegeId };
      const where = { ...scope, ...(req.query.search ? { name: { contains: req.query.search, mode: 'insensitive' } } : {}) };
      const [rows, total] = await prisma.$transaction([
        prisma.college.findMany({ where, skip, take, include: { university: true }, orderBy: { name: 'asc' } }),
        prisma.college.count({ where }),
      ]);
      paged(res, rows, total, page, limit);
    } catch (e) { next(e); }
  });
  app.post('/api/colleges', authorize('SUPER_ADMIN'), async (req, res, next) => { try { const row = await prisma.college.create({ data: { name: req.body.name, code: req.body.code, universityId: req.body.universityId || null, email: req.body.email, phone: req.body.phone, address: req.body.address, city: req.body.city, state: req.body.state, country: req.body.country } }); audit(req, 'CREATE', 'College', row.id); success(res, row, 201); } catch (e) { next(e); } });
  app.get('/api/colleges/:id', async (req, res, next) => { try { if (req.user.role !== 'SUPER_ADMIN' && req.user.managedCollegeId !== req.params.id) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Access is limited to your assigned college' } }); success(res, await prisma.college.findUniqueOrThrow({ where: { id: req.params.id }, include: { university: true, branches: { include: { branch: true } } } })); } catch (e) { next(e); } });
  app.put('/api/colleges/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), ownCollege, async (req, res, next) => {
    try {
      const data = {};
      for (const field of ['name', 'email', 'phone', 'address', 'city', 'state', 'country']) {
        if (req.body[field] !== undefined) data[field] = req.body[field];
      }
      if (req.user.role === 'SUPER_ADMIN') {
        if (req.body.code !== undefined) data.code = req.body.code;
        if (req.body.universityId !== undefined) data.universityId = req.body.universityId || null;
        if (req.body.isActive !== undefined) data.isActive = Boolean(req.body.isActive);
      }
      const row = await prisma.college.update({ where: { id: req.params.id }, data });
      audit(req, 'UPDATE', 'College', row.id, data);
      success(res, row);
    } catch (e) { next(e); }
  });
  app.get('/api/colleges/:id/branches', async (req, res, next) => { try { if (req.user.role !== 'SUPER_ADMIN' && req.user.managedCollegeId !== req.params.id) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } }); success(res, await prisma.collegeBranch.findMany({ where: { collegeId: req.params.id }, include: { branch: true } })); } catch (e) { next(e); } });

  // Generic academic and subject resources
  const resources = [
    ['branches', 'branch', 'SUPER_ADMIN'], ['semesters', 'semester', 'SUPER_ADMIN'],
    ['subjects', 'subject', 'SUPER_ADMIN'], ['academic-patterns', 'academicPattern', 'SUPER_ADMIN'],
    ['subject-offerings', 'subjectOffering', 'SUPER_ADMIN'], ['units', 'unit', 'SUPER_ADMIN'],
    ['college-branches', 'collegeBranch', 'SUPER_ADMIN', 'COLLEGE_ADMIN'],
    ['divisions', 'division', 'SUPER_ADMIN', 'COLLEGE_ADMIN'], ['college-academics', 'collegeAcademicPattern', 'SUPER_ADMIN', 'COLLEGE_ADMIN'],
    ['enrollments', 'academicEnrollment', 'SUPER_ADMIN', 'COLLEGE_ADMIN'], ['subject-alternatives', 'subjectAlternativeGroup', 'SUPER_ADMIN'],
    ['subject-alternative-members', 'subjectAlternativeMember', 'SUPER_ADMIN'],
    ['college-subject-overrides', 'collegeSubjectOverride', 'SUPER_ADMIN', 'COLLEGE_ADMIN'],
    ['college-unit-overrides', 'collegeUnitOverride', 'SUPER_ADMIN', 'COLLEGE_ADMIN'],
  ];

  async function canAccessScopedResource(req, model, id) {
    if (req.user.role === 'SUPER_ADMIN') return true;
    if (!['collegeSubjectOverride','collegeUnitOverride','collegeAcademicPattern','division','academicEnrollment','collegeBranch'].includes(model)) return req.user.role !== 'STUDENT';

    const row = await prisma[model].findUnique({
      where: { id },
      include: model === 'division'
        ? { collegeBranch: true }
        : model === 'academicEnrollment'
          ? { studentProfile: true }
          : model === 'collegeBranch'
            ? { college: true }
            : undefined,
    });
    if (!row) return null;
    const collegeId = row.collegeId
      || row.collegeBranch?.collegeId
      || row.studentProfile?.collegeId;
    return collegeId === req.user.managedCollegeId || collegeId === req.user.studentProfile?.collegeId;
  }

  async function validateAcademicAdminRecord(req, model, record, ignoreId) {
    const invalid = message => {
      throw Object.assign(new Error(message), { status: 400, code: 'INVALID_ACADEMIC_CONFIGURATION' });
    };
    const checkCollegeScope = collegeId => {
      if (req.user.role === 'COLLEGE_ADMIN' && collegeId !== req.user.managedCollegeId) {
        throw Object.assign(new Error('Access is limited to your assigned college'), {
          status: 403,
          code: 'COLLEGE_SCOPE_VIOLATION',
        });
      }
    };

    if (model === 'collegeBranch') {
      checkCollegeScope(record.collegeId);
      const [college, branch] = await Promise.all([
        prisma.college.findFirst({ where: { id: record.collegeId, isActive: true } }),
        prisma.branch.findUnique({ where: { id: record.branchId } }),
      ]);
      if (!college || !branch) invalid('Choose an active college and an existing engineering branch.');
      return;
    }

    if (model === 'subjectOffering') {
      const [subject, branch, semester] = await Promise.all([
        prisma.subject.findFirst({ where: { id: record.subjectId, isActive: true } }),
        prisma.branch.findUnique({ where: { id: record.branchId } }),
        prisma.semester.findUnique({ where: { id: record.semesterId }, include: { academicPattern: true } }),
      ]);
      if (!subject || !branch || !semester) {
        invalid('Choose an existing active subject, branch, and semester.');
      }
      if (!record.divisionGroup) record.divisionGroup = 'ALL';
      return;
    }

    if (model === 'unit') {
      if (!Number.isInteger(Number(record.unitNumber)) || Number(record.unitNumber) < 1) {
        invalid('Unit number must be a positive whole number.');
      }
      record.unitNumber = Number(record.unitNumber);
      const offering = await prisma.subjectOffering.findUnique({
        where: { id: record.subjectOfferingId },
        include: { subject: true, branch: true, semester: true },
      });
      if (!offering) invalid('Choose an existing subject offering for this unit.');
      if (!offering.isActive || !offering.subject.isActive) {
        invalid('The selected subject and subject offering must be active.');
      }
      if (ignoreId) {
        const duplicate = await prisma.unit.findFirst({
          where: { subjectOfferingId: record.subjectOfferingId, unitNumber: record.unitNumber, id: { not: ignoreId } },
          select: { id: true },
        });
        if (duplicate) invalid('This unit number already exists for the selected subject offering.');
      } else {
        const existing = await prisma.unit.findUnique({
          where: {
            subjectOfferingId_unitNumber: {
              subjectOfferingId: record.subjectOfferingId,
              unitNumber: record.unitNumber,
            },
          },
          select: { id: true },
        });
        if (existing) invalid('This unit number already exists for the selected subject offering.');
      }
      return;
    }

    if (model === 'collegeAcademicPattern') {
      checkCollegeScope(record.collegeId);
      const [college, pattern] = await Promise.all([
        prisma.college.findFirst({ where: { id: record.collegeId, isActive: true } }),
        prisma.academicPattern.findFirst({ where: { id: record.academicPatternId, isActive: true } }),
      ]);
      if (!college || !pattern) invalid('Choose an active college and academic pattern.');
      if (college.universityId && pattern.universityId && college.universityId !== pattern.universityId) {
        invalid('The academic pattern belongs to a different university than the college.');
      }
      if (!record.academicYear) invalid('An academic year is required for the college academic mapping.');
      return;
    }

    if (model === 'division') {
      const collegeBranch = await prisma.collegeBranch.findFirst({
        where: {
          id: record.collegeBranchId,
          isActive: true,
          college: { isActive: true },
        },
      });
      if (!collegeBranch) invalid('Choose an active college branch for this division.');
      checkCollegeScope(collegeBranch.collegeId);
      const assignment = await prisma.collegeAcademicPattern.findFirst({
        where: {
          collegeId: collegeBranch.collegeId,
          academicYear: record.academicYear,
          isActive: true,
          academicPattern: { isActive: true },
        },
      });
      if (!assignment) invalid('The division academic year must have an active pattern assigned to the college.');
      if (!record.name) invalid('A division name is required.');
      return;
    }

    if (model === 'collegeSubjectOverride') {
      checkCollegeScope(record.collegeId);
      const [college, sharedOffering] = await Promise.all([
        prisma.college.findFirst({ where: { id: record.collegeId, isActive: true } }),
        prisma.subjectOffering.findUnique({
          where: { id: record.sharedOfferingId },
          include: { branch: true, semester: true },
        }),
      ]);
      if (!college || !sharedOffering) invalid('Choose an active college and an existing shared subject offering.');
      const branchMapping = await prisma.collegeBranch.findFirst({
        where: {
          collegeId: record.collegeId,
          branchId: sharedOffering.branchId,
          isActive: true,
        },
      });
      if (!branchMapping) invalid('The subject offering branch is not linked to this college.');
      if (record.replacementOfferingId) {
        const replacement = await prisma.subjectOffering.findUnique({
          where: { id: record.replacementOfferingId },
        });
        if (
          !replacement ||
          replacement.branchId !== sharedOffering.branchId ||
          replacement.semesterId !== sharedOffering.semesterId
        ) {
          invalid('A replacement subject must match the shared offering branch and semester.');
        }
      }
      return;
    }

    if (model === 'collegeUnitOverride') {
      checkCollegeScope(record.collegeId);
      const [college, unit] = await Promise.all([
        prisma.college.findFirst({ where: { id: record.collegeId, isActive: true } }),
        prisma.unit.findUnique({ where: { id: record.unitId }, include: { subjectOffering: true } }),
      ]);
      if (!college || !unit) invalid('Choose an active college and an existing subject unit.');
      const branchMapping = await prisma.collegeBranch.findFirst({
        where: {
          collegeId: record.collegeId,
          branchId: unit.subjectOffering.branchId,
          isActive: true,
        },
      });
      if (!branchMapping) invalid('The unit offering branch is not linked to this college.');
      return;
    }

    if (model === 'academicEnrollment') {
      const profile = await prisma.studentProfile.findUnique({ where: { id: record.studentProfileId } });
      if (!profile) invalid('Enrollment must reference an existing student profile.');
      checkCollegeScope(profile.collegeId);

      const [collegeBranch, assignment, semester] = await Promise.all([
        prisma.collegeBranch.findFirst({
          where: {
            id: record.collegeBranchId,
            collegeId: profile.collegeId,
            isActive: true,
            college: { isActive: true },
          },
        }),
        prisma.collegeAcademicPattern.findUnique({
          where: {
            collegeId_academicYear: {
              collegeId: profile.collegeId,
              academicYear: record.academicYear,
            },
          },
          include: { academicPattern: true },
        }),
        prisma.semester.findUnique({ where: { id: record.semesterId } }),
      ]);
      if (!collegeBranch || !assignment?.isActive || !assignment.academicPattern.isActive) {
        invalid('Enrollment must use an active branch and academic pattern belonging to the student college.');
      }
      if (!semester || semester.academicPatternId !== assignment.academicPatternId) {
        invalid('The semester must belong to the academic pattern assigned to the student college and year.');
      }
      if (record.divisionId) {
        const division = await prisma.division.findFirst({
          where: {
            id: record.divisionId,
            collegeBranchId: record.collegeBranchId,
            academicYear: record.academicYear,
          },
        });
        if (!division) invalid('The division must match the enrollment branch and academic year.');
      }
      const duplicate = await prisma.academicEnrollment.findUnique({
        where: {
          studentProfileId_academicYear_semesterId: {
            studentProfileId: profile.id,
            academicYear: record.academicYear,
            semesterId: record.semesterId,
          },
        },
      });
      if (duplicate && duplicate.id !== ignoreId) {
        throw Object.assign(new Error('This academic enrollment already exists and was not changed.'), {
          status: 409,
          code: 'ENROLLMENT_EXISTS',
        });
      }
    }
  }

  for (const [route, model, ...roles] of resources) {
    app.get(`/api/${route}`, authenticate, async (req, res, next) => {
      try {
        if (
          req.user.role === 'STUDENT' &&
          [
            'collegeBranch',
            'collegeAcademicPattern',
            'division',
            'collegeSubjectOverride',
            'collegeUnitOverride',
            'subject',
            'subjectOffering',
            'unit',
            'subjectAlternativeGroup',
            'subjectAlternativeMember',
          ].includes(model)
        ) {
          return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Use the authenticated academic catalog for your enrollment' } });
        }
        const { page, limit, skip, take } = paginate(req.query);
        const delegate = prisma[model];
        let where = {};
        if (req.user.role !== 'SUPER_ADMIN' && ['collegeBranch','collegeSubjectOverride','collegeUnitOverride','collegeAcademicPattern','division','academicEnrollment'].includes(model)) {
          if (model === 'academicEnrollment') where = req.user.role === 'STUDENT'
            ? { studentProfile: { userId: req.user.id } }
            : { studentProfile: { collegeId: req.user.managedCollegeId } };
          else if (model === 'division') where = { collegeBranch: { collegeId: req.user.managedCollegeId } };
          else if (model === 'collegeBranch') where = { collegeId: req.user.managedCollegeId };
          else where = { collegeId: req.user.managedCollegeId };
        }
        const includes = {
          collegeBranch: { college: true, branch: true },
          collegeAcademicPattern: { college: true, academicPattern: true },
          division: { collegeBranch: { include: { college: true, branch: true } } },
          subjectOffering: { subject: true, branch: true, semester: true },
          academicEnrollment: {
            studentProfile: { include: { user: { select: { id: true, fullName: true, email: true, mobile: true } }, college: true } },
            collegeBranch: { include: { college: true, branch: true } },
            semester: true,
            division: true,
          },
        };
        const [rows, total] = await prisma.$transaction([
          delegate.findMany({ where, skip, take, include: includes[model] }),
          delegate.count({ where }),
        ]);
        paged(res, rows, total, page, limit);
      } catch (e) { next(e); }
    });
    app.post(`/api/${route}`, authorize(...roles), async (req, res, next) => {
      try {
        if (req.user.role === 'COLLEGE_ADMIN' && req.body.collegeId && req.body.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
        await validateAcademicAdminRecord(req, model, req.body);
        const row = await prisma[model].create({ data: req.body });
        audit(req, 'CREATE', model, row.id);
        success(res, row, 201);
      } catch (e) { next(e); }
    });
    app.get(`/api/${route}/:id`, async (req, res, next) => {
      try {
        const allowed = await canAccessScopedResource(req, model, req.params.id);
        if (allowed === false) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
        if (allowed === null) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found' } });
        success(res, await prisma[model].findUniqueOrThrow({ where: { id: req.params.id } }));
      } catch (e) { next(e); }
    });
    app.put(`/api/${route}/:id`, authorize(...roles), async (req, res, next) => {
      try {
        const allowed = await canAccessScopedResource(req, model, req.params.id);
        if (allowed === false) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
        if (allowed === null) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found' } });
        const current = await prisma[model].findUniqueOrThrow({ where: { id: req.params.id } });
        const data = { ...req.body };
        await validateAcademicAdminRecord(req, model, { ...current, ...data }, req.params.id);
        if (req.body.status === 'PUBLISHED') data.publishedAt = new Date();
        if (req.body.status && req.body.status !== 'PUBLISHED') data.publishedAt = null;
        const row = await prisma[model].update({ where: { id: req.params.id }, data });
        audit(req, 'UPDATE', model, row.id, req.body);
        success(res, row);
      } catch (e) { next(e); }
    });
    app.delete(`/api/${route}/:id`, authorize(...roles), async (req, res, next) => {
      try {
        if (['collegeBranch', 'collegeAcademicPattern', 'division', 'academicEnrollment'].includes(model)) {
          return res.status(409).json({
            success: false,
            error: {
              code: 'ACADEMIC_RECORD_PRESERVED',
              message: 'Academic mappings and enrollment history cannot be deleted through this endpoint.',
            },
          });
        }
        const allowed = await canAccessScopedResource(req, model, req.params.id);
        if (allowed === false) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
        if (allowed === null) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found' } });
        await prisma[model].delete({ where: { id: req.params.id } });
        res.status(204).send();
      } catch (e) { next(e); }
    });
  }

  app.get('/api/dashboard/academic-stats', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
    try {
      const collegeScope = req.user.role === 'COLLEGE_ADMIN'
        ? { collegeId: req.user.managedCollegeId }
        : {};
      const subjectScope = req.user.role === 'COLLEGE_ADMIN'
        ? { offerings: { some: { subject: { offerings: { some: { branch: { collegeBranches: { some: collegeScope } } } } } } } }
        : {};
      const collegeFilter = req.user.role === 'COLLEGE_ADMIN'
        ? { id: req.user.managedCollegeId }
        : {};
      const studentFilter = req.user.role === 'COLLEGE_ADMIN'
        ? { studentProfile: { collegeId: req.user.managedCollegeId } }
        : {};
      const scopedContent = req.user.role === 'COLLEGE_ADMIN'
        ? { OR: [{ collegeId: null }, { collegeId: req.user.managedCollegeId }] }
        : {};
        const [
        universities, colleges, activeColleges, registeredStudents, activeStudents, academicPatterns, branches, semesters, subjects,
        units, publishedSubjects, draftSubjects, materials, pendingReviews, announcements, publishedAnnouncements,
        events, upcomingEvents, notifications, recentActivity, studentsWithEnrollment, incompleteProfiles, enrollmentRows,
      ] = await prisma.$transaction([
        prisma.university.count(),
        prisma.college.count(req.user.role === 'COLLEGE_ADMIN' ? { where: { id: req.user.managedCollegeId } } : undefined),
        prisma.college.count({ where: { ...collegeFilter, isActive: true } }),
        prisma.user.count({ where: { ...studentFilter, role: 'STUDENT' } }),
        prisma.user.count({ where: { ...studentFilter, role: 'STUDENT', isActive: true } }),
        prisma.academicPattern.count(),
        prisma.branch.count(req.user.role === 'COLLEGE_ADMIN' ? { where: { collegeBranches: { some: collegeScope } } } : undefined),
        prisma.semester.count(),
        prisma.subject.count(subjectScope ? { where: subjectScope } : undefined),
        prisma.unit.count(),
        prisma.subject.count(req.user.role === 'COLLEGE_ADMIN'
          ? { where: { status: 'PUBLISHED', offerings: { some: { branch: { collegeBranches: { some: collegeScope } } } } } }
          : { where: { status: 'PUBLISHED' } }),
        prisma.subject.count(req.user.role === 'COLLEGE_ADMIN'
          ? { where: { status: 'DRAFT', offerings: { some: { branch: { collegeBranches: { some: collegeScope } } } } } }
          : { where: { status: 'DRAFT' } }),
        prisma.material.count(req.user.role === 'COLLEGE_ADMIN' ? { where: collegeScope } : undefined),
        prisma.subject.count(req.user.role === 'COLLEGE_ADMIN'
          ? { where: { status: 'UNDER_REVIEW', offerings: { some: { branch: { collegeBranches: { some: collegeScope } } } } } }
          : { where: { status: 'UNDER_REVIEW' } }),
        prisma.announcement.count({ where: scopedContent }),
        prisma.announcement.count({ where: { ...scopedContent, status: 'PUBLISHED' } }),
        prisma.academicEvent.count({ where: scopedContent }),
        prisma.academicEvent.count({ where: { ...scopedContent, isPublished: true, startDate: { gte: new Date() } } }),
        prisma.notificationRecipient.count(req.user.role === 'COLLEGE_ADMIN'
          ? { where: { user: { OR: [{ managedCollegeId: req.user.managedCollegeId }, { studentProfile: { collegeId: req.user.managedCollegeId } }] } } }
          : undefined),
        prisma.auditLog.findMany({
          where: req.user.role === 'COLLEGE_ADMIN' ? { collegeId: req.user.managedCollegeId } : {},
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { actor: { select: { id: true, fullName: true } } },
        }),
        prisma.studentProfile.count({
          where: {
            ...collegeScope,
            enrollments: { some: {} },
          },
        }),
        prisma.user.count({
          where: {
            ...studentFilter,
            role: 'STUDENT',
            OR: [
              { studentProfile: null },
              { studentProfile: { enrollments: { none: {} } } },
            ],
          },
        }),
        prisma.academicEnrollment.findMany({
          where: req.user.role === 'COLLEGE_ADMIN' ? { studentProfile: { collegeId: req.user.managedCollegeId } } : {},
          select: {
            collegeBranch: { select: { branch: { select: { name: true, code: true } } } },
            semester: { select: { name: true, semesterNumber: true } },
            division: { select: { name: true } },
          },
        }),
      ]);
      const branchCounts = {};
      const semesterCounts = {};
      const divisionCounts = {};
      for (const row of enrollmentRows) {
        const bKey = row.collegeBranch?.branch?.name || row.collegeBranch?.branch?.code || 'Unknown';
        branchCounts[bKey] = (branchCounts[bKey] || 0) + 1;
        const sKey = row.semester?.name || (row.semester?.semesterNumber ? `Semester ${row.semester.semesterNumber}` : 'Unknown');
        semesterCounts[sKey] = (semesterCounts[sKey] || 0) + 1;
        const dKey = row.division?.name || 'Unassigned';
        divisionCounts[dKey] = (divisionCounts[dKey] || 0) + 1;
      }
      const toBreakdown = obj => Object.entries(obj).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
      const studentsWithoutEnrollment = Math.max(0, registeredStudents - studentsWithEnrollment);
      success(res, {
        universities, colleges, activeColleges, registeredStudents, activeStudents, academicPatterns, branches, semesters, subjects, units,
        publishedSubjects, draftSubjects, uploadedMaterials: materials, pendingContentReviews: pendingReviews,
        announcements, publishedAnnouncements, events, upcomingEvents, notifications, recentActivity,
        studentsWithEnrollment,
        studentsWithoutEnrollment,
        incompleteProfiles,
        studentsByBranch: toBreakdown(branchCounts),
        studentsBySemester: toBreakdown(semesterCounts),
        studentsByDivision: toBreakdown(divisionCounts),
      });
    } catch (e) { next(e); }
  });

  app.get('/api/my-subjects', authorize('STUDENT'), async (req, res, next) => {
    try {
      const enrollment = await prisma.academicEnrollment.findFirst({
        where: {
          studentProfile: {
            userId: req.user.id,
            collegeId: req.user.studentProfile?.collegeId,
          },
          collegeBranch: {
            collegeId: req.user.studentProfile?.collegeId,
            isActive: true,
            college: { isActive: true },
          },
          semester: { academicPattern: { isActive: true } },
        },
        orderBy: { createdAt: 'desc' },
        include: { collegeBranch: { include: { branch: true, college: true } }, semester: true, division: true },
      });
      if (!enrollment) return success(res, []);

      const requestedSemesterId = req.query.semesterId ? String(req.query.semesterId) : '';
      let studySemester = enrollment.semester;
      if (requestedSemesterId) {
        const requestedSemester = await prisma.semester.findFirst({
          where: {
            id: requestedSemesterId,
            academicPatternId: enrollment.semester.academicPatternId,
          },
          include: { academicPattern: true },
        });
        if (!requestedSemester) {
          return res.status(400).json({
            success: false,
            error: {code: 'INVALID_STUDY_SEMESTER', message: 'The selected semester is not valid for your academic pattern.'},
          });
        }
        studySemester = requestedSemester;
      }

      const academicAssignment = await prisma.collegeAcademicPattern.findUnique({
        where: {
          collegeId_academicYear: {
            collegeId: enrollment.collegeBranch.collegeId,
            academicYear: enrollment.academicYear,
          },
        },
      });
      if (
        !academicAssignment?.isActive ||
        academicAssignment.academicPatternId !== enrollment.semester.academicPatternId
      ) {
        return success(res, []);
      }

      const divisionName = enrollment.division?.name;
      if (
        enrollment.division &&
        (enrollment.division.collegeBranchId !== enrollment.collegeBranchId ||
          enrollment.division.academicYear !== enrollment.academicYear)
      ) {
        return success(res, []);
      }
      const overrides = await prisma.collegeSubjectOverride.findMany({
        where: { collegeId: enrollment.collegeBranch.collegeId },
        include: { sharedOffering: true, replacementOffering: true },
      });
      const applicableOverrides = overrides.filter(row =>
        !row.divisionGroup ||
        row.divisionGroup === 'ALL' ||
        row.divisionGroup === divisionName,
      );
      const hiddenIds = new Set(applicableOverrides
        .filter(row => ['HIDDEN', 'EXCLUDED', 'REPLACED'].includes(row.status))
        .map(row => row.sharedOfferingId));
      const addedIds = applicableOverrides
        .filter(row => row.status === 'ADDED')
        .map(row => row.sharedOfferingId);

      const offerings = await prisma.subjectOffering.findMany({
        where: {
          branchId: enrollment.collegeBranch.branchId,
          semesterId: studySemester.id,
          isActive: true,
          status: 'PUBLISHED',
          subject: { isActive: true, status: 'PUBLISHED' },
          OR: [{ divisionGroup: 'ALL' }, ...(divisionName ? [{ divisionGroup: divisionName }] : [])],
        },
        include: {
          subject: true,
          branch: true,
          semester: true,
          units: { orderBy: { unitNumber: 'asc' } },
          alternativeMemberships: { include: { group: true } },
        },
        orderBy: { createdAt: 'asc' },
      });
      const extraIds = applicableOverrides
        .filter(row => row.status === 'REPLACED' && row.replacementOfferingId)
        .map(row => row.replacementOfferingId)
        .concat(addedIds);
      const extras = extraIds.length ? await prisma.subjectOffering.findMany({
        where: {
          id: { in: extraIds },
          branchId: enrollment.collegeBranch.branchId,
          semesterId: studySemester.id,
          isActive: true,
          status: 'PUBLISHED',
          subject: { isActive: true, status: 'PUBLISHED' },
          OR: [{ divisionGroup: 'ALL' }, ...(divisionName ? [{ divisionGroup: divisionName }] : [])],
        },
        include: {
          subject: true,
          branch: true,
          semester: true,
          units: { orderBy: { unitNumber: 'asc' } },
          alternativeMemberships: { include: { group: true } },
        },
      }) : [];
      const unitOverrides = await prisma.collegeUnitOverride.findMany({
        where: { collegeId: enrollment.collegeBranch.collegeId },
      });
      const unitOverridesById = new Map(unitOverrides.map(row => [row.unitId, row]));
      const allCandidateOfferings = [...offerings, ...extras]
        .filter(offering => !hiddenIds.has(offering.id))
        .filter((row, index, all) => all.findIndex(v => v.id === row.id) === index);
      const offeringIds = allCandidateOfferings.map(row => row.id);
      const now = new Date();
      const [premiumMaterialGroups, activePackages, activeEntitlements] = offeringIds.length
        ? await Promise.all([
            prisma.material.groupBy({
              by: ['subjectOfferingId'],
              where: {
                subjectOfferingId: { in: offeringIds },
                status: 'PUBLISHED',
                isPremium: true,
                OR: [{ collegeId: null }, { collegeId: enrollment.collegeBranch.collegeId }],
              },
              _count: true,
            }),
            prisma.premiumPackage.findMany({
              where: {
                isActive: true,
                OR: [{ collegeId: null }, { collegeId: enrollment.collegeBranch.collegeId }],
                AND: [{ OR: [{ subjectOfferingId: null }, { subjectOfferingId: { in: offeringIds } }] }],
              },
              select: { id: true, name: true, description: true, subjectOfferingId: true, amountPaise: true, currency: true, durationDays: true },
              orderBy: { amountPaise: 'asc' },
            }),
            prisma.premiumEntitlement.findMany({
              where: {
                userId: req.user.id,
                collegeId: enrollment.collegeBranch.collegeId,
                isActive: true,
                startsAt: { lte: now },
                expiresAt: { gt: now },
                package: { isActive: true },
              },
              include: { package: { select: { subjectOfferingId: true } } },
            }),
          ])
        : [[], [], []];
      const offeringsWithPremiumMaterials = new Set(premiumMaterialGroups.map(row => row.subjectOfferingId));
      const hasCollegeWideEntitlement = activeEntitlements.some(row => !row.package.subjectOfferingId);
      const entitledOfferingIds = new Set(
        activeEntitlements.map(row => row.package.subjectOfferingId).filter(Boolean),
      );
      const serializeOffering = offering => {
        const matchingPackages = activePackages.filter(pkg => !pkg.subjectOfferingId || pkg.subjectOfferingId === offering.id);
        const isPremium = offeringsWithPremiumMaterials.has(offering.id) || matchingPackages.some(pkg => pkg.subjectOfferingId === offering.id);
        const hasAccess = !isPremium || hasCollegeWideEntitlement || entitledOfferingIds.has(offering.id);
        return {
          id: offering.id,
          subjectId: offering.subjectId,
          code: offering.subject.code,
          name: offering.subject.title,
          title: offering.subject.title,
          description: offering.subject.description,
          divisionGroup: offering.divisionGroup,
          alternativeGroup: offering.alternativeGroup
            || offering.alternativeMemberships.find(member => !member.isRequired)?.group?.name
            || null,
          isAlternative: Boolean(offering.alternativeGroup)
            || offering.alternativeMemberships.some(member => !member.isRequired),
          isPremium,
          hasAccess,
          premiumPackages: matchingPackages,
          units: offering.units
            .filter(unit => !['HIDDEN', 'EXCLUDED'].includes(unitOverridesById.get(unit.id)?.status))
            .map(unit => {
              const override = unitOverridesById.get(unit.id);
              return override?.status === 'MODIFIED'
                ? { ...unit, title: override.title || unit.title, description: override.description || unit.description }
                : unit;
            }),
          branch: offering.branch.name,
          semester: offering.semester.semesterNumber,
        };
      };
      success(res, allCandidateOfferings.map(serializeOffering));
    } catch (e) { next(e); }
  });

  function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"' && (i === 0 || text[i - 1] !== '\\')) { quoted = !quoted; continue; }
      if (char === ',' && !quoted) { row.push(field.trim()); field = ''; continue; }
      if ((char === '\n' || char === '\r') && !quoted) {
        if (char === '\r' && text[i + 1] === '\n') i++;
        row.push(field.trim());
        if (row.some(Boolean)) rows.push(row);
        row = []; field = '';
        continue;
      }
      field += char;
    }
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    if (!rows.length) return {headers: [], rows: []};
    const headers = rows.shift().map(v => v.trim());
    return {headers, rows: rows.map((values, index) => ({rowNumber: index + 2, data: Object.fromEntries(headers.map((header, i) => [header, values[i] ?? '']))}))};
  }

  app.post('/api/academic-imports/subjects/preview', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
    try {
      if (typeof req.body.csv !== 'string') throw Object.assign(new Error('CSV text is required'), {status: 400, code: 'INVALID_CSV'});
      const parsed = parseCsv(req.body.csv);
      const required = ['code', 'title', 'branchCode', 'semesterNumber'];
      const preview = [];
      for (const entry of parsed.rows) {
        const errors = [];
        required.forEach(field => { if (!entry.data[field]) errors.push(`Missing ${field}`); });
        const status = entry.data.status || 'DRAFT';
        if (!['DRAFT', 'UNDER_REVIEW', 'PUBLISHED', 'ARCHIVED'].includes(status)) errors.push('Invalid status');
        if (entry.data.code) {
          const existing = await prisma.subject.findUnique({where: {code: entry.data.code}});
          if (existing) errors.push('Duplicate subject code');
        }
        const branch = entry.data.branchCode ? await prisma.branch.findUnique({where: {code: entry.data.branchCode}}) : null;
        if (!branch) errors.push('Unknown branchCode');
        const semesterNumber = Number(entry.data.semesterNumber);
        const semesterWhere = Number.isInteger(semesterNumber)
          ? (entry.data.patternCode
            ? { semesterNumber, academicPattern: { patternCode: entry.data.patternCode } }
            : { semesterNumber })
          : null;
        const semester = semesterWhere ? await prisma.semester.findFirst({ where: semesterWhere }) : null;
        if (!semester) errors.push('Unknown semesterNumber');
        preview.push({...entry, errors, action: errors.includes('Duplicate subject code') ? 'MATCH_EXISTING' : 'CREATE', verified: errors.length === 0});
      }
      success(res, {headers: parsed.headers, dryRun: true, canCommit: preview.every(row => row.verified), summary: {total: preview.length, valid: preview.filter(row => row.verified).length, invalid: preview.filter(row => !row.verified).length}, rows: preview});
    } catch (e) { next(e); }
  });

  app.post('/api/academic-imports/subjects/commit', authorize('SUPER_ADMIN'), async (req, res, next) => {
    try {
      if (!Array.isArray(req.body.rows)) throw Object.assign(new Error('Validated preview rows are required'), {status: 400, code: 'INVALID_IMPORT'});
      let created = 0, matched = 0;
      await prisma.$transaction(async tx => {
        for (const entry of req.body.rows) {
          if (!entry.verified) throw Object.assign(new Error(`Row ${entry.rowNumber} was not verified`), {status: 400, code: 'UNVERIFIED_IMPORT_ROW'});
          const data = entry.data;
          const status = data.status || 'DRAFT';
          let subject = await tx.subject.findUnique({where: {code: data.code}});
          if (subject) matched++; else {
            subject = await tx.subject.create({data: {code: data.code, title: data.title, description: data.description || null, isActive: true, status}});
            created++;
          }
          const branch = await tx.branch.findUnique({where: {code: data.branchCode}});
          const semester = await tx.semester.findFirst({
            where: data.patternCode
              ? { semesterNumber: Number(data.semesterNumber), academicPattern: { patternCode: data.patternCode } }
              : { semesterNumber: Number(data.semesterNumber) },
          });
          if (!branch || !semester) throw Object.assign(new Error(`Invalid mapping on row ${entry.rowNumber}`), {status: 400, code: 'INVALID_IMPORT_MAPPING'});
          await tx.subjectOffering.upsert({
            where: {subjectId_branchId_semesterId_divisionGroup: {subjectId: subject.id, branchId: branch.id, semesterId: semester.id, divisionGroup: data.divisionGroup || 'ALL'}},
            update: {alternativeGroup: data.alternativeGroup || null, isActive: true, status},
            create: {subjectId: subject.id, branchId: branch.id, semesterId: semester.id, divisionGroup: data.divisionGroup || 'ALL', alternativeGroup: data.alternativeGroup || null, isActive: true, status},
          });
        }
      });
      audit(req, 'COMMIT', 'AcademicImport', null, {type: 'subjects', created, matched});
      success(res, {created, matched}, 201);
    } catch (e) { next(e); }
  });

  app.post('/api/academic-imports/units/preview', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
    try {
      if (typeof req.body.csv !== 'string') throw Object.assign(new Error('CSV text is required'), {status: 400, code: 'INVALID_CSV'});
      const parsed = parseCsv(req.body.csv);
      const preview = [];
      for (const entry of parsed.rows) {
        const errors = [];
        if (!entry.data.subjectCode) errors.push('Missing subjectCode');
        if (!entry.data.unitNumber) errors.push('Missing unitNumber');
        const unitNumber = Number(entry.data.unitNumber);
        if (!Number.isInteger(unitNumber) || unitNumber < 1) errors.push('Invalid unitNumber');
        if (entry.data.subjectCode) {
          const subject = await prisma.subject.findUnique({where: {code: entry.data.subjectCode}});
          if (!subject) errors.push('Unknown subjectCode');
        }
        preview.push({...entry, errors, action: 'CREATE', verified: errors.length === 0});
      }
      success(res, {headers: parsed.headers, dryRun: true, canCommit: preview.every(row => row.verified), summary: {total: preview.length, valid: preview.filter(row => row.verified).length, invalid: preview.filter(row => !row.verified).length}, rows: preview});
    } catch (e) { next(e); }
  });

  app.post('/api/academic-imports/units/commit', authorize('SUPER_ADMIN'), async (req, res, next) => {
    try {
      if (!Array.isArray(req.body.rows)) throw Object.assign(new Error('Validated preview rows are required'), {status: 400, code: 'INVALID_IMPORT'});
      let created = 0, matched = 0;
      await prisma.$transaction(async tx => {
        for (const entry of req.body.rows) {
          if (!entry.verified) throw Object.assign(new Error(`Row ${entry.rowNumber} was not verified`), {status: 400, code: 'UNVERIFIED_IMPORT_ROW'});
          const data = entry.data;
          const subject = await tx.subject.findUnique({where: {code: data.subjectCode}});
          if (!subject) throw Object.assign(new Error(`Unknown subjectCode on row ${entry.rowNumber}`), {status: 400, code: 'INVALID_IMPORT_MAPPING'});
          const offerings = await tx.subjectOffering.findMany({where: {subjectId: subject.id}});
          if (!offerings.length) throw Object.assign(new Error(`No offering exists for subjectCode on row ${entry.rowNumber}`), {status: 400, code: 'INVALID_IMPORT_MAPPING'});
          for (const offering of offerings) {
            const existing = await tx.unit.findUnique({where: {subjectOfferingId_unitNumber: {subjectOfferingId: offering.id, unitNumber: Number(data.unitNumber)}}});
            if (existing) matched++;
            else {
              await tx.unit.create({data: {subjectOfferingId: offering.id, unitNumber: Number(data.unitNumber), title: data.title || null, description: data.description || null}});
              created++;
            }
          }
        }
      });
      audit(req, 'COMMIT', 'AcademicImport', null, {type: 'units', created, matched});
      success(res, {created, matched}, 201);
    } catch (e) { next(e); }
  });

  // Users
  app.get('/api/users', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
    try { const { page, limit, skip, take } = paginate(req.query); const where = req.user.role === 'SUPER_ADMIN' ? {} : { OR: [{ managedCollegeId: req.user.managedCollegeId }, { studentProfile: { collegeId: req.user.managedCollegeId } }] }; const [rows, total] = await prisma.$transaction([prisma.user.findMany({ where, skip, take, select: { id: true, fullName: true, email: true, mobile: true, role: true, isActive: true, managedCollegeId: true, studentProfile: true } }), prisma.user.count({ where })]); paged(res, rows, total, page, limit); } catch (e) { next(e); }
  });
  app.post('/api/users', authorize('SUPER_ADMIN'), async (req, res, next) => { try { const { hashPassword } = require('./utils/password'); const row = await prisma.user.create({ data: { fullName: req.body.fullName, email: req.body.email?.toLowerCase() || null, mobile: req.body.mobile || null, passwordHash: await hashPassword(req.body.password), role: req.body.role, managedCollegeId: req.body.managedCollegeId || null, isActive: req.body.isActive !== false }, select: { id: true, fullName: true, email: true, mobile: true, role: true, isActive: true, managedCollegeId: true } }); success(res, row, 201); } catch (e) { next(e); } });
  app.get('/api/users/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'STUDENT'), async (req, res, next) => { try { if (req.user.role !== 'SUPER_ADMIN' && req.user.id !== req.params.id) { const target = await prisma.user.findUnique({ where: { id: req.params.id }, include: { studentProfile: true } }); if (!target || (req.user.role === 'COLLEGE_ADMIN' && target.managedCollegeId !== req.user.managedCollegeId && target.studentProfile?.collegeId !== req.user.managedCollegeId)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); } const row = await prisma.user.findUniqueOrThrow({ where: { id: req.params.id }, select: { id: true, fullName: true, email: true, mobile: true, role: true, isActive: true, managedCollegeId: true, studentProfile: true } }); success(res, row); } catch (e) { next(e); } });
  app.put('/api/users/:id/status', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => { try { const target = await prisma.user.findUnique({ where: { id: req.params.id }, include: { studentProfile: true } }); if (!target) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } }); if (req.user.role === 'COLLEGE_ADMIN' && target.managedCollegeId !== req.user.managedCollegeId && target.studentProfile?.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); success(res, await prisma.user.update({ where: { id: req.params.id }, data: { isActive: Boolean(req.body.isActive) }, select: { id: true, isActive: true } })); } catch (e) { next(e); } });

// Study materials and private file storage
const uploadRoot = path.resolve(process.env.FILE_STORAGE_PATH || path.join(__dirname, '..', 'uploads'));
fs.mkdirSync(uploadRoot, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadRoot),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: Number(process.env.MAX_FILE_SIZE_BYTES || 20 * 1024 * 1024), files: 5 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    cb(null, allowed.includes(file.mimetype));
  },
});

async function canViewMaterial(req, material) {
  if (req.user.role === 'SUPER_ADMIN') return true;
  if (req.user.role === 'COLLEGE_ADMIN') return !material.collegeId || material.collegeId === req.user.managedCollegeId;
  if (material.status !== 'PUBLISHED') return false;
  if (material.collegeId && material.collegeId !== req.user.studentProfile?.collegeId) return false;
  if (material.isPremium) {
    const entitlement = await prisma.premiumEntitlement.findFirst({
      where: {
        userId: req.user.id,
        isActive: true,
        startsAt: { lte: new Date() },
        expiresAt: { gt: new Date() },
        collegeId: req.user.studentProfile?.collegeId,
        package: {
          isActive: true,
          OR: [{ subjectOfferingId: null }, { subjectOfferingId: material.subjectOfferingId }],
        },
      },
      orderBy: { expiresAt: 'desc' },
    });
    if (!entitlement) return false;
  }
  if (!material.subjectOfferingId) return true;
  const offering = await prisma.subjectOffering.findUnique({
    where: { id: material.subjectOfferingId },
    include: { branch: true, semester: true, subject: true },
  });
  if (
    !offering ||
    !offering.isActive ||
    offering.status !== 'PUBLISHED' ||
    !offering.subject.isActive ||
    offering.subject.status !== 'PUBLISHED'
  ) return false;
  const enrollment = await prisma.academicEnrollment.findFirst({
    where: {
      studentProfile: {
        userId: req.user.id,
        collegeId: req.user.studentProfile?.collegeId,
      },
      collegeBranch: {
        collegeId: req.user.studentProfile?.collegeId,
        isActive: true,
        college: { isActive: true },
      },
      semester: { academicPattern: { isActive: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (!enrollment) return false;
  const assignment = await prisma.collegeAcademicPattern.findUnique({
    where: {
      collegeId_academicYear: {
        collegeId: req.user.studentProfile?.collegeId,
        academicYear: enrollment.academicYear,
      },
    },
  });
  if (
    !assignment?.isActive ||
    assignment.academicPatternId !== offering.semester.academicPatternId
  ) return false;
  if (enrollment.collegeBranchId && enrollment.semesterId) {
    const collegeBranch = await prisma.collegeBranch.findUnique({ where: { id: enrollment.collegeBranchId } });
    if (!collegeBranch || collegeBranch.collegeId !== req.user.studentProfile?.collegeId) return false;
    if (collegeBranch.branchId !== offering.branchId || enrollment.semesterId !== offering.semesterId) return false;
  }
  const division = enrollment.divisionId
    ? await prisma.division.findUnique({ where: { id: enrollment.divisionId } })
    : null;
  if (division && (division.collegeBranchId !== enrollment.collegeBranchId || division.academicYear !== enrollment.academicYear)) return false;
  if (offering.divisionGroup !== 'ALL' && offering.divisionGroup !== division?.name) return false;
  const excludedOverride = await prisma.collegeSubjectOverride.findFirst({
    where: {
      collegeId: req.user.studentProfile?.collegeId,
      sharedOfferingId: offering.id,
      status: { in: ['HIDDEN', 'EXCLUDED'] },
    },
  });
  if (excludedOverride) return false;
  return true;
}

app.get('/api/materials', async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'SUPER_ADMIN' ? {} : req.user.role === 'COLLEGE_ADMIN'
      ? { OR: [{ collegeId: null }, { collegeId: req.user.managedCollegeId }] }
      : { OR: [{ collegeId: null }, { collegeId: req.user.studentProfile?.collegeId }] };
    if (req.query.status && req.user.role !== 'STUDENT') where.status = req.query.status;
    if (req.query.category) where.category = req.query.category;
    if (req.query.unitId) where.unitId = req.query.unitId;

    if (req.user.role === 'STUDENT') {
      where.status = 'PUBLISHED';
      const enrollment = await prisma.academicEnrollment.findFirst({
        where: {
          studentProfile: {
            userId: req.user.id,
            collegeId: req.user.studentProfile?.collegeId,
          },
          collegeBranch: {
            collegeId: req.user.studentProfile?.collegeId,
            isActive: true,
            college: { isActive: true },
          },
          semester: { academicPattern: { isActive: true } },
        },
        orderBy: { createdAt: 'desc' },
        include: { collegeBranch: true, semester: true, division: true },
      });
      if (!enrollment) return paged(res, [], 0, page, limit);
      const assignment = await prisma.collegeAcademicPattern.findUnique({
        where: {
          collegeId_academicYear: {
            collegeId: enrollment.collegeBranch.collegeId,
            academicYear: enrollment.academicYear,
          },
        },
      });
      if (!assignment?.isActive || assignment.academicPatternId !== enrollment.semester.academicPatternId) {
        return paged(res, [], 0, page, limit);
      }

      const divisionName = enrollment.division?.name;
      if (
        enrollment.division &&
        (enrollment.division.collegeBranchId !== enrollment.collegeBranchId ||
          enrollment.division.academicYear !== enrollment.academicYear)
      ) return paged(res, [], 0, page, limit);

      const [offerings, overrides] = await Promise.all([
        prisma.subjectOffering.findMany({
          where: {
            branchId: enrollment.collegeBranch.branchId,
            semesterId: enrollment.semesterId,
            isActive: true,
            status: 'PUBLISHED',
            subject: { isActive: true, status: 'PUBLISHED' },
            OR: [{ divisionGroup: 'ALL' }, ...(divisionName ? [{ divisionGroup: divisionName }] : [])],
          },
          select: { id: true },
        }),
        prisma.collegeSubjectOverride.findMany({
          where: { collegeId: enrollment.collegeBranch.collegeId },
          select: { sharedOfferingId: true, replacementOfferingId: true, status: true },
        }),
      ]);
      const hiddenOfferingIds = new Set(
        overrides
          .filter(row => ['HIDDEN', 'EXCLUDED'].includes(row.status))
          .map(row => row.sharedOfferingId),
      );
      const visibleOfferingIds = offerings
        .filter(row => !hiddenOfferingIds.has(row.id))
        .map(row => row.id);
      const replacementIds = overrides
        .filter(row => row.status === 'REPLACED' && row.replacementOfferingId)
        .map(row => row.replacementOfferingId);
      if (replacementIds.length) {
        const replacements = await prisma.subjectOffering.findMany({
          where: {
            id: { in: replacementIds },
            branchId: enrollment.collegeBranch.branchId,
            semesterId: enrollment.semesterId,
            isActive: true,
            status: 'PUBLISHED',
            subject: { isActive: true, status: 'PUBLISHED' },
            OR: [{ divisionGroup: 'ALL' }, ...(divisionName ? [{ divisionGroup: divisionName }] : [])],
          },
          select: { id: true },
        });
        visibleOfferingIds.push(...replacements.map(row => row.id));
      }
      const selectedOfferingId = req.query.subjectOfferingId;
      if (selectedOfferingId && !visibleOfferingIds.includes(selectedOfferingId)) {
        return paged(res, [], 0, page, limit);
      }
      where.subjectOfferingId = selectedOfferingId
        ? selectedOfferingId
        : { in: [...new Set(visibleOfferingIds)] };

      const entitlements = await prisma.premiumEntitlement.findMany({
        where: {
          userId: req.user.id,
          collegeId: enrollment.collegeBranch.collegeId,
          isActive: true,
          startsAt: { lte: new Date() },
          expiresAt: { gt: new Date() },
          package: { isActive: true },
        },
        include: { package: { select: { subjectOfferingId: true } } },
      });
      const hasCollegeWideEntitlement = entitlements.some(row => !row.package.subjectOfferingId);
      const entitledOfferingIds = new Set(
        entitlements
          .map(row => row.package.subjectOfferingId)
          .filter(id => id && visibleOfferingIds.includes(id)),
      );
      const [rows, total] = await prisma.$transaction([
        prisma.material.findMany({
          where,
          skip,
          take,
          include: { files: true, unit: true, subjectOffering: { include: { subject: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.material.count({ where }),
      ]);
      const studentRows = rows.map(row => {
        const hasAccess = !row.isPremium || hasCollegeWideEntitlement || entitledOfferingIds.has(row.subjectOfferingId);
        return {
          ...row,
          hasAccess,
          locked: !hasAccess,
          files: hasAccess ? row.files : [],
        };
      });
      return paged(res, studentRows, total, page, limit);
    } else if (req.query.subjectOfferingId) {
      where.subjectOfferingId = req.query.subjectOfferingId;
    }

    const [rows, total] = await prisma.$transaction([prisma.material.findMany({ where, skip, take, include: { files: true, unit: true, subjectOffering: { include: { subject: true } } }, orderBy: { createdAt: 'desc' } }), prisma.material.count({ where })]);
    paged(res, rows, total, page, limit);
  } catch (e) { next(e); }
});
app.post('/api/materials', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    if (req.user.role === 'COLLEGE_ADMIN' && req.body.collegeId && req.body.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    if (req.body.unitId) {
      const unit = await prisma.unit.findUnique({ where: { id: req.body.unitId } });
      if (!unit || unit.subjectOfferingId !== req.body.subjectOfferingId) throw Object.assign(new Error('Unit must belong to the material subject offering'), { status: 400, code: 'INVALID_UNIT' });
    }
    const row = await prisma.material.create({ data: { title: req.body.title, description: req.body.description, category: req.body.category, isPremium: req.body.isPremium === true, status: req.body.status || 'DRAFT', subjectOfferingId: req.body.subjectOfferingId, unitId: req.body.unitId || null, uploadedById: req.user.id, collegeId: req.body.collegeId || null, publishedAt: req.body.status === 'PUBLISHED' ? new Date() : null } });
    audit(req, 'CREATE', 'Material', row.id);
    success(res, row, 201);
  } catch (e) { next(e); }
});
app.get('/api/materials/:id', async (req, res, next) => { try { const row = await prisma.material.findUniqueOrThrow({ where: { id: req.params.id }, include: { files: true, unit: true, subjectOffering: { include: { subject: true } } } }); if (!await canViewMaterial(req, row)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); success(res, row); } catch (e) { next(e); } });
app.put('/api/materials/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.material.findUniqueOrThrow({ where: { id: req.params.id } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    const data = {};
    for (const field of ['title', 'description', 'category', 'unitId', 'subjectOfferingId']) {
      if (req.body[field] !== undefined) data[field] = req.body[field];
    }
    if (req.body.isPremium !== undefined) data.isPremium = req.body.isPremium === true;
    if (req.body.status !== undefined) {
      data.status = req.body.status;
      data.publishedAt = req.body.status === 'PUBLISHED' ? (existing.publishedAt || new Date()) : null;
    }
    if (req.user.role === 'SUPER_ADMIN' && req.body.collegeId !== undefined) data.collegeId = req.body.collegeId || null;
    const row = await prisma.material.update({ where: { id: req.params.id }, data });
    audit(req, 'UPDATE', 'Material', row.id, data);
    success(res, row);
  } catch (e) { next(e); }
});

app.post('/api/materials/:id/files', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), (req, res, next) => {
  upload.array('files', 5)(req, res, err => {
    if (err) return res.status(400).json({ success: false, error: { code: 'INVALID_FILE', message: err.message || 'File upload failed' } });
    next();
  });
}, async (req, res, next) => {
  try {
    const material = await prisma.material.findUniqueOrThrow({ where: { id: req.params.id } });
    if (req.user.role === 'COLLEGE_ADMIN' && material.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    if (!req.files?.length) throw Object.assign(new Error('At least one supported file is required'), { status: 400, code: 'INVALID_FILE' });
    const rows = [];
    for (const file of req.files) {
      const buffer = fs.readFileSync(file.path);
      const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
      let record;
      if (process.env.FIREBASE_STORAGE_BUCKET) {
        const stored = await firebaseStorage.uploadFile({ materialId: material.id, originalName: file.originalname, mimeType: file.mimetype, buffer, metadata: { uploadedById: req.user.id } });
        record = await prisma.materialFile.create({ data: { materialId: material.id, originalName: path.basename(file.originalname), storageKey: stored.objectPath, storageProvider: 'FIREBASE_STORAGE', bucket: stored.bucket, objectPath: stored.objectPath, uploadedById: req.user.id, mimeType: file.mimetype, sizeBytes: BigInt(file.size), checksum } });
        fs.unlinkSync(file.path);
      } else {
        record = await prisma.materialFile.create({ data: { materialId: material.id, originalName: path.basename(file.originalname), storageKey: path.basename(file.path), storageProvider: 'LOCAL', uploadedById: req.user.id, mimeType: file.mimetype, sizeBytes: BigInt(file.size), checksum } });
      }
      rows.push({
  ...record,
  sizeBytes: record.sizeBytes.toString(),
});
    }
    success(res, rows, 201);
  } catch (e) { next(e); }
});

async function findAuthorizedFile(req, res) {
  const file = await prisma.materialFile.findUnique({ where: { id: req.params.id }, include: { material: true } });
  if (!file) { res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }); return null; }
  if (!await canViewMaterial(req, file.material)) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); return null; }
  if (file.storageProvider === 'FIREBASE_STORAGE') {
    const exists = await firebaseStorage.fileExists({ bucket: file.bucket, objectPath: file.objectPath || file.storageKey });
    if (!exists) { res.status(404).json({ success: false, error: { code: 'FILE_MISSING', message: 'Stored file is unavailable' } }); return null; }
    return { file, cloud: true };
  }
  const filePath = path.join(uploadRoot, file.storageKey);
  if (!fs.existsSync(filePath)) { res.status(404).json({ success: false, error: { code: 'FILE_MISSING', message: 'Stored file is unavailable' } }); return null; }
  return { file, filePath };
}
app.get('/api/files/:id/view', async (req, res, next) => { try { const result = await findAuthorizedFile(req, res); if (!result) return; if (result.cloud) { const url = await firebaseStorage.getAuthorizedDownload({ bucket: result.file.bucket, objectPath: result.file.objectPath || result.file.storageKey, originalName: result.file.originalName }); return res.redirect(302, url); } res.setHeader('Content-Type', result.file.mimeType); res.setHeader('X-Content-Type-Options', 'nosniff'); res.sendFile(result.filePath); } catch (e) { next(e); } });
app.get('/api/files/:id/download', async (req, res, next) => { try { const result = await findAuthorizedFile(req, res); if (!result) return; if (result.file.material.isPremium) return res.status(403).json({ success: false, error: { code: 'PREMIUM_DOWNLOAD_DISABLED', message: 'Premium resources cannot be downloaded or shared' } }); if (result.cloud) { const url = await firebaseStorage.getAuthorizedDownload({ bucket: result.file.bucket, objectPath: result.file.objectPath || result.file.storageKey, originalName: result.file.originalName }); return res.redirect(302, url); } res.download(result.filePath, result.file.originalName); } catch (e) { next(e); } });
app.delete('/api/files/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const file = await prisma.materialFile.findUnique({ where: { id: req.params.id }, include: { material: true } });
    if (!file) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } });
    if (req.user.role === 'COLLEGE_ADMIN' && file.material.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    if (file.storageProvider === 'FIREBASE_STORAGE') await firebaseStorage.deleteFile({ bucket: file.bucket, objectPath: file.objectPath || file.storageKey });
    else {
      const localPath = path.join(uploadRoot, file.storageKey);
      if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
    }
    await prisma.materialFile.delete({ where: { id: file.id } });
    success(res, { deleted: true });
  } catch (e) { next(e); }
});

// Announcements and events
app.get('/api/announcements', async (req, res, next) => {
try { const { page, limit, skip, take } = paginate(req.query); const where = req.user.role === 'SUPER_ADMIN' ? {} : req.user.role === 'COLLEGE_ADMIN' ? { OR: [{ collegeId: null }, { collegeId: req.user.managedCollegeId }] } : { AND: [{ OR: [{ collegeId: null }, { collegeId: req.user.studentProfile?.collegeId }] }, { status: 'PUBLISHED' }, { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] }; const [rows, total] = await prisma.$transaction([prisma.announcement.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }), prisma.announcement.count({ where })]); paged(res, rows, total, page, limit); } catch (e) { next(e); }
});
app.post('/api/announcements', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => { try { if (req.user.role === 'COLLEGE_ADMIN' && req.body.collegeId && req.body.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } }); const row = await prisma.announcement.create({ data: { title: req.body.title, description: req.body.description, status: req.body.status || 'DRAFT', collegeId: req.body.collegeId || null, createdById: req.user.id, publishedAt: req.body.status === 'PUBLISHED' ? new Date() : null, expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null } }); success(res, row, 201); } catch (e) { next(e); } });
app.put('/api/announcements/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.announcement.findUniqueOrThrow({ where: { id: req.params.id } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    const data = {};
    for (const field of ['title', 'description', 'status']) {
      if (req.body[field] !== undefined) data[field] = req.body[field];
    }
    if (req.user.role === 'SUPER_ADMIN' && req.body.collegeId !== undefined) data.collegeId = req.body.collegeId || null;
    if (req.body.expiresAt !== undefined) data.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
    if (req.body.status === 'PUBLISHED' && existing.status !== 'PUBLISHED') data.publishedAt = new Date();
    success(res, await prisma.announcement.update({ where: { id: req.params.id }, data }));
  } catch (e) { next(e); }
});
app.delete('/api/announcements/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => { try { const existing = await prisma.announcement.findUniqueOrThrow({ where: { id: req.params.id } }); if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); await prisma.announcement.delete({ where: { id: req.params.id } }); res.status(204).send(); } catch (e) { next(e); } });
app.get('/api/events', async (req, res, next) => {
try { const { page, limit, skip, take } = paginate(req.query); const where = req.user.role === 'SUPER_ADMIN' ? {} : req.user.role === 'COLLEGE_ADMIN' ? { OR: [{ collegeId: null }, { collegeId: req.user.managedCollegeId }] } : { OR: [{ collegeId: null }, { collegeId: req.user.studentProfile?.collegeId }], isPublished: true }; const [rows, total] = await prisma.$transaction([prisma.academicEvent.findMany({ where, skip, take, orderBy: { startDate: 'asc' } }), prisma.academicEvent.count({ where })]); paged(res, rows, total, page, limit); } catch (e) { next(e); }
});
app.post('/api/events', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => { try { if (req.user.role === 'COLLEGE_ADMIN' && req.body.collegeId && req.body.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } }); const row = await prisma.academicEvent.create({ data: { title: req.body.title, description: req.body.description, eventType: req.body.eventType || 'OTHER', collegeId: req.body.collegeId || null, createdById: req.user.id, startDate: new Date(req.body.startDate), endDate: req.body.endDate ? new Date(req.body.endDate) : null, venue: req.body.venue, isPublished: req.body.isPublished === true } }); success(res, row, 201); } catch (e) { next(e); } });
app.put('/api/events/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.academicEvent.findUniqueOrThrow({ where: { id: req.params.id } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    const data = {};
    for (const field of ['title', 'description', 'eventType', 'venue']) {
      if (req.body[field] !== undefined) data[field] = req.body[field];
    }
    if (req.body.isPublished !== undefined) data.isPublished = Boolean(req.body.isPublished);
    if (req.user.role === 'SUPER_ADMIN' && req.body.collegeId !== undefined) data.collegeId = req.body.collegeId || null;
    if (req.body.startDate) data.startDate = new Date(req.body.startDate);
    if (req.body.endDate !== undefined) data.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    success(res, await prisma.academicEvent.update({ where: { id: req.params.id }, data }));
  } catch (e) { next(e); }
});
app.delete('/api/events/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => { try { const existing = await prisma.academicEvent.findUniqueOrThrow({ where: { id: req.params.id } }); if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }); await prisma.academicEvent.delete({ where: { id: req.params.id } }); res.status(204).send(); } catch (e) { next(e); } });

// Notifications
app.get('/api/notifications', async (req, res, next) => { try { const { page, limit, skip, take } = paginate(req.query); const where = { userId: req.user.id, ...(req.query.unread === 'true' ? { isRead: false } : {}) }; const [rows, total] = await prisma.$transaction([prisma.notificationRecipient.findMany({ where, skip, take, include: { notification: true }, orderBy: { createdAt: 'desc' } }), prisma.notificationRecipient.count({ where })]); paged(res, rows, total, page, limit); } catch (e) { next(e); } });
app.post('/api/notifications', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    let userIds = Array.isArray(req.body.userIds) ? [...new Set(req.body.userIds)].filter(Boolean) : [];
    if (req.body.audience === 'college') {
      const collegeId = req.user.role === 'COLLEGE_ADMIN' ? req.user.managedCollegeId : req.body.collegeId;
      if (!collegeId) throw Object.assign(new Error('A collegeId is required for college audience'), { status: 400, code: 'VALIDATION_ERROR' });
      if (req.user.role === 'COLLEGE_ADMIN' && collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Notification audience must remain within your college' } });
      const users = await prisma.user.findMany({ where: { isActive: true, OR: [{ managedCollegeId: collegeId }, { studentProfile: { collegeId } }] }, select: { id: true } });
      userIds = users.map(user => user.id);
    } else if (req.body.audience === 'all') {
      if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'All-user notifications require super administrator access' } });
      const users = await prisma.user.findMany({ where: { isActive: true }, select: { id: true } });
      userIds = users.map(user => user.id);
    }
    if (!req.body.title || !req.body.message) throw Object.assign(new Error('Title and message are required'), { status: 400, code: 'VALIDATION_ERROR' });
    if (req.user.role === 'COLLEGE_ADMIN') {
      const users = await prisma.user.findMany({ where: { id: { in: userIds }, OR: [{ managedCollegeId: req.user.managedCollegeId }, { studentProfile: { collegeId: req.user.managedCollegeId } }] }, select: { id: true } });
      if (users.length !== userIds.length) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Notification recipients must belong to your college' } });
    }
    const row = await prisma.notification.create({ data: { title: req.body.title, message: req.body.message, type: req.body.type || 'GENERAL', sentById: req.user.id, recipients: { create: userIds.map(userId => ({ userId })) } }, include: { recipients: true } });

    for (const recipient of row.recipients) {
      const devices = await prisma.deviceRegistration.findMany({ where: { userId: recipient.userId, isActive: true }, select: { token: true } });
      const tokens = devices.map(device => device.token);
      if (!tokens.length) continue;
      try {
        const result = await firebaseMessaging.sendToTokens(tokens, { title: row.title, message: row.message, type: row.type, notificationId: row.id });
        await prisma.notificationRecipient.update({ where: { id: recipient.id }, data: result.successCount > 0
          ? { deliveryStatus: 'ACCEPTED', acceptedAt: new Date(), deliveryError: null }
          : { deliveryStatus: 'FAILED', deliveryError: `FCM failureCount=${result.failureCount}` } });
        if (result.invalidTokens.length) await prisma.deviceRegistration.updateMany({ where: { token: { in: result.invalidTokens } }, data: { isActive: false } });
      } catch (sendError) {
        await prisma.notificationRecipient.update({ where: { id: recipient.id }, data: { deliveryStatus: 'FAILED', deliveryError: sendError.message } });
      }
    }
    success(res, await prisma.notification.findUnique({ where: { id: row.id }, include: { recipients: true } }), 201);
  } catch (e) { next(e); }
});
app.post('/api/device-tokens', async (req, res, next) => {
  try {
    if (!req.body.token) throw Object.assign(new Error('Device token is required'), { status: 400, code: 'VALIDATION_ERROR' });
    const platform = ['ANDROID', 'IOS', 'WEB'].includes(req.body.platform) ? req.body.platform : 'ANDROID';
    const row = await prisma.deviceRegistration.upsert({ where: { token: req.body.token }, update: { userId: req.user.id, platform, isActive: true, lastSeenAt: new Date() }, create: { userId: req.user.id, token: req.body.token, platform } });
    success(res, { registered: true, id: row.id });
  } catch (e) { next(e); }
});
app.delete('/api/device-tokens/:token', async (req, res, next) => {
  try {
    const result = await prisma.deviceRegistration.updateMany({ where: { token: req.params.token, userId: req.user.id }, data: { isActive: false } });
    success(res, { unregistered: result.count > 0 });
  } catch (e) { next(e); }
});
app.put('/api/notifications/:id/read', async (req, res, next) => { try { const row = await prisma.notificationRecipient.updateMany({ where: { notificationId: req.params.id, userId: req.user.id }, data: { isRead: true, readAt: new Date() } }); success(res, { updated: row.count }); } catch (e) { next(e); } });
app.put('/api/notifications/read-all', async (req, res, next) => { try { const row = await prisma.notificationRecipient.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true, readAt: new Date() } }); success(res, { updated: row.count }); } catch (e) { next(e); } });

app.get('/api/sent-notifications', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'COLLEGE_ADMIN'
      ? {
          OR: [
            { sentById: req.user.id },
            { recipients: { some: { user: { OR: [{ managedCollegeId: req.user.managedCollegeId }, { studentProfile: { collegeId: req.user.managedCollegeId } }] } } } },
          ],
        }
      : {};
    const [rows, total] = await prisma.$transaction([
      prisma.notification.findMany({
        where,
        skip,
        take,
        include: {
          sentBy: { select: { id: true, fullName: true, role: true } },
          recipients: { select: { id: true, deliveryStatus: true, isRead: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (e) { next(e); }
});

app.get('/api/audit-logs', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'COLLEGE_ADMIN' ? { collegeId: req.user.managedCollegeId } : {};
    if (req.query.entityType) where.entityType = req.query.entityType;
    if (req.query.action) where.action = req.query.action;
    const [rows, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        skip,
        take,
        include: {
          actor: { select: { id: true, fullName: true, role: true } },
          college: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (e) { next(e); }
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;