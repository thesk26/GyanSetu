const express = require('express');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/authMiddleware');
const { success, paged, paginate } = require('../utils/http');

const router = express.Router();
router.use(authenticate);

function auditPayment(req, action, entityType, entityId, collegeId, metadata) {
  prisma.auditLog.create({
    data: {
      actorId: req.user.id,
      collegeId: collegeId || req.user.managedCollegeId || req.user.studentProfile?.collegeId || null,
      action,
      entityType,
      entityId,
      metadata,
    },
  }).catch(() => {});
}

router.get('/packages', async (req, res, next) => {
  try {
    const where = req.user.role === 'SUPER_ADMIN'
      ? {}
      : req.user.role === 'COLLEGE_ADMIN'
        ? { OR: [{ collegeId: null }, { collegeId: req.user.managedCollegeId }] }
        : { isActive: true, OR: [{ collegeId: null }, { collegeId: req.user.studentProfile?.collegeId }] };

    if (req.query.subjectOfferingId) {
      const offeringFilter = {
        OR: [
          { subjectOfferingId: null },
          { subjectOfferingId: String(req.query.subjectOfferingId) },
        ],
      };
      where.AND = [...(where.AND || []), offeringFilter];
    }

    const rows = await prisma.premiumPackage.findMany({
      where,
      include: {
        college: { select: { id: true, name: true, code: true } },
        subjectOffering: { include: { subject: { select: { id: true, code: true, title: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    success(res, rows);
  } catch (error) { next(error); }
});

router.post('/packages', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    if (req.user.role === 'COLLEGE_ADMIN' && req.body.collegeId && req.body.collegeId !== req.user.managedCollegeId) {
      return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    }
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Package name is required' } });
    }
    const amountPaise = Number(req.body.amountPaise);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'amountPaise must be a positive integer' } });
    }
    const collegeId = req.body.collegeId || (req.user.role === 'COLLEGE_ADMIN' ? req.user.managedCollegeId : null);
    if (req.body.subjectOfferingId) {
      const offering = await prisma.subjectOffering.findUnique({ where: { id: req.body.subjectOfferingId } });
      if (!offering) return res.status(400).json({ success: false, error: { code: 'INVALID_OFFERING', message: 'Referenced subject offering does not exist' } });
    }
    const row = await prisma.premiumPackage.create({
      data: {
        name,
        description: req.body.description || null,
        collegeId,
        subjectOfferingId: req.body.subjectOfferingId || null,
        amountPaise,
        currency: 'INR',
        durationDays: Number.isInteger(Number(req.body.durationDays)) && Number(req.body.durationDays) > 0 ? Number(req.body.durationDays) : 365,
        isActive: req.body.isActive !== false,
      },
    });
    auditPayment(req, 'CREATE', 'PremiumPackage', row.id, row.collegeId, { name: row.name, amountPaise: row.amountPaise });
    success(res, row, 201);
  } catch (error) { next(error); }
});

router.put('/packages/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.premiumPackage.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Premium package not found' } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId !== req.user.managedCollegeId) {
      return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    }
    const data = {};
    if (req.body.name !== undefined) data.name = String(req.body.name).trim();
    if (req.body.description !== undefined) data.description = req.body.description || null;
    if (req.body.amountPaise !== undefined) {
      const amountPaise = Number(req.body.amountPaise);
      if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'amountPaise must be a positive integer' } });
      }
      data.amountPaise = amountPaise;
    }
    if (req.body.durationDays !== undefined) {
      const durationDays = Number(req.body.durationDays);
      if (!Number.isInteger(durationDays) || durationDays <= 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'durationDays must be a positive integer' } });
      }
      data.durationDays = durationDays;
    }
    if (req.body.isActive !== undefined) data.isActive = Boolean(req.body.isActive);
    const row = await prisma.premiumPackage.update({ where: { id: existing.id }, data });
    auditPayment(req, 'UPDATE', 'PremiumPackage', row.id, row.collegeId, data);
    success(res, row);
  } catch (error) { next(error); }
});

router.get('/my-entitlements', authorize('STUDENT'), async (req, res, next) => {
  try {
    const now = new Date();
    const rows = await prisma.premiumEntitlement.findMany({
      where: {
        userId: req.user.id,
        isActive: true,
        startsAt: { lte: now },
        expiresAt: { gt: now },
      },
      include: {
        package: {
          select: {
            id: true,
            name: true,
            description: true,
            subjectOfferingId: true,
            collegeId: true,
            amountPaise: true,
            currency: true,
            durationDays: true,
          },
        },
        payment: {
          select: { id: true, gatewayPaymentId: true, status: true, paidAt: true, amountPaise: true, currency: true },
        },
      },
      orderBy: { expiresAt: 'desc' },
    });
    success(res, rows);
  } catch (error) { next(error); }
});

