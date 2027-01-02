const express = require('express');
const rateLimit = require('express-rate-limit');
const auth = require('../services/authService');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/authMiddleware');
const { success } = require('../utils/http');

const router = express.Router();
const sensitive = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });

router.post('/register', sensitive, async (req, res, next) => {
  try { const result = await auth.register(req.body); success(res, result, 201); } catch (error) { next(error); }
});
router.post('/login', sensitive, async (req, res, next) => {
  try { const result = await auth.login(req.body.identifier || req.body.email || req.body.mobile, req.body.password, ['STUDENT']); success(res, result); } catch (error) { next(error); }
});
router.post('/admin/login', sensitive, async (req, res, next) => {
  try { const result = await auth.login(req.body.identifier || req.body.email || req.body.mobile, req.body.password, ['SUPER_ADMIN', 'COLLEGE_ADMIN']); success(res, result); } catch (error) { next(error); }
});
router.post('/firebase/register', sensitive, async (req, res, next) => {
  try { success(res, await auth.registerWithFirebase(req.body), 201); } catch (error) { next(error); }
});
router.post('/firebase/login', sensitive, async (req, res, next) => {
  try { success(res, await auth.loginWithFirebase(req.body)); } catch (error) { next(error); }
});
router.post('/firebase/link', authenticate, async (req, res, next) => {
  try { success(res, await auth.linkFirebaseIdentity(req.user.id, req.body.idToken)); } catch (error) { next(error); }
});
router.post('/refresh', sensitive, async (req, res, next) => {
  try { const result = await auth.refresh(req.body.refreshToken); success(res, result); } catch (error) { next(error); }
});
router.post('/logout', authenticate, async (req, res, next) => {
  try { success(res, await auth.logout(req.body.refreshToken, req.user.id)); } catch (error) { next(error); }
});
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user.id },
      include: {
        studentProfile: {
          include: {
            college: { include: { university: { select: { id: true, name: true, code: true } } } },
            enrollments: {
              orderBy: { createdAt: 'desc' },
              include: {
                collegeBranch: { include: { branch: true, college: { include: { university: { select: { id: true, name: true, code: true } } } } } },
                semester: { include: { academicPattern: true } },
                division: true,
              },
            },
          },
        },
      },
    });
    if (user.studentProfile) {
      const academicYears = user.studentProfile.enrollments.map(row => row.academicYear);
      const assignments = await prisma.collegeAcademicPattern.findMany({
        where: {
          collegeId: user.studentProfile.collegeId,
          academicYear: { in: academicYears },
          isActive: true,
          academicPattern: { isActive: true },
        },
        select: { academicYear: true, academicPatternId: true },
      });
      const activeAssignments = new Map(
        assignments.map(row => [row.academicYear, row.academicPatternId]),
      );
      user.studentProfile.enrollments = user.studentProfile.enrollments.filter(row =>
        row.collegeBranch.isActive &&
        row.collegeBranch.college.isActive &&
        row.semester.academicPattern.isActive &&
        activeAssignments.get(row.academicYear) === row.semester.academicPatternId &&
        (!row.division ||
          (row.division.collegeBranchId === row.collegeBranchId &&
            row.division.academicYear === row.academicYear)),
      ).slice(0, 1);
    }
    success(res, { user: auth.publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/me/change-phone', authenticate, authorize('STUDENT'), async (req, res, next) => {
  try {
    success(res, await auth.changePhoneNumber(req.user.id, req.body.idToken));
  } catch (error) {
    next(error);
  }
});

