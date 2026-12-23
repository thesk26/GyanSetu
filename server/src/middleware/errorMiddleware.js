function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Resource not found' } });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 'P2002') return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'A conflicting record already exists' } });
  if (error.code === 'P2025') return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Resource not found' } });
  const status = error.status || 500;
  res.status(status).json({ success: false, error: { code: error.code || 'INTERNAL_ERROR', message: status === 500 && process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : error.message } });
}

module.exports = { notFound, errorHandler };
