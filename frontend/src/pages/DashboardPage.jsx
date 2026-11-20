import React from 'react';
import {
  CheckCircle2,
  User as UserIcon,
  Phone,
  Briefcase,
  Building,
} from 'lucide-react';
import { useAuth } from '../app/AuthContext.jsx';
import { getRoleLabel } from '../features/users/constants/userOptions.js';

export default function DashboardPage() {
  const { user } = useAuth();

  const stats = [
    { label: 'Total Revenue', value: '$124,592', change: '+12.5%', positive: true },
    { label: 'Active Users', value: '14,240', change: '+8.2%', positive: true },
    { label: 'Total Orders', value: '3,891', change: '+5.4%', positive: true },
    { label: 'System Health', value: '99.98%', change: 'Optimal', positive: true },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* Header Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            BLC Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Chào mừng trở lại, <span className="font-semibold text-blue-600">{user?.name}</span>!
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Hệ thống hoạt động bình thường
          </span>
        </div>
      </div>

      {/* Current User Info Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-blue-600" />
          Thông tin phiên làm việc hiện tại
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs text-slate-400 font-semibold uppercase">Mã nhân viên (ID)</span>
            <p className="font-bold text-lg text-blue-600 mt-0.5">{user?.id || 'N/A'}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs text-slate-400 font-semibold uppercase flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5" /> Vai trò (Role)
            </span>
            <p className="font-bold text-lg text-slate-800 mt-0.5">
              {getRoleLabel(user?.role) || 'N/A'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs text-slate-400 font-semibold uppercase flex items-center gap-1">
              <Building className="w-3.5 h-3.5" /> Phòng ban (Dept)
            </span>
            <p className="font-bold text-lg text-slate-800 mt-0.5">{user?.dept || 'N/A'}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-xs text-slate-400 font-semibold uppercase flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Số điện thoại
            </span>
            <p className="font-bold text-lg text-slate-800 mt-0.5">{user?.phone || 'N/A'}</p>
          </div>
        </div>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow"
          >
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {stat.label}
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {stat.value}
              </span>
              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                {stat.change}
              </span>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