router.get('/me/academic-options', authenticate, authorize('STUDENT'), async (req, res, next) => {
  try {
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id },
    });
    if (!studentProfile) {
      throw Object.assign(new Error('A student profile is required before academic registration'), {
        status: 409,
        code: 'STUDENT_PROFILE_REQUIRED',
      });
    }

    const [college, collegeBranches, assignments] = await Promise.all([
      prisma.college.findUnique({
        where: { id: studentProfile.collegeId },
        include: { university: { select: { id: true, name: true, code: true } } },
      }),
      prisma.collegeBranch.findMany({
        where: {
          collegeId: studentProfile.collegeId,
          isActive: true,
          college: { isActive: true },
        },
        include: { branch: true },
        orderBy: { branch: { name: 'asc' } },
      }),
      prisma.collegeAcademicPattern.findMany({
        where: {
          collegeId: studentProfile.collegeId,
          isActive: true,
          college: { isActive: true },
          academicPattern: { isActive: true },
        },
        include: {
          academicPattern: {
            include: { semesters: { orderBy: { semesterNumber: 'asc' } } },
          },
        },
        orderBy: { academicYear: 'desc' },
      }),
    ]);

    const divisions = await prisma.division.findMany({
      where: { collegeBranchId: { in: collegeBranches.map(row => row.id) } },
      orderBy: [{ academicYear: 'desc' }, { name: 'asc' }],
    });

    const academicPatterns = assignments.map(row => ({
      id: row.id,
      academicYear: row.academicYear,
      patternId: row.academicPatternId,
      name: row.academicPattern.name,
      patternCode: row.academicPattern.patternCode,
      semesters: row.academicPattern.semesters,
    }));
    const configurationIssues = [];
    if (!college?.isActive) {
      configurationIssues.push('Your college is inactive or could not be found. Contact your college administrator.');
    } else {
      if (collegeBranches.length === 0) {
        configurationIssues.push(`No active engineering branches are linked to ${college.name}. Ask your college administrator to configure the college branches.`);
      }
      if (academicPatterns.length === 0) {
        configurationIssues.push(`No active academic pattern and academic year are configured for ${college.name}. Ask your college administrator to publish the college academic mapping.`);
      } else if (academicPatterns.every(row => row.semesters.length === 0)) {
        configurationIssues.push(`Academic patterns are configured for ${college.name}, but none has semesters. Ask your administrator to configure the pattern semesters.`);
      }
    }

    success(res, {
      college: college && {
        id: college.id,
        name: college.name,
        university: college.university,
      },
      branches: collegeBranches.map(row => ({
        id: row.id,
        branchId: row.branchId,
        name: row.branch.name,
      })),
      academicPatterns,
      divisions,
      configurationIssues,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/me/academic-enrollment', authenticate, authorize('STUDENT'), async (req, res, next) => {
  try {
    const { collegeBranchId, semesterId, academicYear, divisionId, rollNumber } = req.body;
    if (!collegeBranchId || !semesterId || !academicYear) {
      throw Object.assign(new Error('Branch, semester, and academic year are required'), {
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id },
    });
    if (!studentProfile) {
      throw Object.assign(new Error('A student profile is required before academic registration'), {
        status: 409,
        code: 'STUDENT_PROFILE_REQUIRED',
      });
    }

    const [collegeBranch, assignment, semester] = await Promise.all([
      prisma.collegeBranch.findFirst({
        where: {
          id: collegeBranchId,
          collegeId: studentProfile.collegeId,
          isActive: true,
          college: { isActive: true },
        },
      }),
      prisma.collegeAcademicPattern.findUnique({
        where: {
          collegeId_academicYear: {
            collegeId: studentProfile.collegeId,
            academicYear,
          },
          college: { isActive: true },
        },
        include: { academicPattern: true },
      }),
      prisma.semester.findUnique({ where: { id: semesterId } }),
    ]);

    if (!collegeBranch || !assignment?.isActive || !assignment.academicPattern.isActive) {
      throw Object.assign(new Error('Choose an active branch and academic year for your college'), {
        status: 400,
        code: 'INVALID_ENROLLMENT',
      });
    }
    if (!semester || semester.academicPatternId !== assignment.academicPatternId) {
      throw Object.assign(new Error('The semester does not belong to the selected academic pattern'), {
        status: 400,
        code: 'INVALID_ENROLLMENT',
      });
    }
    if (divisionId) {
      const division = await prisma.division.findFirst({
        where: { id: divisionId, collegeBranchId, academicYear },
      });
      if (!division) {
        throw Object.assign(new Error('Choose a division assigned to this branch and academic year'), {
          status: 400,
          code: 'INVALID_ENROLLMENT',
        });
      }
    }

    const normalizedRollNumber = String(rollNumber || '').trim() || null;
    if (studentProfile.rollNumber && normalizedRollNumber && studentProfile.rollNumber !== normalizedRollNumber) {
      throw Object.assign(new Error('An existing roll number cannot be replaced during academic registration'), {
        status: 409,
        code: 'ROLL_NUMBER_CONFLICT',
      });
    }

    const enrollment = await prisma.$transaction(async tx => {
      const existingEnrollment = await tx.academicEnrollment.findUnique({
        where: {
          studentProfileId_academicYear_semesterId: {
            studentProfileId: studentProfile.id,
            academicYear,
            semesterId,
          },
        },
      });
      if (existingEnrollment) {
        throw Object.assign(new Error('This academic enrollment already exists and was not changed'), {
          status: 409,
          code: 'ENROLLMENT_EXISTS',
        });
      }

      if (!studentProfile.rollNumber && normalizedRollNumber) {
        await tx.studentProfile.update({
          where: { id: studentProfile.id },
          data: { rollNumber: normalizedRollNumber },
        });
      }
      return tx.academicEnrollment.create({
        data: {
          studentProfileId: studentProfile.id,
          collegeBranchId,
          semesterId,
          divisionId: divisionId || null,
          academicYear,
        },
      });
    });
    success(res, enrollment, 201);
  } catch (error) {
    next(error);
  }
});
router.post('/change-password', authenticate, async (req, res, next) => {
  try { success(res, await auth.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword)); } catch (error) { next(error); }
});
router.post('/forgot-password', sensitive, async (req, res, next) => {
  try { success(res, await auth.forgotPassword(req.body.identifier || req.body.email || req.body.mobile)); } catch (error) { next(error); }
});
router.post('/reset-password', sensitive, async (req, res, next) => {
  try { success(res, await auth.resetPassword(req.body.token, req.body.newPassword)); } catch (error) { next(error); }
});

module.exports = router;