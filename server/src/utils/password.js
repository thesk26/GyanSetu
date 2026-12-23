const bcrypt = require('bcryptjs');

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

async function hashPassword(password) {
  if (!passwordPattern.test(password)) throw Object.assign(new Error('Password must be 8-128 characters and include uppercase, lowercase, and a digit'), { status: 400, code: 'WEAK_PASSWORD' });
  return bcrypt.hash(password, 12);
}

function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = { hashPassword, verifyPassword, passwordPattern };
