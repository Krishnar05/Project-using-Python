import React from 'react'
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  FileText,
  Gauge,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  ShieldAlert,
  Sliders,
  X,
} from 'lucide-react'

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, subtitle: 'Control Room Overview & Live Metrics' },
  { id: 'collection', label: 'Sensor Data Collection', icon: Database, subtitle: 'Gateway Telemetry, Manual Entry & CSV Ingestion' },
  { id: 'analysis', label: 'Sensor Data Analysis', icon: BarChart3, subtitle: 'Time Series, Descriptive Statistics & Telemetry Trends' },
  { id: 'distribution', label: 'Probability Distribution', icon: Activity, subtitle: 'Empirical PMF, Binomial(n, p̂) Fit & Cumulative Distribution' },
  { id: 'mgf', label: 'MGF & Statistical Modeling', icon: Cpu, subtitle: 'Moment Generating Functions, Derivatives & Chernoff Bounds' },
  { id: 'prediction', label: 'Reliability Prediction', icon: ShieldAlert, subtitle: 'k-out-of-n Models, Alert Thresholds & Spatiotemporal Heatmap' },
  { id: 'optimization', label: 'Optimization', icon: Sliders, subtitle: 'Redundancy Allocation & Transmit Power–Lifetime Trade-off' },
  { id: 'visualization', label: 'Reliability Visualization', icon: ImageIcon, subtitle: 'Unified Analytics Gallery with High-Resolution PNG Export' },
  { id: 'reports', label: 'Reports', icon: FileText, subtitle: 'Automated Statistical Report, PDF & CSV Export' },
  { id: 'about', label: 'About Project', icon: Info, subtitle: 'Methodology, Mathematical Framework & Research Team' },
]

export default function Sidebar({ activePage, onSelect, mobileOpen, onClose }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-[248px] bg-[#0B1A33] text-slate-200 flex flex-col justify-between border-r border-slate-800/80 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Logo header */}
          <div className="px-4 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-600/30 shrink-0 mt-0.5">
                <Gauge className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[15px] font-bold text-white tracking-tight leading-tight">
                  SensorReliability AI
                </div>
                <div className="text-[10.5px] text-slate-400 leading-snug mt-0.5">
                  Stochastic Reliability Control for IoT Sensor Networks
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden text-slate-400 hover:text-white p-1"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation menu */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activePage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.id)
                    onClose()
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-600/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="leading-snug">{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="px-4 py-3.5 border-t border-white/10 bg-[#081326] text-[11px] text-slate-400 space-y-1">
          <div className="font-medium text-slate-300">Model: X ~ Binomial(n,p) &amp; N(μ,σ²)</div>
          <div className="text-slate-400">Flask • SQLite • React</div>
        </div>
      </aside>
    </>
  )
}
