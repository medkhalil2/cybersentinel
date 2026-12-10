// Role-based authorization middleware
const ROLE_HIERARCHY = {
  admin: 3,
  analyst: 2,
  viewer: 1,
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
        code: 'UNAUTHENTICATED',
      });
    }

    const userRoleLevel = ROLE_HIERARCHY[req.user.role] || 0;
    // The caller lists every role that may pass, so the bar is the *lowest*
    // of those roles. Using the highest would reject every role but the top one.
    const requiredRoleLevel = Math.min(...allowedRoles.map((r) => ROLE_HIERARCHY[r] || 0));

    if (userRoleLevel < requiredRoleLevel) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
        code: 'FORBIDDEN',
        requiredRoles: allowedRoles,
        userRole: req.user.role,
      });
    }

    next();
  };
};

// Specific permission checks
export const canManageUsers = authorize('admin');
export const canManageRules = authorize('admin', 'analyst');
export const canImportLogs = authorize('admin', 'analyst');
export const canViewAuditLogs = authorize('admin');
export const canManageIncidents = authorize('admin', 'analyst');
export const canUpdateAlerts = authorize('admin', 'analyst');
export const canViewAll = authorize('admin', 'analyst', 'viewer');
export const canManageSettings = authorize('admin');
