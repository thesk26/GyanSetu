const prisma = require('../config/prisma');
const { hashPassword, verifyPassword } = require('../utils/password');
const { accessToken, createRefreshToken, hashToken } = require('../utils/generateToken');

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    isActive: user.isActive,
    managedCollegeId: user.managedCollegeId,
    studentProfile: user.studentProfile || null,
  };
}

async function issueTokens(user) {
  const refresh = createRefreshToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      collegeId: user.managedCollegeId || user.studentProfile?.collegeId || null,
      tokenHash: hashToken(refresh),
      expiresAt,
    },
  });
  return { accessToken: accessToken(user), refreshToken: refresh, expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' };
}

async function register(input) {
  if (!input.fullName || (!input.email && !input.mobile) || !input.password || !input.collegeId) {
    throw Object.assign(new Error('fullName, password, collegeId, and email or mobile are required'), { status: 400, code: 'VALIDATION_ERROR' });
  }
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw Object.assign(new Error('Invalid email format'), { status: 400, code: 'INVALID_EMAIL' });
  if (input.mobile && !/^\+?[0-9]{8,15}$/.test(input.mobile)) throw Object.assign(new Error('Invalid mobile format'), { status: 400, code: 'INVALID_MOBILE' });
  const college = await prisma.college.findUnique({ where: { id: input.collegeId } });
  if (!college || !college.isActive) throw Object.assign(new Error('Valid active college is required'), { status: 400, code: 'INVALID_COLLEGE' });
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async tx => {
    const created = await tx.user.create({
      data: { fullName: input.fullName.trim(), email: input.email?.trim().toLowerCase() || null, mobile: input.mobile?.trim() || null, passwordHash, role: 'STUDENT' },
    });
    await tx.studentProfile.create({
      data: { userId: created.id, collegeId: college.id, rollNumber: input.rollNumber || null, admissionYear: input.admissionYear || null },
    });
    return tx.user.findUnique({ where: { id: created.id }, include: { studentProfile: true } });
  });
  return { user: publicUser(user), tokens: await issueTokens(user) };
}

async function login(identifier, password, allowedRoles) {
  if (!identifier || !password) throw Object.assign(new Error('Identifier and password are required'), { status: 400, code: 'VALIDATION_ERROR' });
  const normalized = identifier.trim();
  let user;
  if (normalized.includes('@')) {
    user = await prisma.user.findUnique({
      where: { email: normalized.toLowerCase() },
      include: { studentProfile: true },
    });
  } else {
    const digits = normalized.replace(/\D/g, '');
    const mobileVariants = [...new Set([normalized, digits, digits ? `+${digits}` : ''].filter(Boolean))];
    const matches = await prisma.user.findMany({
      where: { mobile: { in: mobileVariants } },
      include: { studentProfile: true },
    });
    if (matches.length > 1) {
      throw Object.assign(new Error('This mobile identifier matches more than one account'), {
        status: 409,
        code: 'AMBIGUOUS_IDENTIFIER',
      });
    }
    user = matches[0];
  }
  if (!user || !user.passwordHash || !await verifyPassword(password, user.passwordHash)) throw Object.assign(new Error('Invalid credentials'), { status: 401, code: 'INVALID_CREDENTIALS' });
  if (!user.isActive) throw Object.assign(new Error('Account is disabled'), { status: 403, code: 'ACCOUNT_DISABLED' });
  if (allowedRoles && !allowedRoles.includes(user.role)) throw Object.assign(new Error('Administrator access is required'), { status: 403, code: 'ADMINISTRATOR_REQUIRED' });
  return { user: publicUser(user), tokens: await issueTokens(user) };
}

async function refresh(rawToken) {
  if (!rawToken) throw Object.assign(new Error('Refresh token is required'), { status: 400, code: 'VALIDATION_ERROR' });
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) }, include: { user: { include: { studentProfile: true } } } });
  if (!record || record.revokedAt || record.expiresAt <= new Date() || !record.user.isActive) throw Object.assign(new Error('Refresh token is invalid or expired'), { status: 401, code: 'INVALID_REFRESH_TOKEN' });
  await prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } });
  return { user: publicUser(record.user), tokens: await issueTokens(record.user) };
}

async function logout(rawToken, userId) {
  if (rawToken) await prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(rawToken), userId }, data: { revokedAt: new Date() } });
  else await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  return { loggedOut: true };
}

async function changePassword(userId, currentPassword, nextPassword) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.passwordHash || !await verifyPassword(currentPassword, user.passwordHash)) throw Object.assign(new Error('Current password is incorrect'), { status: 400, code: 'INVALID_PASSWORD' });
  const passwordHash = await hashPassword(nextPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  const updatedUser = await prisma.user.findUnique({
    where: { id: userId },
    include: { studentProfile: true },
  });
  return {
    changed: true,
    user: publicUser(updatedUser),
    tokens: await issueTokens(updatedUser),
  };
}

