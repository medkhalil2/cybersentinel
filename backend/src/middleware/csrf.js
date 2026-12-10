// CSRF defence for cookie-authenticated, state-changing requests.
//
// Browsers cannot attach a custom header to a cross-site request without a
// CORS preflight, and the CORS policy only approves CORS_ORIGIN. Requiring
// this header on every unsafe method therefore blocks forged cross-site
// form posts and fetches without per-session token storage.
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'XMLHttpRequest';

export const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  // Bearer-token clients carry no ambient credentials, so nothing to forge.
  if (req.headers.authorization?.startsWith('Bearer ')) return next();

  if (req.get(CSRF_HEADER) !== CSRF_VALUE) {
    return res.status(403).json({
      success: false,
      error: 'Missing CSRF header',
      code: 'CSRF_REJECTED',
    });
  }
  next();
};
