import React from 'react';
import { Eye, Pencil, Loader2, AlertCircle, Building2 } from 'lucide-react';
import {
  getCustomerTypeLabel,
  getCustomerTypeBadgeClass,
  getBankBadgeClass,
  getCustomerStatusBadgeClass,
} from '../constants/customerOptions.js';

const LIMIT_OPTIONS = [10, 20, 50];

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages = [1];
  if (currentPage > 3) {
    pages.push('ellipsis-left');
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (currentPage < totalPages - 2) {
    pages.push('ellipsis-right');
  }
  pages.push(totalPages);
  return pages;
}

export function CustomersTable({
  customers = [],
  meta = { page: 1, limit: 10, total: 0, totalPages: 1 },
  tableSearch = '',
  onTableSearchChange,
  isLoading = false,
  error = '',
  onRetry,
  onPageChange,
  onLimitChange,
  onViewCustomer,
  onEditCustomer,
}) {
  const { page = 1, limit = 10, total = 0, totalPages = 1 } = meta;
  const safeTotalPages = Math.max(1, totalPages || 1);
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = total === 0 ? 0 : Math.min(page * limit, total);
  const pageNumbers = buildPageNumbers(page, safeTotalPages);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Bar: Limit selector & Quick table search */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span>Hiển thị</span>
          <select
            aria-label="Số dòng hiển thị"
            value={limit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {LIMIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span>dòng</span>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="customers-table-quick-search"
            className="text-sm font-medium text-slate-600 whitespace-nowrap"
          >
            Tìm kiếm:
          </label>
          <input
            id="customers-table-quick-search"
            type="text"
            value={tableSearch}
            onChange={(e) => onTableSearchChange?.(e.target.value)}
            aria-label="Tìm kiếm nhanh khách hàng trong bảng"
            placeholder="Số TK, SĐT, Tên..."
            className="w-48 sm:w-64 px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th scope="col" className="px-4 py-3.5 w-14">
                STT
              </th>
              <th scope="col" className="px-4 py-3.5">
                VSO
              </th>
              <th scope="col" className="px-4 py-3.5">
                SỐ TK
              </th>
              <th scope="col" className="px-4 py-3.5">
                TÊN CHỦ TK
              </th>
              <th scope="col" className="px-4 py-3.5">
                NGÂN HÀNG
              </th>
              <th scope="col" className="px-4 py-3.5">
                LOẠI
              </th>
              <th scope="col" className="px-4 py-3.5">
                SALE
              </th>
              <th scope="col" className="px-4 py-3.5">
                TRẠNG THÁI
              </th>
              <th scope="col" className="px-4 py-3.5 text-right">
                TÁC VỤ
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2.5 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                    <span className="text-sm">Đang tải danh sách khách hàng...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-3 max-w-md mx-auto">
                    <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <p className="text-sm text-red-700 font-medium">{error}</p>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        Thử lại
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                    <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      Không tìm thấy khách hàng nào
                    </p>
                    <p className="text-xs text-slate-400">
                      Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc ngân hàng, loại khách hàng.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              customers.map((item, idx) => {
                const stt = (page - 1) * limit + idx + 1;
                const saleDisplay = item.salesUser?.name || item.sales || '—';

                return (
                  <tr
                    key={item.bankAccount}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    {/* 1. STT */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-slate-500">
                      {stt}
                    </td>

                    {/* 2. VSO */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {item.vso || '—'}
                      </span>
                    </td>

                    {/* 3. SỐ TK */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-blue-600">
                        {item.bankAccount}
                      </span>
                    </td>

                    {/* 4. TÊN CHỦ TK */}
                    <td className="px-4 py-3.5">
                      <span className="text-sm font-bold text-slate-900">
                        {item.userBankName}
                      </span>
                    </td>

                    {/* 5. NGÂN HÀNG */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${getBankBadgeClass(
                          item.bankName
                        )}`}
                      >
                        {String(item.bankName || '').toUpperCase()}
                      </span>
                    </td>

                    {/* 6. LOẠI */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getCustomerTypeBadgeClass(
                          item.corporate
                        )}`}
                      >
                        {getCustomerTypeLabel(item.corporate)}
                      </span>
                    </td>

                    {/* 7. SALE */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-sm font-medium text-slate-700">
                      {saleDisplay}
                    </td>

                    {/* 8. TRẠNG THÁI */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${getCustomerStatusBadgeClass(
                          item.status
                        )}`}
                      >
                        {String(item.status || 'Active').toUpperCase()}
                      </span>
                    </td>

                    {/* 9. TÁC VỤ */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewCustomer?.(item)}
                          aria-label={`Xem chi tiết khách hàng ${item.userBankName}`}
                          title="Xem chi tiết khách hàng"
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditCustomer?.(item)}
                          aria-label={`Chỉnh sửa khách hàng ${item.userBankName}`}
                          title="Chỉnh sửa khách hàng"
                          className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-slate-500">
          {`Hiển thị ${startItem} đến ${endItem} trong tổng số ${total} dòng`}
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange?.(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Trước
          </button>

          {pageNumbers.map((item) =>
            typeof item === 'string' ? (
              <span key={item} className="px-2 text-sm text-slate-400 select-none">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                disabled={isLoading}
                onClick={() => onPageChange?.(item)}
                aria-current={item === page ? 'page' : undefined}
                className={`min-w-[34px] px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  item === page
                    ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= safeTotalPages || isLoading}
            onClick={() => onPageChange?.(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Tiếp
          </button>
        </div>
      </div>
    </div>
  );
}

export default CustomersTable;