router.post('/orders', authorize('STUDENT'), async (req, res, next) => {
  try {
    const packageRow = await prisma.premiumPackage.findUnique({ where: { id: String(req.body.packageId || '') } });
    if (!packageRow || !packageRow.isActive) {
      throw Object.assign(new Error('Premium package is unavailable'), { status: 404, code: 'NOT_FOUND' });
    }
    const collegeId = req.user.studentProfile?.collegeId;
    if (!collegeId || (packageRow.collegeId && packageRow.collegeId !== collegeId)) {
      return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Package is not available for this college' } });
    }

    const activeEntitlement = await prisma.premiumEntitlement.findFirst({
      where: {
        userId: req.user.id,
        collegeId,
        isActive: true,
        startsAt: { lte: new Date() },
        expiresAt: { gt: new Date() },
        package: {
          isActive: true,
          OR: packageRow.subjectOfferingId
            ? [{ id: packageRow.id }, { subjectOfferingId: null }, { subjectOfferingId: packageRow.subjectOfferingId }]
            : [{ id: packageRow.id }, { subjectOfferingId: null }],
        },
      },
    });
    if (activeEntitlement) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_ENTITLED', message: 'You already have active premium access for this content.' },
      });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw Object.assign(new Error('Razorpay credentials are not configured'), { status: 503, code: 'PAYMENT_NOT_CONFIGURED' });
    }

    const receipt = `gs_${req.user.id}_${Date.now()}`.slice(0, 40);
    const razorpayResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: packageRow.amountPaise,
        currency: packageRow.currency || 'INR',
        receipt,
        notes: {
          packageId: packageRow.id,
          userId: req.user.id,
          collegeId,
        },
      }),
    });
    const gatewayOrder = await razorpayResponse.json();
    if (!razorpayResponse.ok) {
      throw Object.assign(new Error(gatewayOrder.error?.description || 'Unable to create payment order'), {
        status: 502,
        code: 'PAYMENT_GATEWAY_ERROR',
      });
    }

    const order = await prisma.paymentOrder.create({
      data: {
        userId: req.user.id,
        collegeId,
        packageId: packageRow.id,
        gateway: 'RAZORPAY',
        gatewayOrderId: gatewayOrder.id,
        gatewayReceipt: receipt,
        amountPaise: packageRow.amountPaise,
        currency: packageRow.currency || 'INR',
        status: 'CREATED',
      },
    });
    auditPayment(req, 'PAYMENT_ORDER_CREATED', 'PaymentOrder', order.id, collegeId, {
      packageId: packageRow.id,
      amountPaise: order.amountPaise,
      gatewayOrderId: order.gatewayOrderId,
    });
    success(res, {
      orderId: order.gatewayOrderId,
      amountPaise: order.amountPaise,
      currency: order.currency,
      keyId,
      receipt,
      packageName: packageRow.name,
      packageDescription: packageRow.description || 'GyanSetu Premium Access',
    }, 201);
  } catch (error) { next(error); }
});

router.post('/verify', authorize('STUDENT'), async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Payment verification fields are required' },
      });
    }
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(503).json({
        success: false,
        error: { code: 'PAYMENT_NOT_CONFIGURED', message: 'Razorpay credentials are not configured' },
      });
    }

    const order = await prisma.paymentOrder.findUnique({
      where: { gatewayOrderId: String(razorpay_order_id) },
      include: { package: true },
    });
    if (!order || order.userId !== req.user.id) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Payment order not found' } });
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const providedStr = String(razorpay_signature).trim();
    if (!/^[a-f0-9]+$/i.test(providedStr)) {
      auditPayment(req, 'PAYMENT_SIGNATURE_REJECTED', 'PaymentOrder', order.id, order.collegeId, { reason: 'non_hex' });
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Payment signature verification failed' },
      });
    }
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const providedBuf = Buffer.from(providedStr, 'hex');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      auditPayment(req, 'PAYMENT_SIGNATURE_REJECTED', 'PaymentOrder', order.id, order.collegeId, { reason: 'mismatch' });
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Payment signature verification failed' },
      });
    }

    const result = await prisma.$transaction(async tx => {
      const existingByPayment = await tx.payment.findUnique({
        where: { gatewayPaymentId: String(razorpay_payment_id) },
        include: { entitlement: true },
      });
      if (existingByPayment) {
        if (existingByPayment.orderId !== order.id) {
          throw Object.assign(new Error('Payment ID does not belong to this order'), {
            status: 409,
            code: 'PAYMENT_ORDER_MISMATCH',
          });
        }
        return { payment: existingByPayment, entitlement: existingByPayment.entitlement, duplicate: true };
      }
      const existingByOrder = await tx.payment.findUnique({
        where: { orderId: order.id },
        include: { entitlement: true },
      });
      if (existingByOrder) {
        return { payment: existingByOrder, entitlement: existingByOrder.entitlement, duplicate: true };
      }

      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          collegeId: order.collegeId,
          packageId: order.packageId,
          gateway: 'RAZORPAY',
          gatewayPaymentId: String(razorpay_payment_id),
          gatewaySignature: providedStr,
          amountPaise: order.amountPaise,
          currency: order.currency,
          status: 'CAPTURED',
          paidAt: new Date(),
        },
      });
      await tx.paymentOrder.update({ where: { id: order.id }, data: { status: 'CAPTURED' } });
      const entitlement = await tx.premiumEntitlement.create({
        data: {
          userId: order.userId,
          collegeId: order.collegeId,
          packageId: order.packageId,
          paymentId: payment.id,
          startsAt: new Date(),
          expiresAt: new Date(Date.now() + order.package.durationDays * 24 * 60 * 60 * 1000),
          isActive: true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: order.userId,
          collegeId: order.collegeId,
          action: 'PAYMENT_VERIFIED',
          entityType: 'Payment',
          entityId: payment.id,
        },
      });
      return { payment, entitlement, duplicate: false };
    });

    success(res, {
      verified: true,
      duplicate: result.duplicate,
      paymentId: result.payment.id,
      entitlementId: result.entitlement?.id || null,
      expiresAt: result.entitlement?.expiresAt || null,
    });
  } catch (error) { next(error); }
});

