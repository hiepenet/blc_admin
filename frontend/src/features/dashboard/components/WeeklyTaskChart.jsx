import React, { useState } from 'react';
import { computeChartScale } from '../constants/dashboardOptions.js';

export function WeeklyTaskChart({ weeks = [] }) {
  const safeWeeks = Array.isArray(weeks) ? weeks : [];
  const [activeIndex, setActiveIndex] = useState(null);

  const { yMax, yTicks } = computeChartScale(safeWeeks, 5);
  const safeYMax = Math.max(1, Number(yMax) || 8);

  const svgWidth = 640;
  const svgHeight = 250;
  const padLeft = 42;
  const padRight = 20;
  const padTop = 26;
  const padBottom = 38;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;
  const baseLineY = padTop + plotHeight;

  const groupCount = Math.max(1, safeWeeks.length);
  const groupSlotWidth = plotWidth / groupCount;
  const barWidth = Math.min(28, Math.max(16, groupSlotWidth * 0.24));
  const barGap = 8;

  const activeWeek =
    activeIndex !== null && safeWeeks[activeIndex] ? safeWeeks[activeIndex] : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between h-full">
      {/* Header + Legend */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Trạng thái công việc</h3>
          <p className="text-xs text-slate-500 mt-0.5">Thống kê 5 tuần gần nhất</p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" aria-hidden="true" />
            <span>Được tạo</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" aria-hidden="true" />
            <span>Hoàn thành</span>
          </span>
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative w-full">
        {activeWeek && (
          <div
            role="tooltip"
            className="mb-2 inline-flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-md"
          >
            <span className="font-semibold text-slate-200">{activeWeek.label}</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-400" aria-hidden="true" />
              <span>Được tạo:</span>
              <strong className="tabular-nums">{Number(activeWeek.created) || 0}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>Hoàn thành:</span>
              <strong className="tabular-nums">{Number(activeWeek.completed) || 0}</strong>
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-64 overflow-visible select-none"
          role="img"
          aria-label="Biểu đồ trạng thái công việc 5 tuần gần nhất"
        >
          {/* Horizontal gridlines & Y-axis labels */}
          {yTicks.map((tickValue) => {
            const ratio = Math.max(0, Math.min(1, tickValue / safeYMax));
            const y = padTop + plotHeight * (1 - ratio);
            return (
              <g key={tickValue}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={tickValue === 0 ? undefined : '3 3'}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-medium"
                >
                  {tickValue}
                </text>
              </g>
            );
          })}

          {/* Weekly grouped bars */}
          {safeWeeks.map((week, idx) => {
            const created = Math.max(0, Number(week?.created) || 0);
            const completed = Math.max(0, Number(week?.completed) || 0);

            const createdHeight = Math.max(0, (created / safeYMax) * plotHeight);
            const completedHeight = Math.max(0, (completed / safeYMax) * plotHeight);

            const createdY = baseLineY - createdHeight;
            const completedY = baseLineY - completedHeight;

            const centerX = padLeft + idx * groupSlotWidth + groupSlotWidth / 2;
            const createdX = centerX - barWidth - barGap / 2;
            const completedX = centerX + barGap / 2;

            return (
              <g
                key={week.weekStart || week.label || idx}
                role="group"
                tabIndex={0}
                aria-label={`Tuần ${week.label}: Được tạo ${created}, Hoàn thành ${completed}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex((prev) => (prev === idx ? null : prev))}
                onFocus={() => setActiveIndex(idx)}
                onBlur={() => setActiveIndex((prev) => (prev === idx ? null : prev))}
                className="cursor-pointer focus:outline-none"
              >
                {/* Hover highlight background */}
                <rect
                  x={padLeft + idx * groupSlotWidth + 6}
                  y={padTop}
                  width={Math.max(0, groupSlotWidth - 12)}
                  height={plotHeight}
                  rx="8"
                  fill={activeIndex === idx ? '#F8FAFC' : 'transparent'}
                />

                {/* Created bar */}
                <rect
                  x={createdX}
                  y={createdY}
                  width={barWidth}
                  height={createdHeight}
                  rx="4"
                  fill="#3B82F6"
                />
                <text
                  x={createdX + barWidth / 2}
                  y={Math.max(12, createdY - 6)}
                  textAnchor="middle"
                  className="fill-blue-600 text-[11px] font-bold"
                >
                  {created}
                </text>

                {/* Completed bar */}
                <rect
                  x={completedX}
                  y={completedY}
                  width={barWidth}
                  height={completedHeight}
                  rx="4"
                  fill="#10B981"
                />
                <text
                  x={completedX + barWidth / 2}
                  y={Math.max(12, completedY - 6)}
                  textAnchor="middle"
                  className="fill-emerald-600 text-[11px] font-bold"
                >
                  {completed}
                </text>

                {/* X-axis label */}
                <text
                  x={centerX}
                  y={baseLineY + 22}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-medium"
                >
                  {week.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export default WeeklyTaskChart;
