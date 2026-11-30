// src/components/Charts.tsx
import React, { useState } from "react";

interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
}

export const CleanBarChart: React.FC<{
  title: string;
  subtitle?: string;
  data: BarDatum[];
  accentColor?: string;
  unit?: string;
}> = ({ title, subtitle, data, accentColor = "#0284C7", unit = "" }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="text-right">
            <span className="text-xs text-slate-500 dark:text-slate-400">{data[hoveredIdx].label}: </span>
            <span className="text-sm font-semibold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {data[hoveredIdx].value}{unit}
            </span>
          </div>
        )}
      </div>

      <div className="h-44 flex items-end gap-3 pt-4">
        {data.map((d, i) => {
          const pct = Math.max(6, Math.round((d.value / maxVal) * 100));
          const isHovered = hoveredIdx === i;
          return (
            <div
              key={d.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
            >
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 mb-1.5">
                {d.value}{unit}
              </span>
              <div className="w-full max-w-[44px] flex-1 flex items-end bg-slate-100 dark:bg-slate-800/70 rounded-t-md overflow-hidden">
                <div
                  className="w-full rounded-t-md transition-all duration-200"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: isHovered ? "#0B1F3A" : accentColor,
                    opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1,
                  }}
                />
              </div>
              <span className="mt-2 text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-full text-center">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const MasteryDonut: React.FC<{
  title: string;
  passRate: number;
  passCount: number;
  failCount: number;
}> = ({ title, passRate, passCount, failCount }) => {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, passRate)) / 100) * circumference;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Persentase ketuntasan belajar KKM</p>
      </div>

      <div className="flex items-center gap-6 my-4">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-slate-100 dark:text-slate-800"
              strokeWidth="12"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#16A34A"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {passRate}%
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Tuntas</span>
          </div>
        </div>

        <div className="space-y-3 text-sm flex-1">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <span className="text-slate-600 dark:text-slate-300">Tuntas (≥ KKM)</span>
            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
              {passCount} siswa
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-300">Perlu Remedial</span>
            <span className="font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
              {failCount} siswa
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
