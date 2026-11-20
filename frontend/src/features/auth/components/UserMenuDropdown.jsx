import React, { useState, useRef, useEffect } from 'react';

export function UserMenuDropdown({ user, onOpenChangePassword, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const initial = (user?.firstName?.trim() || user?.name?.trim() || 'U').charAt(0).toUpperCase();

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleChangePasswordClick = () => {
    setIsOpen(false);
    onOpenChangePassword();
  };

  const handleLogoutClick = () => {
    setIsOpen(false);
    onLogout();
  };

  return (
    <div ref={containerRef} className="relative pl-4 border-l border-slate-200">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Menu tài khoản"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="group flex items-center gap-3 rounded-xl py-1 px-1.5 hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <div className="text-right hidden sm:block">
          <p className="text-sm font-bold text-slate-900 leading-tight">
            {user?.name || 'Nhân viên'}
          </p>
          <p className="text-xs text-slate-500 leading-tight mt-0.5">
            {user?.role || 'Staff'}
          </p>
        </div>

        <span className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-600 font-semibold text-sm flex items-center justify-center shrink-0 transition-colors group-hover:bg-blue-100">
          {initial}
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Tùy chọn tài khoản"
          className="absolute right-0 mt-2.5 w-52 bg-white rounded-2xl shadow-lg shadow-slate-200/80 border border-slate-100 py-1.5 z-50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleChangePasswordClick}
            className="w-full text-left px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Đổi mật khẩu
          </button>

          <div className="my-1 mx-4 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={handleLogoutClick}
            className="w-full text-left px-5 py-3 text-sm font-medium text-red-600 hover:bg-red-50/70 transition-colors cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

export default UserMenuDropdown;