router.get('/admin/orders', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'COLLEGE_ADMIN' ? { collegeId: req.user.managedCollegeId } : {};
    if (req.query.status) where.status = req.query.status;
    const [rows, total] = await prisma.$transaction([
      prisma.paymentOrder.findMany({
        where,
        skip,
        take,
        include: {
          user: { select: { id: true, fullName: true, email: true, mobile: true } },
          college: { select: { id: true, name: true, code: true } },
          package: { select: { id: true, name: true } },
          payment: { select: { id: true, gatewayPaymentId: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.paymentOrder.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (error) { next(error); }
});

router.get('/admin/payments', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'COLLEGE_ADMIN' ? { collegeId: req.user.managedCollegeId } : {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.collegeId) {
      if (req.user.role === 'COLLEGE_ADMIN' && req.query.collegeId !== req.user.managedCollegeId) {
        return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
      }
      where.collegeId = req.query.collegeId;
    }
    if (req.query.search) {
      where.OR = [
        { gatewayPaymentId: { contains: req.query.search, mode: 'insensitive' } },
        { order: { gatewayOrderId: { contains: req.query.search, mode: 'insensitive' } } },
        { user: { fullName: { contains: req.query.search, mode: 'insensitive' } } },
      ];
    }
    const [rows, total] = await prisma.$transaction([
      prisma.payment.findMany({
        where,
        skip,
        take,
        include: {
          user: { include: { studentProfile: true } },
          college: true,
          refund: true,
          order: { include: { package: true } },
          entitlement: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (error) { next(error); }
});

router.get('/admin/refunds', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    const where = req.user.role === 'COLLEGE_ADMIN' ? { order: { collegeId: req.user.managedCollegeId } } : {};
    const [rows, total] = await prisma.$transaction([
      prisma.refund.findMany({
        where,
        skip,
        take,
        include: {
          payment: { include: { user: { select: { id: true, fullName: true, email: true } }, college: { select: { id: true, name: true } } } },
          order: { include: { package: { select: { id: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.refund.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (error) { next(error); }
});

router.post('/admin/refunds', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const { paymentId, amountPaise, reason } = req.body || {};
    if (!paymentId) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'paymentId is required' } });
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { refund: true, entitlement: true } });
    if (!payment) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Payment not found' } });
    if (req.user.role === 'COLLEGE_ADMIN' && payment.collegeId !== req.user.managedCollegeId) {
      return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    }
    if (payment.refund) {
      return res.status(409).json({ success: false, error: { code: 'REFUND_EXISTS', message: 'A refund record already exists for this payment' } });
    }
    const refundAmount = amountPaise !== undefined ? Number(amountPaise) : payment.amountPaise;
    if (!Number.isInteger(refundAmount) || refundAmount <= 0 || refundAmount > payment.amountPaise) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Refund amount must be between 1 and payment amountPaise' } });
    }
    const refund = await prisma.$transaction(async tx => {
      const created = await tx.refund.create({
        data: {
          orderId: payment.orderId,
          paymentId: payment.id,
          amountPaise: refundAmount,
          status: 'REQUESTED',
          requestedById: req.user.id,
          reason: reason ? String(reason).trim() : null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          collegeId: payment.collegeId,
          action: 'REFUND_REQUESTED',
          entityType: 'Refund',
          entityId: created.id,
          metadata: { paymentId: payment.id, amountPaise: refundAmount },
        },
      });
      return created;
    });
    success(res, refund, 201);
  } catch (error) { next(error); }
});

module.exports = router;
