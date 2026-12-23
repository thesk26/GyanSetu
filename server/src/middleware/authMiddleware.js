const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const firebaseAdmin = require('../config/firebaseAdmin');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });

    let user;
    if (firebaseAdmin.isConfigured()) {
      try {
        const decoded = await firebaseAdmin.verifyIdToken(token);
        user = await prisma.user.findFirst({
          where: { firebaseUid: decoded.uid },
          include: { studentProfile: true },
        });
        if (!user && decoded.email_verified && decoded.email) {
          const matches = await prisma.user.findMany({
            where: { email: String(decoded.email).trim().toLowerCase(), firebaseUid: null },
            include: { studentProfile: true },
          });
          if (matches.length === 1) {
            if (matches[0].isActive) {
              user = await prisma.user.update({
                where: { id: matches[0].id },
                data: { firebaseUid: decoded.uid, firebaseEmailVerified: true },
                include: { studentProfile: true },
              });
            }
          }
        }
      } catch (firebaseError) {
        if (firebaseError.code === 'auth/id-token-expired') {
          return res.status(401).json({ success: false, error: { code: 'TOKEN_EXPIRED', message: 'Authentication session has expired' } });
        }
      }
    }

    if (!user) {
      const secret = process.env.JWT_ACCESS_SECRET || (process.env.NODE_ENV !== 'production' ? 'gyansetu-development-only-secret-change-me' : null);
      if (!secret) throw Object.assign(new Error('JWT_ACCESS_SECRET is required'), { status: 500, code: 'SERVER_CONFIG_ERROR' });
      const payload = jwt.verify(token, secret);
      user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { studentProfile: true } });
    }

    if (!user || !user.isActive) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Account is inactive or unavailable' } });
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Access token is invalid or expired' } });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    next();
  };
}

function ownCollege(req, res, next) {
  if (req.user.role === 'SUPER_ADMIN') return next();
  const collegeId = req.params.id || req.params.collegeId || req.body?.collegeId || req.user.managedCollegeId;
  if (!collegeId || req.user.managedCollegeId !== collegeId) return res.status(403).json({ success: false, error: { code: 'COLLEGE_SCOPE_VIOLATION', message: 'Access is limited to your assigned college' } });
  next();
}

module.exports = { authenticate, authorize, ownCollege };