import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCog,
  Shield,
  Users,
  Database,
  Calculator,
  Receipt,
  Smartphone,
  CalendarOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import { getRoleLabel } from '../../users/constants/userOptions.js';
import { HolidaySettingsModal } from '../../offRequests/components/HolidaySettingsModal.jsx';
import {
  getHolidaysApi,
  createHolidayApi,
  deleteHolidayApi,
} from '../../offRequests/api/offRequestsApi.js';

export default function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isBoD = user?.role === 'BoD';
  const roleDisplay = getRoleLabel(user?.role) || user?.role || '';

  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [holidays, setHolidays] = useState([]);
  const [isSavingHoliday, setIsSavingHoliday] = useState(false);
  const [deletingHolidayId, setDeletingHolidayId] = useState(null);

  const loadHolidays = async () => {
    try {
      const items = await getHolidaysApi();
      setHolidays(Array.isArray(items) ? items : []);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách lịch nghỉ lễ.');
    }
  };

  const handleOpenHolidaySettings = () => {
    setIsHolidayModalOpen(true);
    loadHolidays();
  };

  const handleCreateHoliday = async (payload) => {
    setIsSavingHoliday(true);
    try {
      await createHolidayApi(payload);
      toast.success('Đã thêm kỳ nghỉ lễ mới.');
      await loadHolidays();
      return true;
    } catch (err) {
      toast.error(err?.message || 'Không thể thêm kỳ nghỉ lễ.');
      return false;
    } finally {
      setIsSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holidayId) => {
    setDeletingHolidayId(holidayId);
    try {
      await deleteHolidayApi(holidayId);
      toast.success('Đã xóa kỳ nghỉ lễ.');
      await loadHolidays();
    } catch (err) {
      toast.error(err?.message || 'Không thể xóa kỳ nghỉ lễ.');
    } finally {
      setDeletingHolidayId(null);
    }
  };

  const handlePlaceholderClick = () => {
    toast.info('Tính năng đang được phát triển.');
  };

  const adminCards = [
    {
      id: 'hr',
      title: 'Nhân sự',
      actionLabel: 'CHI TIẾT',
      icon: Users,
      cardClass:
        'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-100/90 focus-visible:ring-emerald-500/30',
      iconBoxClass: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/20',
      actionClass: 'text-emerald-600',
      onClick: () => navigate('/users'),
    },
    {
      id: 'fee-data',
      title: 'Data Thu phí',
      actionLabel: 'KIỂM TRA',
      icon: Database,
      cardClass:
        'bg-blue-50/70 hover:bg-blue-100/70 border-blue-100/90 focus-visible:ring-blue-500/30',
      iconBoxClass: 'bg-blue-500 text-white shadow-sm shadow-blue-500/20',
      actionClass: 'text-blue-600',
      onClick: handlePlaceholderClick,
    },
    {
      id: 'revenue-categories',
      title: 'Danh mục Doanh thu',
      actionLabel: 'CHI TIẾT',
      icon: Calculator,
      cardClass:
        'bg-amber-50/70 hover:bg-amber-100/70 border-amber-100/90 focus-visible:ring-amber-500/30',
      iconBoxClass: 'bg-amber-500 text-white shadow-sm shadow-amber-500/20',
      actionClass: 'text-amber-600',
      onClick: handlePlaceholderClick,
    },
    {
      id: 'expense-categories',
      title: 'Danh mục Chi phí',
      actionLabel: 'CHI TIẾT',
      icon: Receipt,
      cardClass:
        'bg-rose-50/70 hover:bg-rose-100/70 border-rose-100/90 focus-visible:ring-rose-500/30',
      iconBoxClass: 'bg-rose-500 text-white shadow-sm shadow-rose-500/20',
      actionClass: 'text-rose-600',
      onClick: handlePlaceholderClick,
    },
    {
      id: 'attendance-devices',
      title: 'Thiết bị điểm danh',
      actionLabel: 'CHI TIẾT',
      icon: Smartphone,
      cardClass:
        'bg-purple-50/70 hover:bg-purple-100/70 border-purple-100/90 focus-visible:ring-purple-500/30',
      iconBoxClass: 'bg-purple-500 text-white shadow-sm shadow-purple-500/20',
      actionClass: 'text-purple-600',
      onClick: handlePlaceholderClick,
    },
    {
      id: 'off-dates',
      title: 'Ngày nghỉ',
      actionLabel: 'CHI TIẾT',
      icon: CalendarOff,
      cardClass:
        'bg-orange-50/70 hover:bg-orange-100/70 border-orange-100/90 focus-visible:ring-orange-500/30',
      iconBoxClass: 'bg-orange-500 text-white shadow-sm shadow-orange-500/20',
      actionClass: 'text-orange-600',
      onClick: handleOpenHolidaySettings,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between p-6 md:p-8 max-w-6xl w-full mx-auto">
      <div className="space-y-6">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Cài đặt hệ thống
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý tài khoản, phân quyền và cấu hình thông báo.
          </p>
        </div>

        {/* Main White Container Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 md:p-8 space-y-8">
          {/* Section 1: Thông tin cá nhân (Read-only for all roles) */}
          <section aria-labelledby="personal-info-heading" className="space-y-5">
            <div className="flex items-center gap-2.5">
              <UserCog className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
              <h2
                id="personal-info-heading"
                className="text-base font-bold text-slate-900"
              >
                Thông tin cá nhân
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label
                  htmlFor="settings-user-name"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-400"
                >
                  HỌ VÀ TÊN
                </label>
                <input
                  id="settings-user-name"
                  type="text"
                  value={user?.name || ''}
                  readOnly
                  disabled
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-medium text-slate-600 cursor-not-allowed select-text"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="settings-user-role"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-400"
                >
                  VAI TRÒ
                </label>
                <input
                  id="settings-user-role"
                  type="text"
                  value={roleDisplay}
                  readOnly
                  disabled
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-medium text-slate-600 cursor-not-allowed select-text"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="settings-user-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-400"
                >
                  EMAIL
                </label>
                <input
                  id="settings-user-email"
                  type="email"
                  value={user?.email || ''}
                  readOnly
                  disabled
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-medium text-slate-600 cursor-not-allowed select-text"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="settings-user-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-400"
                >
                  SỐ ĐIỆN THOẠI
                </label>
                <input
                  id="settings-user-phone"
                  type="text"
                  value={user?.phone || ''}
                  readOnly
                  disabled
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-medium text-slate-600 cursor-not-allowed select-text"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Quản trị & Hệ thống (Strictly BoD only) */}
          {isBoD && (
            <section
              aria-labelledby="system-admin-heading"
              className="pt-8 border-t border-slate-100 space-y-5"
            >
              <div className="flex items-center gap-2.5">
                <Shield
                  className="w-5 h-5 text-emerald-500 shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="system-admin-heading"
                  className="text-base font-bold text-slate-900"
                >
                  Quản trị &amp; Hệ thống
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {adminCards.map((card) => {
                  const IconComponent = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={card.onClick}
                      className={`w-full flex items-center justify-between gap-4 p-4 rounded-2xl border transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-2 ${card.cardClass}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconBoxClass}`}
                        >
                          <IconComponent className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-bold text-slate-800 truncate">
                          {card.title}
                        </span>
                      </div>

                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider shrink-0 ${card.actionClass}`}
                      >
                        {card.actionLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="pt-10 pb-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026
        </p>
      </footer>

      {/* BoD Holiday Settings Modal */}
      {isBoD && (
        <HolidaySettingsModal
          isOpen={isHolidayModalOpen}
          onClose={() => setIsHolidayModalOpen(false)}
          holidays={holidays}
          onCreateHoliday={handleCreateHoliday}
          onDeleteHoliday={handleDeleteHoliday}
          isSaving={isSavingHoliday}
          deletingId={deletingHolidayId}
        />
      )}
    </div>
  );
}
