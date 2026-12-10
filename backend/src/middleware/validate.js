// Zod validation wrapper
export const validate = (schema) => {
  return (req, res, next) => {
    try {
      const result = schema.safeParse({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      if (!result.success) {
        const errors = result.error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code,
        }));

        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: errors,
        });
      }

      // Replace req.body/query/params with validated data
      req.body = result.data.body;
      req.query = result.data.query;
      req.params = result.data.params;

      next();
    } catch (error) {
      console.error('Validation middleware error:', error);
      return res.status(500).json({
        success: false,
        error: 'Validation error',
        code: 'VALIDATION_MIDDLEWARE_ERROR',
      });
    }
  };
};

// Strip keys that Mongo would read as query operators ($gt, $where, ...) from
// untrusted input. Values are left untouched: rewriting them corrupts
// legitimate text, e.g. a password that starts with "$" would be altered.
const stripOperatorKeys = (value) => {
  if (Array.isArray(value)) return value.map(stripOperatorKeys);
  if (typeof value !== 'object' || value === null) return value;

  const clean = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key.startsWith('$') || key === '__proto__') continue;
    clean[key] = stripOperatorKeys(inner);
  }
  return clean;
};

export const sanitizeInput = (req, res, next) => {
  req.body = stripOperatorKeys(req.body);
  req.query = stripOperatorKeys(req.query);
  next();
};