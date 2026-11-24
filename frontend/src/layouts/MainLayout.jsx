import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Bug, Users, ShieldCheck, Bell, Search } from 'lucide-react';
import { useAuth } from '../app/AuthContext.jsx';
import { UserMenuDropdown } from '../features/auth/components/UserMenuDropdown.jsx';
import { ChangePasswordModal } from '../features/auth/components/ChangePasswordModal.jsx';
import { getRoleLabel } from '../features/users/constants/userOptions.js';

export function MainLayout() {
  const { user, logout } = useAuth();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const isBoD = user?.role === 'BoD';

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium text-sm transition-colors ${
      isActive
        ? 'bg-blue-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row overflow-x-hidden">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-100 flex flex-col p-4 shadow-lg shrink-0">
        <div className="flex items-center gap-3 px-3 py-4 border-b border-slate-800">
          <ShieldCheck className="w-8 h-8 text-blue-400 shrink-0" />
          <div>
            <h2 className="font-bold text-lg leading-tight tracking-wide">BLC Admin</h2>
            <span className="text-xs text-slate-400 font-mono">Enterprise v1.0</span>
          </div>
        </div>

        <nav aria-label="Điều hướng chính" className="mt-6 flex flex-col gap-1 flex-1">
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

          {isBoD && (
            <NavLink to="/users" className={navLinkClass}>
              <Users className="w-5 h-5 shrink-0" />
              Quản lý Nhân viên
            </NavLink>
          )}
        </nav>

        {/* User Card in Sidebar Bottom */}
        <div className="p-3 bg-slate-800/80 rounded-xl mt-4 border border-slate-700/50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
              {(user?.firstName || user?.name || 'U').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 truncate">
              <p className="text-xs font-semibold text-slate-200 truncate">
                {user?.name || 'Nhân viên'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {getRoleLabel(user?.role) || 'Staff'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm shrink-0">
          <div className="flex items-center gap-3 w-72 max-w-full">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm kiếm tài nguyên, người dùng..."
                aria-label="Tìm kiếm nhanh"
                className="w-full pl-9 pr-4 py-1.5 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg relative"
              aria-label="Thông báo"
            >
              <Bell className="w-5 h-5" />
              <span className="w-2 h-2 bg-blue-600 rounded-full absolute top-1.5 right-1.5 ring-2 ring-white" />
            </button>

            <UserMenuDropdown
              user={user}
              onOpenChangePassword={() => setIsChangePasswordOpen(true)}
              onLogout={logout}
            />
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 min-w-0">
          <Outlet />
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
