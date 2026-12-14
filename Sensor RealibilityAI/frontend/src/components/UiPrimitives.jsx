import React from 'react'
import { AlertCircle, CheckCircle2, Download, X } from 'lucide-react'
import { downloadChartPng } from '../utils/export'

export function KpiCard({ title, value, sublabel, icon: Icon, iconBg, iconColor, badge }) {
  return (
    <div className="control-card p-4 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 leading-tight">
          {title}
        </span>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          {value}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400">{sublabel}</span>
          {badge}
        </div>
      </div>
    </div>
  )
}

export function CardSkeleton({ height = 'h-72' }) {
  return (
    <div className={`control-card p-5 animate-pulse ${height} flex flex-col justify-between`}>
      <div className="space-y-2">
        <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-3 w-64 bg-slate-100 dark:bg-slate-800 rounded" />
      </div>
      <div className="h-44 w-full bg-slate-100 dark:bg-slate-800 rounded-xl" />
    </div>
  )
}

export function EmptyState({ title = 'No data available', description = 'Add sensor readings or reset to the demo dataset.', action }) {
  return (
    <div className="control-card p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">{description}</p>
      {action}
    </div>
  )
}

export function ChartCard({ title, subtitle, action, exportFilename, children, className = '' }) {
  const containerRef = React.useRef(null)

  const handlePng = () => {
    downloadChartPng(containerRef.current, exportFilename || 'chart.png', title)
  }

  return (
    <div ref={containerRef} className={`control-card p-5 flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {action}
          {exportFilename && (
            <button
              type="button"
              onClick={handlePng}
              title="Download PNG"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-[260px]">{children}</div>
    </div>
  )
}

export function ToastBanner({ toast, onDismiss }) {
  if (!toast) return null
  const isError = toast.type === 'error'
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium max-w-md ${
        isError
          ? 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          : 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
      }`}
    >
      {isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
      <span className="flex-1">{toast.message}</span>
      <button type="button" onClick={onDismiss} className="opacity-70 hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

export function LevelBadge({ level }) {
  const styles = {
    Healthy: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Degraded: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Critical: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    'Failure risk': 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles[level] || 'bg-slate-100 text-slate-700'}`}>
      {level}
    </span>
  )
}