async function forgotPassword(identifier) {
  const normalized = String(identifier || '').trim();
  if (!normalized) throw Object.assign(new Error('Email or mobile is required'), { status: 400, code: 'VALIDATION_ERROR' });
  throw Object.assign(new Error('Backend password-reset delivery is not configured. Contact your college administrator.'), {
    status: 503,
    code: 'PASSWORD_RESET_NOT_CONFIGURED',
  });
}

async function resetPassword(token, newPassword) {
  if (!token) throw Object.assign(new Error('Reset token is required'), { status: 400, code: 'VALIDATION_ERROR' });
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.status !== 'ACTIVE' || record.expiresAt <= new Date()) throw Object.assign(new Error('Reset token is invalid or expired'), { status: 400, code: 'INVALID_RESET_TOKEN' });
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { status: 'USED', usedAt: new Date() } }),
    prisma.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return { reset: true };
}

const firebaseAdmin = require('../config/firebaseAdmin');

async function findOrLinkFirebaseUser(decoded) {
  let user = await prisma.user.findUnique({ where: { firebaseUid: decoded.uid }, include: { studentProfile: true } });
  if (user) {
    if (decoded.email_verified && decoded.email && !user.firebaseEmailVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { firebaseEmailVerified: true, isActive: true },
        include: { studentProfile: true },
      });
    } else if (!user.isActive) {
      throw Object.assign(new Error('Account is disabled'), { status: 403, code: 'ACCOUNT_DISABLED' });
    } else if (!user.firebaseEmailVerified) {
      throw Object.assign(new Error('Verify the Firebase email before accessing this account'), { status: 403, code: 'EMAIL_NOT_VERIFIED' });
    }
    return user;
  }
  if (!decoded.email_verified || !decoded.email) throw Object.assign(new Error('Firebase email must be verified before account linking'), { status: 403, code: 'EMAIL_NOT_VERIFIED' });
  const normalizedEmail = String(decoded.email).trim().toLowerCase();
  const matches = await prisma.user.findMany({ where: { email: normalizedEmail, firebaseUid: null }, include: { studentProfile: true } });
  if (matches.length !== 1) throw Object.assign(new Error('No verified local account is available for this Firebase identity'), { status: 404, code: 'LOCAL_ACCOUNT_NOT_FOUND' });
  if (!matches[0].isActive) throw Object.assign(new Error('Account is disabled'), { status: 403, code: 'ACCOUNT_DISABLED' });
  user = await prisma.user.update({ where: { id: matches[0].id }, data: { firebaseUid: decoded.uid, firebaseEmailVerified: true }, include: { studentProfile: true } });
  return user;
}

async function loginWithFirebase(input) {
  if (!input?.idToken) throw Object.assign(new Error('Firebase ID token is required'), { status: 400, code: 'VALIDATION_ERROR' });
  const decoded = await firebaseAdmin.verifyIdToken(input.idToken);
  const user = await findOrLinkFirebaseUser(decoded);
  return { user: publicUser(user), tokens: await issueTokens(user) };
}

