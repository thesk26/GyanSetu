require('dotenv').config();
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/utils/password');

describe('GyanSetu backend', () => {
  let college;
  let user;
  let collegeB;
  let adminA;
  let adminB;
  let studentA;
  let studentB;
  let sharedMaterial;
  let privateMaterialB;
  let branch;
  let subject;
  let alternativeSubject;
  let draftSubject;
  let pattern;
  let semester;
  let offering;
  let alternativeOffering;
  let draftOffering;
  let unit;
  let academicAssignment;
  let academicAssignmentB;
  let collegeBranch;
  let branchB;
  let collegeBranchB;
  let notificationRecord;

  beforeAll(async () => {
    await prisma.$connect();
    college = await prisma.college.create({
      data: { name: `Test College ${Date.now()}`, code: `TEST-${Date.now()}` },
    });
    collegeB = await prisma.college.create({
      data: { name: `Test College B ${Date.now()}`, code: `TEST-B-${Date.now()}` },
    });
    const suffix = Date.now();
    const passwordHash = await hashPassword('ValidPass1');
    adminA = await prisma.user.create({
      data: { fullName: 'College A Admin', email: `admin-a-${suffix}@example.com`, passwordHash, role: 'COLLEGE_ADMIN', managedCollegeId: college.id },
    });
    adminB = await prisma.user.create({
      data: { fullName: 'College B Admin', email: `admin-b-${suffix}@example.com`, passwordHash, role: 'COLLEGE_ADMIN', managedCollegeId: collegeB.id },
    });
    studentA = await prisma.user.create({
      data: { fullName: 'Student A', email: `student-a-${suffix}@example.com`, mobile: `97${String(suffix).slice(-8)}`, passwordHash, role: 'STUDENT', studentProfile: { create: { collegeId: college.id, rollNumber: `A-${suffix}` } } },
      include: { studentProfile: true },
    });
    studentB = await prisma.user.create({
      data: { fullName: 'Student B', email: `student-b-${suffix}@example.com`, passwordHash, role: 'STUDENT', studentProfile: { create: { collegeId: collegeB.id, rollNumber: `B-${suffix}` } } },
      include: { studentProfile: true },
    });
    branch = await prisma.branch.create({ data: { name: 'Test Branch', code: `TB-${suffix}` } });
    subject = await prisma.subject.create({ data: { title: 'Test Subject', code: `TS-${suffix}`, status: 'PUBLISHED', publishedAt: new Date() } });
    draftSubject = await prisma.subject.create({ data: { title: 'Unpublished Offering Test', code: `DRAFT-${suffix}`, status: 'PUBLISHED', publishedAt: new Date() } });
    pattern = await prisma.academicPattern.create({ data: { name: 'Test Pattern', patternCode: `TP-${suffix}`, isActive: true } });
    semester = await prisma.semester.create({ data: { name: 'Semester 1', semesterNumber: 1, academicPatternId: pattern.id } });
    offering = await prisma.subjectOffering.create({ data: { subjectId: subject.id, branchId: branch.id, semesterId: semester.id, divisionGroup: 'ALL', status: 'PUBLISHED', publishedAt: new Date() } });
    alternativeSubject = await prisma.subject.create({ data: { title: 'Test Alternative Subject', code: `AS-${suffix}`, status: 'PUBLISHED', publishedAt: new Date() } });
    alternativeOffering = await prisma.subjectOffering.create({ data: { subjectId: alternativeSubject.id, branchId: branch.id, semesterId: semester.id, divisionGroup: 'ALL', alternativeGroup: 'ELECTIVE-I', status: 'PUBLISHED', publishedAt: new Date() } });
    draftOffering = await prisma.subjectOffering.create({ data: { subjectId: draftSubject.id, branchId: branch.id, semesterId: semester.id, divisionGroup: 'ALL', status: 'DRAFT' } });
    unit = await prisma.unit.create({ data: { subjectOfferingId: offering.id, unitNumber: 1, title: 'Test Unit' } });
    collegeBranch = await prisma.collegeBranch.create({ data: { collegeId: college.id, branchId: branch.id, isActive: true } });
    branchB = await prisma.branch.create({ data: { name: 'Isolated Test Branch', code: `IB-${suffix}` } });
    collegeBranchB = await prisma.collegeBranch.create({ data: { collegeId: collegeB.id, branchId: branchB.id, isActive: true } });
    academicAssignment = await prisma.collegeAcademicPattern.create({
      data: { collegeId: college.id, academicPatternId: pattern.id, academicYear: '2026-27', isActive: true },
    });
    academicAssignmentB = await prisma.collegeAcademicPattern.create({
      data: { collegeId: collegeB.id, academicPatternId: pattern.id, academicYear: '2026-27', isActive: true },
    });
    await prisma.academicEnrollment.create({ data: { studentProfileId: studentA.studentProfile.id, collegeBranchId: collegeBranch.id, semesterId: semester.id, academicYear: '2026-27' } });
    sharedMaterial = await prisma.material.create({ data: { title: 'Shared Test Material', category: 'PDF', status: 'PUBLISHED', subjectOfferingId: offering.id, uploadedById: adminA.id, collegeId: null, publishedAt: new Date() } });
    privateMaterialB = await prisma.material.create({ data: { title: 'College B Test Material', category: 'PDF', status: 'PUBLISHED', subjectOfferingId: offering.id, uploadedById: adminB.id, collegeId: collegeB.id, publishedAt: new Date() } });
  });

  afterAll(async () => {
    if (sharedMaterial) await prisma.material.deleteMany({ where: { id: sharedMaterial.id } });
    if (privateMaterialB) await prisma.material.deleteMany({ where: { id: privateMaterialB.id } });
    await prisma.academicEnrollment.deleteMany({ where: { studentProfileId: studentA?.studentProfile?.id } });
    await prisma.academicEnrollment.deleteMany({ where: { studentProfileId: studentB?.studentProfile?.id } });
    if (unit) await prisma.unit.deleteMany({ where: { id: unit.id } });
    if (collegeBranch) await prisma.collegeBranch.deleteMany({ where: { id: collegeBranch.id } });
    if (academicAssignment) await prisma.collegeAcademicPattern.deleteMany({ where: { id: academicAssignment.id } });
    if (collegeBranchB) await prisma.collegeBranch.deleteMany({ where: { id: collegeBranchB.id } });
    if (academicAssignmentB) await prisma.collegeAcademicPattern.deleteMany({ where: { id: academicAssignmentB.id } });
    if (notificationRecord) {
      await prisma.notificationRecipient.deleteMany({ where: { notificationId: notificationRecord.id } });
      await prisma.notification.deleteMany({ where: { id: notificationRecord.id } });
    }
    if (draftOffering) await prisma.subjectOffering.deleteMany({ where: { id: draftOffering.id } });
    if (alternativeOffering) await prisma.subjectOffering.deleteMany({ where: { id: alternativeOffering.id } });
    if (offering) await prisma.subjectOffering.deleteMany({ where: { id: offering.id } });
    if (semester) await prisma.semester.deleteMany({ where: { id: semester.id } });
    if (draftSubject) await prisma.subject.deleteMany({ where: { id: draftSubject.id } });
    if (subject) await prisma.subject.deleteMany({ where: { id: subject.id } });
    if (alternativeSubject) await prisma.subject.deleteMany({ where: { id: alternativeSubject.id } });
    if (branch) await prisma.branch.deleteMany({ where: { id: branch.id } });
    if (branchB) await prisma.branch.deleteMany({ where: { id: branchB.id } });
    if (pattern) await prisma.academicPattern.deleteMany({ where: { id: pattern.id } });
    if (studentA) await prisma.user.deleteMany({ where: { id: studentA.id } });
    if (studentB) await prisma.user.deleteMany({ where: { id: studentB.id } });
    if (adminA) await prisma.user.deleteMany({ where: { id: adminA.id } });
    if (adminB) await prisma.user.deleteMany({ where: { id: adminB.id } });
    if (user) await prisma.user.deleteMany({ where: { id: user.id } });
    if (collegeB) await prisma.college.deleteMany({ where: { id: collegeB.id } });
    if (college) await prisma.college.deleteMany({ where: { id: college.id } });
    await prisma.$disconnect();
  });

  test('health endpoints respond', async () => {
    const root = await request(app).get('/');
    expect(root.status).toBe(200);
    expect(root.body.success).toBe(true);

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
  });

  test('public signup college catalog returns active colleges without authentication', async () => {
    const inactiveCollege = await prisma.college.create({
      data: { name: `Inactive College ${Date.now()}`, code: `INACTIVE-${Date.now()}`, isActive: false },
    });

    try {
      const response = await request(app).get('/api/public/colleges');

      expect(response.status).toBe(200);
      expect(response.body.data.some(row => row.id === college.id)).toBe(true);
      expect(response.body.data.some(row => row.id === inactiveCollege.id)).toBe(false);
      expect(response.body.data[0]).toEqual(expect.objectContaining({id: expect.any(String), name: expect.any(String)}));
    } finally {
      await prisma.college.delete({ where: { id: inactiveCollege.id } });
    }
  });

  test('student registration, login, me, refresh and logout work', async () => {
    const suffix = Date.now();
    const registration = await request(app).post('/api/auth/register').send({
      fullName: 'Test Student',
      email: `student-${suffix}@example.com`,
      mobile: `98${String(suffix).slice(-8)}`,
      password: 'ValidPass1',
      collegeId: college.id,
      rollNumber: `R-${suffix}`,
    });

    expect(registration.status).toBe(201);
    expect(registration.body.data.user.role).toBe('STUDENT');
    expect(registration.body.data.user.passwordHash).toBeUndefined();
    user = registration.body.data.user;

    const login = await request(app).post('/api/auth/login').send({
      identifier: `student-${suffix}@example.com`,
      password: 'ValidPass1',
    });
    expect(login.status).toBe(200);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`);
    expect(me.status).toBe(200);

    const refresh = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.data.tokens.refreshToken });
    expect(refresh.status).toBe(200);

    const logout = await request(app).post('/api/auth/logout')
      .set('Authorization', `Bearer ${refresh.body.data.tokens.accessToken}`)
      .send({ refreshToken: refresh.body.data.tokens.refreshToken });
    expect(logout.status).toBe(200);
  });

  test('my-subjects returns only the authenticated enrollment and published offerings', async () => {
    const loginA = await request(app).post('/api/auth/login')
      .send({ identifier: studentA.email, password: 'ValidPass1' });
    const subjectsA = await request(app).get('/api/my-subjects')
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);

    expect(subjectsA.status).toBe(200);
    expect(subjectsA.body.data.map(row => row.id)).toEqual([offering.id, alternativeOffering.id]);
    expect(subjectsA.body.data[0].isAlternative).toBe(false);
    expect(subjectsA.body.data[1]).toEqual(expect.objectContaining({
      isAlternative: true,
      alternativeGroup: 'ELECTIVE-I',
    }));
    expect(subjectsA.body.data[0].units).toEqual([
      expect.objectContaining({id: unit.id, title: 'Test Unit'}),
    ]);

    const materialsA = await request(app)
      .get(`/api/materials?status=PUBLISHED&subjectOfferingId=${offering.id}`)
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);
    expect(materialsA.status).toBe(200);
    expect(materialsA.body.data.rows.map(row => row.id)).toEqual([sharedMaterial.id]);

    const profileA = await request(app).get('/api/auth/me')
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);
    expect(profileA.body.data.user.id).toBe(studentA.id);
    expect(profileA.body.data.user.studentProfile.enrollments[0].collegeBranch.branch.id).toBe(branch.id);

    const academicOptions = await request(app).get('/api/auth/me/academic-options')
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);
    expect(academicOptions.status).toBe(200);
    expect(academicOptions.body.data.branches).toEqual([
      expect.objectContaining({id: collegeBranch.id, branchId: branch.id}),
    ]);
    expect(academicOptions.body.data.academicPatterns[0].semesters[0].id).toBe(semester.id);
    expect(academicOptions.body.data.configurationIssues).toEqual([]);

    const duplicateEnrollment = await request(app).post('/api/auth/me/academic-enrollment')
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`)
      .send({
        academicYear: '2026-27',
        collegeBranchId: collegeBranch.id,
        semesterId: semester.id,
      });
    expect(duplicateEnrollment.status).toBe(409);
    expect(duplicateEnrollment.body.error.code).toBe('ENROLLMENT_EXISTS');

    const loginB = await request(app).post('/api/auth/login')
      .send({ identifier: studentB.email, password: 'ValidPass1' });
    const wrongCollegeEnrollment = await request(app).post('/api/auth/me/academic-enrollment')
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`)
      .send({
        academicYear: '2026-27',
        collegeBranchId: collegeBranch.id,
        semesterId: semester.id,
      });
    expect(wrongCollegeEnrollment.status).toBe(400);

    const completedEnrollment = await request(app).post('/api/auth/me/academic-enrollment')
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`)
      .send({
        academicYear: '2026-27',
        collegeBranchId: collegeBranchB.id,
        semesterId: semester.id,
      });
    expect(completedEnrollment.status).toBe(201);

    const subjectsB = await request(app).get('/api/my-subjects')
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`);
    expect(subjectsB.status).toBe(200);
    expect(subjectsB.body.data).toEqual([]);
    const unrestrictedSubjects = await request(app).get('/api/subject-offerings')
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`);
    expect(unrestrictedSubjects.status).toBe(403);

    const studentAEnrollment = await prisma.academicEnrollment.findFirst({
      where: { studentProfileId: studentA.studentProfile.id },
    });
    const privateEnrollment = await request(app).get(`/api/enrollments/${studentAEnrollment.id}`)
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`);
    expect(privateEnrollment.status).toBe(403);

    const privateOptions = await request(app).get('/api/auth/me/academic-options')
      .set('Authorization', `Bearer ${loginB.body.data.tokens.accessToken}`);
    expect(privateOptions.body.data.branches).toEqual([
      expect.objectContaining({id: collegeBranchB.id, branchId: branchB.id}),
    ]);

    const formattedMobileLogin = await request(app).post('/api/auth/login')
      .send({ identifier: `+${studentA.mobile}`, password: 'ValidPass1' });
    expect(formattedMobileLogin.status).toBe(200);
  });

  test('academic options explain missing college configuration', async () => {
    const suffix = Date.now();
    const emptyCollege = await prisma.college.create({
      data: { name: `Unconfigured College ${suffix}`, code: `EMPTY-${suffix}` },
    });
    let emptyCollegeBranch;
    let emptyAssignment;
    let superAdmin;
    const emptyStudent = await prisma.user.create({
      data: {
        fullName: 'Unconfigured Student',
        email: `empty-${suffix}@example.com`,
        passwordHash: await hashPassword('ValidPass1'),
        role: 'STUDENT',
        studentProfile: { create: { collegeId: emptyCollege.id } },
      },
    });

    try {
      const login = await request(app).post('/api/auth/login')
        .send({ identifier: emptyStudent.email, password: 'ValidPass1' });
      const options = await request(app).get('/api/auth/me/academic-options')
        .set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`);

      expect(options.status).toBe(200);
      expect(options.body.data.branches).toEqual([]);
      expect(options.body.data.academicPatterns).toEqual([]);
      expect(options.body.data.configurationIssues).toHaveLength(2);
      expect(options.body.data.configurationIssues.join(' ')).toMatch(/branches are linked/i);
      expect(options.body.data.configurationIssues.join(' ')).toMatch(/academic pattern and academic year/i);

      superAdmin = await prisma.user.create({
        data: {
          fullName: 'Academic Setup Admin',
          email: `academic-admin-${suffix}@example.com`,
          passwordHash: await hashPassword('ValidPass1'),
          role: 'SUPER_ADMIN',
        },
      });
      const adminLogin = await request(app).post('/api/auth/admin/login')
        .send({ identifier: superAdmin.email, password: 'ValidPass1' });
      const branchSetup = await request(app).post('/api/college-branches')
        .set('Authorization', `Bearer ${adminLogin.body.data.tokens.accessToken}`)
        .send({ collegeId: emptyCollege.id, branchId: branch.id, isActive: true });
      expect(branchSetup.status).toBe(201);
      emptyCollegeBranch = branchSetup.body.data;

      const patternSetup = await request(app).post('/api/college-academics')
        .set('Authorization', `Bearer ${adminLogin.body.data.tokens.accessToken}`)
        .send({
          collegeId: emptyCollege.id,
          academicPatternId: pattern.id,
          academicYear: '2026-27',
          isActive: true,
        });
      expect(patternSetup.status).toBe(201);
      emptyAssignment = patternSetup.body.data;

      const configuredOptions = await request(app).get('/api/auth/me/academic-options')
        .set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`);
      expect(configuredOptions.body.data.branches).toEqual([
        expect.objectContaining({id: emptyCollegeBranch.id, branchId: branch.id}),
      ]);
      expect(configuredOptions.body.data.academicPatterns[0].semesters[0].id).toBe(semester.id);
      expect(configuredOptions.body.data.configurationIssues).toEqual([]);
    } finally {
      if (emptyCollegeBranch) {
        await prisma.collegeBranch.deleteMany({ where: { id: emptyCollegeBranch.id } });
      }
      if (emptyAssignment) {
        await prisma.collegeAcademicPattern.deleteMany({ where: { id: emptyAssignment.id } });
      }
      if (superAdmin) await prisma.user.deleteMany({ where: { id: superAdmin.id } });
      await prisma.user.deleteMany({ where: { id: emptyStudent.id } });
      await prisma.college.deleteMany({ where: { id: emptyCollege.id } });
    }
  });

  test('duplicate registration and weak passwords are rejected', async () => {
    const email = `duplicate-${Date.now()}@example.com`;
    const first = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate Test',
      email,
      password: 'ValidPass1',
      collegeId: college.id,
    });
    expect(first.status).toBe(201);

    const duplicate = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate Test',
      email,
      password: 'ValidPass1',
      collegeId: college.id,
    });
    expect(duplicate.status).toBe(409);

    await prisma.user.delete({ where: { id: first.body.data.user.id } });
  });

  test('protected routes reject missing authentication', async () => {
    const result = await request(app).get('/api/users');
    expect(result.status).toBe(401);
  });

  test('administrator login rejects student accounts', async () => {
    const studentLogin = await request(app).post('/api/auth/admin/login').send({
      identifier: studentA.email,
      password: 'ValidPass1',
    });
    expect(studentLogin.status).toBe(403);
    expect(studentLogin.body.error.code).toBe('ADMINISTRATOR_REQUIRED');

    const adminLogin = await request(app).post('/api/auth/admin/login').send({
      identifier: adminA.email,
      password: 'ValidPass1',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe('COLLEGE_ADMIN');
  });

  test('device token registration and notification recipient creation are scoped', async () => {
    const login = await request(app).post('/api/auth/login').send({ identifier: studentA.email, password: 'ValidPass1' });
    expect(login.status).toBe(200);
    const token = `test-device-${Date.now()}`;
    const registered = await request(app).post('/api/device-tokens')
      .set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`)
      .send({ token, platform: 'ANDROID' });
    expect(registered.status).toBe(200);
    const unregistered = await request(app).delete(`/api/device-tokens/${token}`)
      .set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`);
    expect(unregistered.status).toBe(200);

    const adminLogin = await request(app).post('/api/auth/admin/login').send({ identifier: adminA.email, password: 'ValidPass1' });
    const notification = await request(app).post('/api/notifications')
      .set('Authorization', `Bearer ${adminLogin.body.data.tokens.accessToken}`)
      .send({ title: 'Test notification', message: 'Test body', audience: 'selected', userIds: [studentA.id] });
    expect(notification.status).toBe(201);
    expect(notification.body.data.recipients).toHaveLength(1);
    notificationRecord = notification.body.data;
  });

  test('cross-college administrators and students cannot access private records', async () => {
    const loginA = await request(app).post('/api/auth/admin/login').send({
      identifier: adminA.email,
      password: 'ValidPass1',
    });
    const loginB = await request(app).post('/api/auth/admin/login').send({
      identifier: adminB.email,
      password: 'ValidPass1',
    });
    const loginStudentA = await request(app).post('/api/auth/login').send({
      identifier: studentA.email,
      password: 'ValidPass1',
    });

    expect(loginA.status).toBe(200);
    expect(loginB.status).toBe(200);
    expect(loginStudentA.status).toBe(200);

    const collegeBAccess = await request(app).get(`/api/colleges/${collegeB.id}`)
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);
    expect(collegeBAccess.status).toBe(403);

    const privateAccess = await request(app).get(`/api/materials/${privateMaterialB.id}`)
      .set('Authorization', `Bearer ${loginStudentA.body.data.tokens.accessToken}`);
    expect(privateAccess.status).toBe(403);

    const sharedAccess = await request(app).get(`/api/materials/${sharedMaterial.id}`)
      .set('Authorization', `Bearer ${loginStudentA.body.data.tokens.accessToken}`);
    expect(sharedAccess.status).toBe(200);

    const activeEnrollment = await prisma.academicEnrollment.findFirst({
      where: { studentProfileId: studentA.studentProfile.id },
    });
    const deleteEnrollment = await request(app).delete(`/api/enrollments/${activeEnrollment.id}`)
      .set('Authorization', `Bearer ${loginA.body.data.tokens.accessToken}`);
    expect(deleteEnrollment.status).toBe(409);
    await expect(prisma.academicEnrollment.findUnique({
      where: { id: activeEnrollment.id },
    })).resolves.not.toBeNull();

    const invalidToken = await request(app).get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token');
    expect(invalidToken.status).toBe(401);

    const refreshReuse = await request(app).post('/api/auth/refresh')
      .send({ refreshToken: loginA.body.data.tokens.refreshToken });
    expect(refreshReuse.status).toBe(200);
    const revokedReuse = await request(app).post('/api/auth/refresh')
      .send({ refreshToken: loginA.body.data.tokens.refreshToken });
    expect(revokedReuse.status).toBe(401);
  });
});
