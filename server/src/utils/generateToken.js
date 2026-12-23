const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function accessToken(user) {
  const secret = process.env.JWT_ACCESS_SECRET || (process.env.NODE_ENV !== 'production' ? 'gyansetu-development-only-secret-change-me' : null);
  if (!secret) throw Object.assign(new Error('JWT_ACCESS_SECRET is required'), { status: 500, code: 'SERVER_CONFIG_ERROR' });
  return jwt.sign({ role: user.role, collegeId: user.managedCollegeId || user.studentProfile?.collegeId || null }, secret, {
    subject: user.id,
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
  });
}

function createRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = { accessToken, createRefreshToken, hashToken };