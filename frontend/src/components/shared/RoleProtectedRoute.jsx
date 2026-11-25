import React from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../app/AuthContext.jsx';

export function RoleProtectedRoute({
  allowedRoles = [],
  allowedDepts = [],
  allowedUserIds = [],
  // Khi requireAllConditions=true: user phải thoả MỌI điều kiện (role AND dept AND userId)
  // Khi requireAllConditions=false (mặc định): role/dept dùng OR với nhau, nhưng userId vẫn AND
  requireAllConditions = false,
}) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Đang kiểm tra quyền truy cập"
        className="min-h-[60vh] flex items-center justify-center bg-slate-50"
      >
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const normalizedUserId = String(user?.id || '').trim();

  let isAllowed;
  if (requireAllConditions) {
    // Chế độ AND: phải thoả MỌI điều kiện được chỉ định
    const roleOk = allowedRoles.length === 0 || allowedRoles.includes(user?.role);
    const deptOk = allowedDepts.length === 0 || allowedDepts.includes(user?.dept);
    const userIdOk = allowedUserIds.length === 0 || allowedUserIds.includes(normalizedUserId);
    isAllowed = roleOk && deptOk && userIdOk;
  } else {
    // Chế độ mặc định: (role OR dept) phải match nếu có quy tắc, VÀ userId phải match nếu có quy tắc
    const hasRoleOrDeptRule =
      (Array.isArray(allowedRoles) && allowedRoles.length > 0) ||
      (Array.isArray(allowedDepts) && allowedDepts.length > 0);
    const matchesRole = Array.isArray(allowedRoles) && allowedRoles.includes(user?.role);
    const matchesDept = Array.isArray(allowedDepts) && allowedDepts.includes(user?.dept);
    const hasAllowedRoleOrDept = !hasRoleOrDeptRule || matchesRole || matchesDept;
    const hasAllowedUserId =
      allowedUserIds.length === 0 || allowedUserIds.includes(normalizedUserId);
    isAllowed = hasAllowedRoleOrDept && hasAllowedUserId;
  }

  if (!isAllowed) {
    return (
      <div className="p-6 md:p-8 flex items-center justify-center min-h-[70vh]">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200 mb-3">
            403 Forbidden
          </span>
          <h1 className="text-xl font-bold text-slate-900">Không có quyền truy cập</h1>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            Tài khoản của bạn không có quyền truy cập vào trang này. Vui lòng liên hệ Ban Giám đốc
            (BoD) nếu bạn cần được cấp quyền.
          </p>
          <div className="mt-6">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay về Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}

export default RoleProtectedRoute;
