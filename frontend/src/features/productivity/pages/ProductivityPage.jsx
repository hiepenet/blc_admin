import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Award,
  TrendingUp,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { getProductivityLeaderboardApi } from '../api/productivityApi.js';
import { ProductivityTable } from '../components/ProductivityTable.jsx';
import { ProductivityDetailModal } from '../components/ProductivityDetailModal.jsx';

export default function ProductivityPage() {
  const [summary, setSummary] = useState({
    topPerformer: null,
    averagePpi: 0,
    averageCompletionRate: 0,
    totalEvaluatedTasks: 0,
    windowDays: 30,
  });
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter, sort & pagination state
  const [searchInput, setSearchInput] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [sortBy, setSortBy] = useState('rank');
  const [sortOrder, setSortOrder] = useState('asc');
  const [limit, setLimit] = useState(10);
  const [page, setPage] = useState(1);

  // Detail modal state
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const fetchLeaderboard = useCallback(async (params = {}) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await getProductivityLeaderboardApi(params);
      setSummary(
        data?.summary || {
          topPerformer: null,
          averagePpi: 0,
          averageCompletionRate: 0,
          totalEvaluatedTasks: 0,
          windowDays: 30,
        }
      );
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(err?.message || 'Không thể tải dữ liệu bảng xếp hạng năng suất.');
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = {};
    if (deptFilter) params.dept = deptFilter;
    if (searchInput.trim()) params.search = searchInput.trim();
    fetchLeaderboard(params);
  }, [deptFilter, searchInput, fetchLeaderboard]);

  const handleSort = useCallback(
    (columnKey) => {
      if (sortBy === columnKey) {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(columnKey);
        setSortOrder('asc');
      }
      setPage(1);
    },
    [sortBy]
  );

  const filteredAndSortedItems = useMemo(() => {
    const normalizedSearch = searchInput.trim().toLowerCase();
    const normalizedQuick = quickSearch.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (deptFilter && item.dept !== deptFilter) {
        return false;
      }
      if (normalizedSearch) {
        const haystack = `${item.name || ''} ${item.userId || ''} ${item.dept || ''}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) return false;
      }
      if (normalizedQuick) {
        const haystack = `${item.name || ''} ${item.userId || ''} ${item.dept || ''} ${item.role || ''}`.toLowerCase();
        if (!haystack.includes(normalizedQuick)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      if (sortBy === 'name') {
        return String(a.name || '').localeCompare(String(b.name || ''), 'vi') * dir;
      }
      if (sortBy === 'ppiScore') {
        return ((Number(a.ppiScore) || 0) - (Number(b.ppiScore) || 0)) * dir;
      }
      if (sortBy === 'completionRate') {
        return ((Number(a.completionRate) || 0) - (Number(b.completionRate) || 0)) * dir;
      }
      if (sortBy === 'offDays') {
        return ((Number(a.offDays) || 0) - (Number(b.offDays) || 0)) * dir;
      }
      return ((Number(a.rank) || 0) - (Number(b.rank) || 0)) * dir;
    });

    return sorted;
  }, [items, deptFilter, searchInput, quickSearch, sortBy, sortOrder]);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Top Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Bảng xếp hạng Năng suất
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Đánh giá dựa trên chỉ số PPI (Productivity Performance Index) trong 30 ngày gần nhất.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const params = {};
            if (deptFilter) params.dept = deptFilter;
            if (searchInput.trim()) params.search = searchInput.trim();
            fetchLeaderboard(params);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Error Alert if API fails */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-red-700 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchLeaderboard()}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 2. 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: TOP NĂNG SUẤT (Blue Gradient) */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6 shadow-md flex items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
              TOP NĂNG SUẤT
            </p>
            <h2 className="text-xl font-extrabold truncate">
              {summary?.topPerformer?.name || 'Chưa có dữ liệu'}
            </h2>
            <p className="text-xs font-medium text-blue-100 tabular-nums">
              {`Chỉ số PPI: ${Number(summary?.topPerformer?.ppiScore || 0).toFixed(2)}`}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6 text-white" aria-hidden="true" />
          </div>
        </div>

        {/* Card 2: HIỆU SUẤT TRUNG BÌNH */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              HIỆU SUẤT TRUNG BÌNH
            </p>
            <h2 className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {Number(summary?.averagePpi || 0).toFixed(2)}
            </h2>
            <p className="text-xs font-semibold text-emerald-600">Tăng trưởng ổn định</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        {/* Card 3: TỈ LỆ HOÀN THÀNH TB */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              TỈ LỆ HOÀN THÀNH TB
            </p>
            <h2 className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {`${Number(summary?.averageCompletionRate || 0).toFixed(1)}%`}
            </h2>
            <p className="text-xs font-medium text-slate-400 tabular-nums">
              {`Dựa trên ${summary?.totalEvaluatedTasks ?? 0} công việc`}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* 3. Leaderboard Table */}
      <ProductivityTable
        items={filteredAndSortedItems}
        searchInput={searchInput}
        onSearchInputChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        quickSearch={quickSearch}
        onQuickSearchChange={(val) => {
          setQuickSearch(val);
          setPage(1);
        }}
        deptFilter={deptFilter}
        onDeptFilterChange={(val) => {
          setDeptFilter(val);
          setPage(1);
        }}
        limit={limit}
        onLimitChange={(val) => {
          setLimit(val);
          setPage(1);
        }}
        page={page}
        onPageChange={setPage}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        onInspectEmployee={setSelectedEmployee}
        isLoading={isLoading}
      />

      {/* 4. Detail Modal */}
      <ProductivityDetailModal
        isOpen={Boolean(selectedEmployee)}
        employee={selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
      />

      {/* 5. Footer */}
      <footer className="pt-6 pb-2 border-t border-slate-200/80 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026
        </p>
      </footer>
    </div>
  );
}
