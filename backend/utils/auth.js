const bcrypt = require('bcryptjs');

function normalizeString(value) {
  return String(value ?? '').trim();
}

async function hashPassword(password) {
  return bcrypt.hash(normalizeString(password), 10);
}

async function verifyPassword(plainPassword, storedPassword) {
  const plain = normalizeString(plainPassword);
  const stored = String(storedPassword ?? '');

  if (!plain || !stored) return false;

  if (stored.startsWith('$2')) {
    try {
      return await bcrypt.compare(plain, stored);
    } catch (error) {
      return false;
    }
  }

  return plain === stored;
}

module.exports = {
  hashPassword,
  verifyPassword,
  normalizeString
};
