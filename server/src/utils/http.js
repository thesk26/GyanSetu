function serializeJsonSafe(value) {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(serializeJsonSafe);
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    out[key] = serializeJsonSafe(entry);
  }
  return out;
}

function success(res, data, status = 200, message) {
  return res.status(status).json({
    success: true,
    ...(message ? { message } : {}),
    data: serializeJsonSafe(data),
  });
}

function paginate(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

function paged(res, rows, total, page, limit) {
  return success(res, { rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

module.exports = { success, paginate, paged, serializeJsonSafe };