async function registerWithFirebase(input) {
  if (!input?.idToken || !input?.fullName || !input?.collegeId) throw Object.assign(new Error('idToken, fullName, and collegeId are required'), { status: 400, code: 'VALIDATION_ERROR' });
  const decoded = await firebaseAdmin.verifyIdToken(input.idToken);
  if (!decoded.email) throw Object.assign(new Error('A Firebase email is required for registration'), { status: 403, code: 'EMAIL_NOT_VERIFIED' });
  const email = String(decoded.email).trim().toLowerCase();
  const existingUid = await prisma.user.findUnique({ where: { firebaseUid: decoded.uid }, include: { studentProfile: true } });
  if (existingUid) {
    if (decoded.email_verified && !existingUid.firebaseEmailVerified) {
      const activated = await prisma.user.update({
        where: { id: existingUid.id },
        data: { firebaseEmailVerified: true, isActive: true },
        include: { studentProfile: true },
      });
      return { user: publicUser(activated), tokens: await issueTokens(activated) };
    }
    if (!existingUid.isActive) throw Object.assign(new Error('Account is disabled'), { status: 403, code: 'ACCOUNT_DISABLED' });
    return { user: publicUser(existingUid), tokens: await issueTokens(existingUid) };
  }
  const college = await prisma.college.findUnique({ where: { id: input.collegeId } });
  if (!college || !college.isActive) throw Object.assign(new Error('Valid active college is required'), { status: 400, code: 'INVALID_COLLEGE' });
  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail) {
    if (existingEmail.firebaseUid && existingEmail.firebaseUid !== decoded.uid) throw Object.assign(new Error('This email is linked to another Firebase identity'), { status: 409, code: 'EMAIL_LINK_CONFLICT' });
    if (existingEmail.role !== 'STUDENT') throw Object.assign(new Error('This local account is not a student account'), { status: 403, code: 'ROLE_NOT_STUDENT' });
    if (!existingEmail.isActive) throw Object.assign(new Error('Account is disabled'), { status: 403, code: 'ACCOUNT_DISABLED' });
    const linked = await prisma.user.update({
      where: { id: existingEmail.id },
      data: {
        firebaseUid: decoded.uid,
        firebaseEmailVerified: existingEmail.firebaseEmailVerified || Boolean(decoded.email_verified),
      },
      include: { studentProfile: true },
    });
    if (!linked.studentProfile) await prisma.studentProfile.create({ data: { userId: linked.id, collegeId: college.id, rollNumber: input.rollNumber || null, admissionYear: input.admissionYear || null } });
    const complete = await prisma.user.findUnique({ where: { id: linked.id }, include: { studentProfile: true } });
    return { user: publicUser(complete), tokens: await issueTokens(complete) };
  }
  const user = await prisma.$transaction(async tx => {
    const created = await tx.user.create({ data: { fullName: input.fullName.trim(), email, mobile: input.mobile?.trim() || null, passwordHash: null, firebaseUid: decoded.uid, firebaseEmailVerified: Boolean(decoded.email_verified), role: 'STUDENT', isActive: Boolean(decoded.email_verified) } });
    await tx.studentProfile.create({ data: { userId: created.id, collegeId: college.id, rollNumber: input.rollNumber || null, admissionYear: input.admissionYear || null } });
    return tx.user.findUnique({ where: { id: created.id }, include: { studentProfile: true } });
  });
  return { user: publicUser(user), tokens: await issueTokens(user) };
}

async function linkFirebaseIdentity(userId, idToken) {
  const decoded = await firebaseAdmin.verifyIdToken(idToken);
  if (!decoded.email_verified) throw Object.assign(new Error('Firebase email must be verified'), { status: 403, code: 'EMAIL_NOT_VERIFIED' });
  const local = await prisma.user.findUnique({ where: { id: userId } });
  if (!local) throw Object.assign(new Error('Local account not found'), { status: 404, code: 'NOT_FOUND' });
  if (local.email && String(decoded.email).trim().toLowerCase() !== String(local.email).trim().toLowerCase()) throw Object.assign(new Error('Firebase email must match the local account email'), { status: 409, code: 'EMAIL_MISMATCH' });
  const conflict = await prisma.user.findUnique({ where: { firebaseUid: decoded.uid } });
  if (conflict && conflict.id !== userId) throw Object.assign(new Error('Firebase identity is linked to another account'), { status: 409, code: 'FIREBASE_LINK_CONFLICT' });
  const linked = await prisma.user.update({ where: { id: userId }, data: { firebaseUid: decoded.uid, firebaseEmailVerified: true, email: local.email || String(decoded.email).trim().toLowerCase() }, include: { studentProfile: true } });
  return { linked: true, user: publicUser(linked) };
}

async function changePhoneNumber(userId, idToken) {
  if (!idToken) throw Object.assign(new Error('A verified Firebase ID token is required'), {
    status: 400,
    code: 'VALIDATION_ERROR',
  });
  const decoded = await firebaseAdmin.verifyIdToken(idToken);
  if (!decoded.phone_number) throw Object.assign(new Error('The Firebase identity does not contain a verified phone number'), {
    status: 403,
    code: 'PHONE_NOT_VERIFIED',
  });

  const phone = String(decoded.phone_number).trim();
  if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) {
    throw Object.assign(new Error('The verified phone number is invalid'), {
      status: 400,
      code: 'INVALID_PHONE',
    });
  }

  const conflict = await prisma.user.findFirst({
    where: { mobile: phone, id: { not: userId } },
    select: { id: true },
  });
  if (conflict) {
    throw Object.assign(new Error('This phone number is already associated with another account'), {
      status: 409,
      code: 'PHONE_IN_USE',
    });
  }

  return prisma.$transaction(async tx => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: { mobile: phone },
      include: { studentProfile: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        collegeId: updated.managedCollegeId || updated.studentProfile?.collegeId || null,
        action: 'UPDATE',
        entityType: 'PhoneNumber',
        entityId: userId,
        metadata: { phoneChanged: true, firebaseUid: decoded.uid },
      },
    });
    return { changed: true, user: publicUser(updated) };
  });
}

module.exports = { register, login, refresh, logout, changePassword, forgotPassword, resetPassword, publicUser, registerWithFirebase, loginWithFirebase, linkFirebaseIdentity, changePhoneNumber };