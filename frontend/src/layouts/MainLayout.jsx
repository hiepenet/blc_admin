import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Bug,
  Users,
  ShieldCheck,
  CalendarDays,
  ChevronRight,
  LogOut,
  Trophy,
  Building2,
  Settings,
} from 'lucide-react';
import { useAuth } from '../app/AuthContext.jsx';
import { UserMenuDropdown } from '../features/auth/components/UserMenuDropdown.jsx';
import { ChangePasswordModal } from '../features/auth/components/ChangePasswordModal.jsx';
import { NotificationBellDropdown } from '../features/dashboard/components/NotificationBellDropdown.jsx';
import { HeaderQuickCreateMenu } from './HeaderQuickCreateMenu.jsx';
import { getRoleLabel } from '../features/users/constants/userOptions.js';
import { isTopWorkloadBoDUser } from '../features/tasks/constants/taskOptions.js';
import { canAccessCustomersPage } from '../features/customers/constants/customerOptions.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;
const VN_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function formatVNHeaderDate(now = new Date()) {
  const vnNow = new Date(now.getTime() + UTC_PLUS_7_MS);
  const weekday = VN_WEEKDAYS[vnNow.getUTCDay()] || '';
  const dd = String(vnNow.getUTCDate()).padStart(2, '0');
  const mm = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnNow.getUTCFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

function getPageTitleForPath(pathname = '/') {
  if (pathname.startsWith('/tasks')) return 'Danh sách công việc';
  if (pathname.startsWith('/issues')) return 'Báo cáo lỗi & Sự cố';
  if (pathname.startsWith('/off-requests')) return 'Yêu cầu - Đề nghị';
  if (pathname.startsWith('/customers')) return 'Quản lý Khách hàng';
  if (pathname.startsWith('/users')) return 'Quản lý Nhân viên';
  if (pathname.startsWith('/productivity')) return 'Bảng xếp hạng Năng suất';
  if (pathname.startsWith('/settings')) return 'Cài đặt hệ thống';
  return 'Tổng quan Dashboard';
}

export function MainLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const isBoD = user?.role === 'BoD';
  const currentPageTitle = getPageTitleForPath(location.pathname);
  const vnDateLabel = formatVNHeaderDate();

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium text-sm transition-colors ${
      isActive
        ? 'bg-blue-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className="min-h-screen md:h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row overflow-x-hidden md:overflow-hidden">
      {/* Sidebar — fixed viewport height on desktop */}
      <aside className="w-full md:w-64 md:h-screen md:sticky md:top-0 bg-slate-900 text-slate-100 flex flex-col p-4 shadow-lg shrink-0 overflow-y-auto">
        <div className="flex items-center gap-3 px-3 py-4 border-b border-slate-800 shrink-0">
          <ShieldCheck className="w-8 h-8 text-blue-400 shrink-0" />
          <div>
            <h2 className="font-bold text-lg leading-tight tracking-wide">BLC Admin</h2>
            <span className="text-xs text-slate-400 font-mono">Enterprise v1.0</span>
          </div>
        </div>

        <nav aria-label="Điều hướng chính" className="mt-6 flex flex-col gap-1 flex-1 overflow-y-auto">
          <NavLink to="/" end className={navLinkClass}>
            <LayoutDashboard className="w-5 h-5 shrink-0" />
            Dashboard
          </NavLink>

          <NavLink to="/tasks" className={navLinkClass}>
            <ClipboardList className="w-5 h-5 shrink-0" aria-hidden="true" />
            Danh sách công việc
          </NavLink>

          <NavLink to="/issues" className={navLinkClass}>
            <Bug className="w-5 h-5 shrink-0" aria-hidden="true" />
            Báo cáo lỗi &amp; Sự cố
          </NavLink>

          {isTopWorkloadBoDUser(user) && (
            <NavLink to="/productivity" className={navLinkClass}>
              <Trophy className="w-5 h-5 shrink-0" aria-hidden="true" />
              Năng suất
            </NavLink>
          )}

          {isBoD && (
            <NavLink to="/users" className={navLinkClass}>
              <Users className="w-5 h-5 shrink-0" />
              Nhân viên
            </NavLink>
          )}
          
          <NavLink to="/off-requests" className={navLinkClass}>
            <CalendarDays className="w-5 h-5 shrink-0" aria-hidden="true" />
            Yêu cầu - Đề nghị
          </NavLink>

          <NavLink to="/settings" className={navLinkClass}>
            <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
            Cài đặt
          </NavLink>
        </nav>

        {/* User Card in Sidebar Bottom */}
        <div className="p-3.5 bg-slate-800/90 rounded-2xl mt-4 border border-slate-700/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-slate-700 text-white font-bold flex items-center justify-center text-xs shrink-0 border border-slate-600">
              {(user?.firstName || user?.name || 'U').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 truncate">
              <p className="text-xs font-bold text-slate-100 truncate">
                {user?.name || 'Nhân viên'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {getRoleLabel(user?.role) || 'Staff'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 border border-red-500/40 shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-sm min-w-0"
            >
              <span className="text-slate-400 font-medium hidden sm:inline">
                Hệ thống BLC
              </span>
              <ChevronRight
                className="w-4 h-4 text-slate-300 shrink-0 hidden sm:inline"
                aria-hidden="true"
              />
              <span className="font-bold text-slate-800 truncate">
                {currentPageTitle}
              </span>
            </nav>

            <span
              data-testid="header-vn-date"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium shrink-0"
            >
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{vnDateLabel}</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <HeaderQuickCreateMenu user={user} />

            <NotificationBellDropdown user={user} />

            <UserMenuDropdown
              user={user}
              onOpenChangePassword={() => setIsChangePasswordOpen(true)}
              onLogout={logout}
            />
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 min-w-0 flex flex-col justify-between">
          <div className="flex-1 min-w-0">
            <Outlet />
          </div>

          {!location.pathname.startsWith('/settings') &&
            !location.pathname.startsWith('/productivity') && (
              <footer className="py-4 px-6 text-center border-t border-slate-200/70 bg-slate-50 shrink-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026
                </p>
              </footer>
            )}
        </main>
      </div>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
}

export default MainLayout;
