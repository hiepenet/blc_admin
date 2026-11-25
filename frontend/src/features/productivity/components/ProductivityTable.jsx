import React from 'react';
import {
  Search,
  ExternalLink,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  Users,
} from 'lucide-react';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';

const PRODUCTIVITY_DEPT_OPTIONS = [
  { value: 'IT', label: 'Bộ phận IT' },
  { value: 'Sale', label: 'Bộ phận Sale' },
  { value: 'Finance', label: 'Bộ phận Finance' },
];

export function formatOffDays(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(1)));
}

function SortIcon({ active, order }) {
  if (!active) {
    return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />;
  }
  return order === 'asc' ? (
    <ArrowUp className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
  ) : (
    <ArrowDown className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
  );
}

function RankBadge({ rank }) {
  const numericRank = Number(rank) || 0;
  if (numericRank === 1) {
    return (
      <span className="w-7 h-7 rounded-full bg-amber-400 text-white text-xs font-extrabold inline-flex items-center justify-center shadow-sm">
        1
      </span>
    );
  }
  if (numericRank === 2) {
    return (
      <span className="w-7 h-7 rounded-full bg-slate-300 text-slate-700 text-xs font-extrabold inline-flex items-center justify-center shadow-sm">
        2
      </span>
    );
  }
  if (numericRank === 3) {
    return (
      <span className="w-7 h-7 rounded-full bg-amber-600 text-white text-xs font-extrabold inline-flex items-center justify-center shadow-sm">
        3
      </span>
    );
  }
  return <span className="text-sm font-bold text-slate-600 pl-2">{numericRank}</span>;
}

export function ProductivityTable({
  items = [],
  searchInput = '',
  onSearchInputChange,
  quickSearch = '',
  onQuickSearchChange,
  deptFilter = '',
  onDeptFilterChange,
  limit = 10,
  onLimitChange,
  page = 1,
  onPageChange,
  sortBy = 'rank',
  sortOrder = 'asc',
  onSort,
  onInspectEmployee,
  isLoading = false,
}) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeLimit = Math.max(1, Number(limit) || 10);
  const totalCount = safeItems.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (safePage - 1) * safeLimit;
  const paginatedItems = safeItems.slice(startIndex, startIndex + safeLimit);
  const startEntry = totalCount === 0 ? 0 : startIndex + 1;
  const endEntry = totalCount === 0 ? 0 : Math.min(totalCount, startIndex + paginatedItems.length);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Row 1: Top Filter Row */}
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchInputChange?.(e.target.value)}
            placeholder="Tìm kiếm nhân sự..."
            aria-label="Tìm kiếm nhân sự"
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <SearchableSelect
            role="combobox"
            ariaLabel="Lọc bộ phận năng suất"
            options={PRODUCTIVITY_DEPT_OPTIONS}
            value={deptFilter}
            onChange={(val) => onDeptFilterChange?.(val)}
            placeholder="Tất cả bộ phận"
            searchPlaceholder="Tìm nhanh bộ phận..."
            emptyText="Không tìm thấy bộ phận"
            allowClear
            clearLabel="Tất cả bộ phận"
            className="w-48"
            triggerClassName="!bg-white !py-2"
            placeholderClassName="text-slate-700 font-medium"
          />
        </div>
      </div>

      {/* Row 2: Entries & Quick Filter Row */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Show</span>
          <select
            aria-label="Số dòng hiển thị"
            value={safeLimit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span>entries</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-500">Tìm nhanh:</span>
          <input
            type="text"
            aria-label="Tìm nhanh trong bảng năng suất"
            placeholder="Lọc nhanh..."
            value={quickSearch}
            onChange={(e) => onQuickSearchChange?.(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-4 w-24">
                <button
                  type="button"
                  onClick={() => onSort?.('rank')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-800 cursor-pointer"
                >
                  <span>HẠNG</span>
                  <SortIcon active={sortBy === 'rank'} order={sortOrder} />
                </button>
              </th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => onSort?.('name')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-800 cursor-pointer"
                >
                  <span>NHÂN SỰ</span>
                  <SortIcon active={sortBy === 'name'} order={sortOrder} />
                </button>
              </th>
              <th className="py-3.5 px-4 text-center">
                <button
                  type="button"
                  onClick={() => onSort?.('ppiScore')}
                  className="inline-flex items-center justify-center gap-1.5 hover:text-slate-800 cursor-pointer mx-auto"
                >
                  <span>PPI SCORE</span>
                  <SortIcon active={sortBy === 'ppiScore'} order={sortOrder} />
                </button>
              </th>
              <th className="py-3.5 px-4 text-center">
                <button
                  type="button"
                  onClick={() => onSort?.('completionRate')}
                  className="inline-flex items-center justify-center gap-1.5 hover:text-slate-800 cursor-pointer mx-auto"
                >
                  <span>HOÀN THÀNH</span>
                  <SortIcon active={sortBy === 'completionRate'} order={sortOrder} />
                </button>
              </th>
              <th className="py-3.5 px-4 text-center">
                <button
                  type="button"
                  onClick={() => onSort?.('offDays')}
                  className="inline-flex items-center justify-center gap-1.5 hover:text-slate-800 cursor-pointer mx-auto"
                >
                  <span>NGÀY NGHỈ</span>
                  <SortIcon active={sortBy === 'offDays'} order={sortOrder} />
                </button>
              </th>
              <th className="py-3.5 px-4 text-right w-24">CHI TIẾT</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading && safeItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="inline-flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
                    <span>Đang tải bảng xếp hạng năng suất...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-slate-600">
                    Không tìm thấy nhân sự phù hợp
                  </p>
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const safeCompletion = Math.max(
                  0,
                  Math.min(100, Number(item.completionRate || 0))
                );

                return (
                  <tr
                    key={item.userId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-middle">
                      <RankBadge rank={item.rank} />
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      <div className="text-sm font-bold text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{item.dept}</div>
                    </td>
                    <td className="py-3.5 px-4 align-middle text-center">
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 text-blue-600 font-mono text-xs font-bold tabular-nums">
                        {Number(item.ppiScore || 0).toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-middle text-center">
                      <div className="text-xs font-semibold text-slate-600 mb-1 tabular-nums">
                        {`${Number(item.completionRate || 0).toFixed(1)}%`}
                      </div>
                      <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden mx-auto">
                        <div
                          className="bg-blue-600 h-full rounded-full transition-all"
                          style={{ width: `${safeCompletion}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-middle text-center text-xs font-medium text-slate-600 tabular-nums">
                      {`${formatOffDays(item.offDays)} ngày`}
                    </td>
                    <td className="py-3.5 px-4 align-middle text-right">
                      <button
                        type="button"
                        aria-label={`Xem chi tiết năng suất của ${item.name}`}
                        onClick={() => onInspectEmployee?.(item)}
                        className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          {`Hiển thị ${startEntry} đến ${endEntry} trong tổng số ${totalCount} nhân sự`}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(safePage - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Trước
          </button>
          <span className="px-2.5 py-1 font-semibold text-slate-700">
            {`${safePage} / ${totalPages}`}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange?.(safePage + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Tiếp
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductivityTable;
