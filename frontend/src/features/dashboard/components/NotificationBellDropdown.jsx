import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  FileCheck2,
  Bug,
  AlertTriangle,
  ClipboardList,
  CheckCheck,
  RefreshCw,
  Inbox,
} from 'lucide-react';
import { getDashboardNotificationsApi } from '../api/dashboardApi.js';
import { formatApprovalTimestamp } from '../constants/dashboardOptions.js';

const NOTIFICATION_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending_approval', label: 'Cần duyệt' },
  { key: 'tasks', label: 'Công việc' },
  { key: 'issues', label: 'Bug / Sự cố' },
];

const CATEGORY_STYLE_MAP = {
  pending_approval: {
    icon: FileCheck2,
    iconBoxClass: 'bg-amber-50 text-amber-600 border-amber-200',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  issue_unresolved: {
    icon: Bug,
    iconBoxClass: 'bg-red-50 text-red-600 border-red-200',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  task_urgent: {
    icon: AlertTriangle,
    iconBoxClass: 'bg-rose-50 text-rose-600 border-rose-200',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  task_active: {
    icon: ClipboardList,
    iconBoxClass: 'bg-blue-50 text-blue-600 border-blue-200',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
};

function getItemSignature(item) {
  if (!item || !item.id) return '';
  return `${item.id}:${item.updatedAt || item.timestamp || ''}`;
}

function getStorageKey(userId) {
  return `blc_read_notifications_${userId || 'guest'}`;
}

function loadReadSet(userId) {
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadSet(userId, set) {
  try {
    const arr = Array.from(set).slice(-200);
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

export function NotificationBellDropdown({ user }) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const isMountedRef = useRef(true);
  const itemsRef = useRef([]);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [readSignatures, setReadSignatures] = useState(() => loadReadSet(user?.id));

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setReadSignatures(loadReadSet(user?.id));
  }, [user?.id]);

  const fetchNotifications = useCallback((showSpinner = false) => {
    if (typeof getDashboardNotificationsApi !== 'function') {
      return;
    }

    if (showSpinner && isMountedRef.current) {
      setIsLoading(true);
    }

    Promise.resolve(getDashboardNotificationsApi())
      .then((res) => {
        if (!isMountedRef.current) return;
        const list = Array.isArray(res?.items)
          ? res.items
          : Array.isArray(res)
            ? res
            : [];
        if (list.length > 0 || itemsRef.current.length > 0) {
          itemsRef.current = list;
          setItems(list);
        }
      })
      .catch(() => {
        // Silent fallback on background notification poll
      })
      .finally(() => {
        if (showSpinner && isMountedRef.current) {
          setIsLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    fetchNotifications(false);

    const intervalId = window.setInterval(() => {
      fetchNotifications(false);
    }, 60000);

    const handleRealtimeRefresh = () => {
      fetchNotifications(false);
    };

    window.addEventListener('blc:entity-created', handleRealtimeRefresh);
    window.addEventListener('blc:notifications-refresh', handleRealtimeRefresh);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('blc:entity-created', handleRealtimeRefresh);
      window.removeEventListener('blc:notifications-refresh', handleRealtimeRefresh);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isOpen) return undefined;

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

  const unreadCount = useMemo(() => {
    return items.reduce((acc, item) => {
      const sig = getItemSignature(item);
      return sig && !readSignatures.has(sig) ? acc + 1 : acc;
    }, 0);
  }, [items, readSignatures]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'pending_approval') {
      return items.filter((item) => item.category === 'pending_approval');
    }
    if (activeTab === 'tasks') {
      return items.filter(
        (item) => item.category === 'task_urgent' || item.category === 'task_active'
      );
    }
    if (activeTab === 'issues') {
      return items.filter((item) => item.category === 'issue_unresolved');
    }
    return items;
  }, [items, activeTab]);

  const handleMarkAllRead = () => {
    const next = new Set(readSignatures);
    items.forEach((item) => {
      const sig = getItemSignature(item);
      if (sig) next.add(sig);
    });
    setReadSignatures(next);
    saveReadSet(user?.id, next);
  };

  const handleSelectItem = (item) => {
    const sig = getItemSignature(item);
    if (sig && !readSignatures.has(sig)) {
      const next = new Set(readSignatures);
      next.add(sig);
      setReadSignatures(next);
      saveReadSet(user?.id, next);
    }
    setIsOpen(false);
    if (item?.targetPath) {
      let dest = item.targetPath;
      if (item.entityType === 'task' && item.entityId) {
        if (dest === '/') {
          dest = `/tasks?tab=pending&taskId=${encodeURIComponent(item.entityId)}`;
        } else if (dest.startsWith('/tasks') && !dest.includes('taskId=')) {
          const sep = dest.includes('?') ? '&' : '?';
          dest = `${dest}${sep}taskId=${encodeURIComponent(item.entityId)}`;
        }
      } else if (
        item.entityType === 'issue' &&
        item.entityId &&
        dest.startsWith('/issues') &&
        !dest.includes('issueId=')
      ) {
        const sep = dest.includes('?') ? '&' : '?';
        dest = `${dest}${sep}issueId=${encodeURIComponent(item.entityId)}`;
      }
      navigate(dest);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => {
            const nextOpen = !prev;
            if (nextOpen) {
              fetchNotifications(false);
            }
            return nextOpen;
          });
        }}
        aria-label="Thông báo"
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl relative transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center absolute -top-0.5 -right-0.5 ring-2 ring-white tabular-nums"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Trung tâm thông báo"
          className="absolute right-0 mt-2.5 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Thông báo</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-600 border border-red-200 tabular-nums">
                  {unreadCount} mới
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:text-slate-400 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đánh dấu đã đọc</span>
              </button>

              <button
                type="button"
                onClick={() => fetchNotifications(true)}
                aria-label="Làm mới thông báo"
                title="Làm mới thông báo"
                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto bg-white">
            {NOTIFICATION_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Notification Items List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                  <Inbox className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-slate-600">
                  Bạn không có thông báo nào trong mục này
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const sig = getItemSignature(item);
                const isUnread = Boolean(sig && !readSignatures.has(sig));
                const style =
                  CATEGORY_STYLE_MAP[item.category] || CATEGORY_STYLE_MAP.task_active;
                const IconComponent = style.icon;

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-unread={isUnread ? 'true' : 'false'}
                    onClick={() => handleSelectItem(item)}
                    className={`w-full text-left px-4 py-3.5 border-l-4 transition-all flex items-start gap-3 cursor-pointer ${
                      isUnread
                        ? 'border-l-blue-600 bg-blue-50/90 hover:bg-blue-100/80'
                        : 'border-l-transparent bg-white hover:bg-slate-50 opacity-75'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                        isUnread ? `${style.iconBoxClass} shadow-sm ring-2 ring-white` : style.iconBoxClass
                      }`}
                    >
                      <IconComponent className="w-4 h-4" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${style.badgeClass}`}
                          >
                            {item.badgeLabel || 'Thông báo'}
                          </span>
                          {isUnread && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-extrabold uppercase tracking-wider shadow-sm">
                              Mới
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[11px] tabular-nums shrink-0 ${
                            isUnread ? 'font-semibold text-blue-700' : 'text-slate-400'
                          }`}
                        >
                          {formatApprovalTimestamp(item.timestamp)}
                        </span>
                      </div>

                      <p
                        className={`text-sm mt-1 truncate ${
                          isUnread
                            ? 'font-extrabold text-slate-950'
                            : 'font-medium text-slate-500'
                        }`}
                      >
                        {item.title}
                      </p>

                      {item.subtitle && (
                        <p
                          className={`text-xs mt-0.5 truncate ${
                            isUnread ? 'font-medium text-slate-700' : 'text-slate-400'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      )}
                    </div>

                    {isUnread && (
                      <span
                        aria-label="Chưa đọc"
                        className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-blue-200/70 shrink-0 mt-2"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBellDropdown;
