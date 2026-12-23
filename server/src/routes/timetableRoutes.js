const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/authMiddleware');
const { success, paged, paginate } = require('../utils/http');

const router = express.Router();
router.use(authenticate);

function timeToMinutes(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

async function validateEntry(req, body, existingId) {
  const collegeId = req.user.role === 'COLLEGE_ADMIN' ? req.user.managedCollegeId : body.collegeId;
  if (!collegeId) throw Object.assign(new Error('collegeId is required'), { status: 400, code: 'VALIDATION_ERROR' });
  if (req.user.role === 'COLLEGE_ADMIN' && body.collegeId && body.collegeId !== collegeId) throw Object.assign(new Error('Forbidden'), { status: 403, code: 'COLLEGE_SCOPE_VIOLATION' });
  const start = timeToMinutes(body.startTime);
  const end = timeToMinutes(body.endTime);
  if (start === null || end === null || end <= start) throw Object.assign(new Error('Start and end time must be valid and endTime must be after startTime'), { status: 400, code: 'INVALID_TIME_RANGE' });
  if (!body.date || Number.isNaN(new Date(body.date).getTime())) throw Object.assign(new Error('A valid date is required'), { status: 400, code: 'VALIDATION_ERROR' });

  const date = new Date(body.date);
  const conflicts = await prisma.timetableEntry.findMany({
    where: {
      id: { not: existingId || '' },
      date: { gte: new Date(date.toISOString().slice(0, 10) + 'T00:00:00.000Z'), lte: new Date(date.toISOString().slice(0, 10) + 'T23:59:59.999Z') },
      status: { not: 'CANCELLED' },
      OR: [
        { collegeId, divisionId: body.divisionId || null },
        body.facultyUserId ? { facultyUserId: body.facultyUserId } : undefined,
        body.room ? { room: body.room } : undefined,
        body.practicalBatch ? { practicalBatch: body.practicalBatch } : undefined,
      ].filter(Boolean),
    },
  });
  const conflict = conflicts.find(row => {
    const rowStart = timeToMinutes(row.startTime);
    const rowEnd = timeToMinutes(row.endTime);
    return rowStart !== null && rowEnd !== null && start < rowEnd && end > rowStart;
  });
  if (conflict) throw Object.assign(new Error('Timetable conflict detected for division, faculty, room or practical batch'), { status: 409, code: 'TIMETABLE_CONFLICT', details: { conflictId: conflict.id } });
  return { ...body, collegeId, date };
}

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip, take } = paginate(req.query);
    let where = {};
    if (req.user.role === 'COLLEGE_ADMIN') where.collegeId = req.user.managedCollegeId;
    if (req.user.role === 'STUDENT') {
      const enrollment = await prisma.academicEnrollment.findFirst({
        where: { studentProfile: { userId: req.user.id } },
        orderBy: { createdAt: 'desc' },
      });
      if (!enrollment) return paged(res, [], 0, page, limit);
      where = {
        collegeId: req.user.studentProfile.collegeId,
        collegeBranchId: enrollment.collegeBranchId,
        semesterId: enrollment.semesterId,
        OR: [{ divisionId: null }, { divisionId: enrollment.divisionId }],
        ...(req.query.batch ? { practicalBatch: req.query.batch } : {}),
      };
    }
    if (req.query.collegeId && req.user.role === 'SUPER_ADMIN') where.collegeId = req.query.collegeId;
    if (req.query.date) {
      const day = new Date(req.query.date);
      if (!Number.isNaN(day.getTime())) where.date = { gte: new Date(day.toISOString().slice(0, 10) + 'T00:00:00.000Z'), lte: new Date(day.toISOString().slice(0, 10) + 'T23:59:59.999Z') };
    }
    const [rows, total] = await prisma.$transaction([
      prisma.timetableEntry.findMany({ where, skip, take, include: { subjectOffering: { include: { subject: true } }, division: true }, orderBy: [{ date: 'asc' }, { startTime: 'asc' }] }),
      prisma.timetableEntry.count({ where }),
    ]);
    paged(res, rows, total, page, limit);
  } catch (error) { next(error); }
});

router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const data = await validateEntry(req, req.body);
    const row = await prisma.timetableEntry.create({
      data: {
        collegeId: data.collegeId,
        collegeBranchId: data.collegeBranchId,
        semesterId: data.semesterId,
        divisionId: data.divisionId || null,
        subjectOfferingId: data.subjectOfferingId,
        facultyUserId: data.facultyUserId || null,
        facultyName: data.facultyName || null,
        room: data.room || null,
        practicalBatch: data.practicalBatch || null,
        classType: ['LECTURE', 'PRACTICAL', 'TUTORIAL', 'OTHER'].includes(data.classType) ? data.classType : 'LECTURE',
        status: 'SCHEDULED',
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        notes: data.notes || null,
      },
    });
    await prisma.auditLog.create({ data: { actorId: req.user.id, collegeId: row.collegeId, action: 'CREATE', entityType: 'TimetableEntry', entityId: row.id } });
    success(res, row, 201);
  } catch (error) { next(error); }
});

router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.timetableEntry.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Timetable entry not found' } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    const merged = { ...existing, ...req.body, collegeId: existing.collegeId };
    const data = await validateEntry(req, merged, existing.id);
    const row = await prisma.timetableEntry.update({
      where: { id: existing.id },
      data: {
        collegeBranchId: data.collegeBranchId,
        semesterId: data.semesterId,
        divisionId: data.divisionId || null,
        subjectOfferingId: data.subjectOfferingId,
        facultyUserId: data.facultyUserId || null,
        facultyName: data.facultyName || null,
        room: data.room || null,
        practicalBatch: data.practicalBatch || null,
        classType: data.classType,
        status: ['SCHEDULED', 'CANCELLED', 'RESCHEDULED'].includes(data.status) ? data.status : existing.status,
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        notes: data.notes || null,
      },
    });
    await prisma.auditLog.create({ data: { actorId: req.user.id, collegeId: row.collegeId, action: 'UPDATE', entityType: 'TimetableEntry', entityId: row.id, metadata: req.body } });
    success(res, row);
  } catch (error) { next(error); }
});

router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.timetableEntry.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Timetable entry not found' } });
    if (req.user.role === 'COLLEGE_ADMIN' && existing.collegeId !== req.user.managedCollegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Forbidden' } });
    await prisma.timetableEntry.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({ data: { actorId: req.user.id, collegeId: existing.collegeId, action: 'DELETE', entityType: 'TimetableEntry', entityId: existing.id } });
    res.status(204).send();
  } catch (error) { next(error); }
});

module.exports = router;
