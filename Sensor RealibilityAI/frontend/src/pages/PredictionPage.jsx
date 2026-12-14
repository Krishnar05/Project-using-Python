import React from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, Clock, Cpu, ShieldCheck } from 'lucide-react'
import { CardSkeleton, ChartCard, KpiCard, LevelBadge } from '../components/UiPrimitives'

export default function PredictionPage({
  reliability,
  alerts,
  heatmap,
  kSigma,
  onChangeK,
  loading,
}) {
  if (loading && !reliability) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
      </div>
    )
  }

  const kOut = reliability?.k_out_of_n || []
  const normalCurve = alerts?.normal_curve || []
  const recentAlerts = alerts?.recent_alerts || []
  const days = heatmap?.days || []
  const cells = heatmap?.cells || []

  const cellMap = {}
  for (const c of cells) {
    cellMap[`${c.day}-${c.hour}`] = c
  }

  return (
    <div className="space-y-5">
      {/* Alert Slider Control + Summary Cards */}
      <div className="control-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            Dynamic Reliability Alert Sensitivity Control (X &lt; E(X) − kσ)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adjust multiplier <span className="font-mono font-semibold">k = {kSigma.toFixed(1)}</span> to recalculate alert slots, threshold ({alerts?.threshold?.toFixed(2)}), and normal-approximation tail probability in Python
          </p>
        </div>
        <div className="flex items-center gap-4 min-w-[260px]">
          <span className="text-xs font-mono text-slate-500">0.5σ</span>
          <input
            type="range"
            min={0.5}
            max={3.0}
            step={0.1}
            value={kSigma}
            onChange={(e) => onChangeK(Number(e.target.value))}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
          <span className="text-xs font-mono font-bold text-[#2563EB] dark:text-blue-400 w-12 text-right">
            k = {kSigma.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Series vs k-of-n vs Parallel + MTTF */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Series Reliability (p̂ⁿ)"
          value={`${((reliability?.series_reliability || 0) * 100).toFixed(2)}%`}
          sublabel="All 10 nodes must work simultaneously"
          icon={Cpu}
          iconBg="bg-red-50 dark:bg-red-950/60"
          iconColor="text-[#DC2626] dark:text-red-400"
        />
        <KpiCard
          title="k-out-of-n R(≥6 of 10)"
          value={`${((reliability?.r_6_of_10 || 0) * 100).toFixed(2)}%`}
          sublabel={`R(≥8 of 10) = ${((reliability?.r_8_of_10 || 0) * 100).toFixed(2)}%`}
          icon={ShieldCheck}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
        />
        <KpiCard
          title="Parallel Reliability 1−(1−p̂)ⁿ"
          value={`${((reliability?.parallel_reliability || 0) * 100).toFixed(6)}%`}
          sublabel="At least 1 active sensor node"
          icon={ShieldCheck}
          iconBg="bg-blue-50 dark:bg-blue-950/60"
          iconColor="text-[#2563EB] dark:text-blue-400"
        />
        <KpiCard
          title="Operational MTTF (m=6)"
          value={`${reliability?.mttf_summary?.mttf_hours_m6 ?? 0} hrs`}
          sublabel={`${reliability?.mttf_summary?.expected_node_hours_per_day ?? 0} node-hrs/day`}
          icon={Clock}
          iconBg="bg-amber-50 dark:bg-amber-950/60"
          iconColor="text-[#EAB308] dark:text-amber-400"
        />
      </div>

      {/* k-out-of-n Bar Chart + Normal Approximation Shaded Plot */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="k-out-of-n Reliability R(m) = P(X ≥ m)"
          subtitle="Empirical survival probability vs Binomial(10, p̂) model for m = 1..10"
          exportFilename="k_out_of_n_reliability.png"
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kOut} margin={{ top: 12, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="empirical_reliability" name="Empirical R(m)" fill="#2E9E5B" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="binomial_reliability" name="Binomial R(m)" fill="#2563EB" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title={`Normal Approximation N(μ, σ²) & Alert Tail (k = ${kSigma.toFixed(1)})`}
          subtitle={`Alert slots: ${alerts?.alert_count ?? 0} (${alerts?.alert_percentage ?? 0}%) · Normal P(X < ${alerts?.threshold?.toFixed(2) ?? 0}) = ${((alerts?.normal_approx_prob ?? 0) * 100).toFixed(2)}%`}
          exportFilename="normal_approximation_alerts.png"
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={normalCurve} margin={{ top: 12, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" type="number" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <ReferenceLine
                  x={alerts?.threshold}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                  label={{ value: `Cutoff ${alerts?.threshold?.toFixed(2)}`, fill: '#DC2626', fontSize: 11, position: 'top' }}
                />
                <Area type="monotone" dataKey="pdf" name="Normal PDF N(μ, σ²)" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} isAnimationActive={false} />
                <Area type="monotone" dataKey="alert_pdf" name="Alert Tail Region" stroke="#DC2626" fill="#DC2626" fillOpacity={0.45} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Day x Hour Heatmap */}
      <div className="control-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Spatiotemporal Reliability Heatmap (Day × Hour)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hourly mean active nodes across the 7-day monitoring horizon
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#2E9E5B]" />Healthy (≥9)</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#EAB308]" />Degraded (8–8.9)</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#E8871E]" />Critical (7–7.9)</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#DC2626]" />Failure risk (&lt;7)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[780px] space-y-1.5">
            <div className="grid grid-cols-[110px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-slate-500 text-center font-mono">
              <div className="text-left">Date</div>
              {Array.from({ length: 24 }).map((_, h) => (
                <div key={h}>{String(h).padStart(2, '0')}</div>
              ))}
            </div>
            {days.map((d) => (
              <div key={d.day} className="grid grid-cols-[110px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">{d.label}</div>
                {Array.from({ length: 24 }).map((_, h) => {
                  const cell = cellMap[`${d.day}-${h}`]
                  return (
                    <div
                      key={h}
                      title={cell ? `${d.day} ${String(h).padStart(2, '0')}:00 — Mean ${cell.mean_nodes} (${cell.level})` : 'No data'}
                      className="h-7 rounded-md flex items-center justify-center text-[10px] font-semibold text-white transition-transform hover:scale-105 cursor-default"
                      style={{ backgroundColor: cell ? cell.color : '#CBD5E1' }}
                    >
                      {cell ? cell.mean_nodes.toFixed(1) : '–'}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Reliability Alerts */}
      <div className="control-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
            Recent Reliability Alert Slots (X &lt; {alerts?.threshold?.toFixed(2)})
          </h3>
          <span className="text-xs font-semibold text-[#DC2626]">
            {alerts?.alert_count ?? 0} total alert slots ({alerts?.alert_percentage ?? 0}%)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
              <tr>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Cluster</th>
                <th className="py-2 px-3">Active Nodes</th>
                <th className="py-2 px-3">PDR (%)</th>
                <th className="py-2 px-3">Latency (ms)</th>
                <th className="py-2 px-3">Battery (%)</th>
                <th className="py-2 px-3">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentAlerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No alert slots triggered at k = {kSigma.toFixed(1)}.
                  </td>
                </tr>
              ) : (
                recentAlerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 font-mono">{a.timestamp}</td>
                    <td className="py-2 px-3">{a.cluster_id}</td>
                    <td className="py-2 px-3 font-bold text-[#DC2626]">{a.nodes_active} / 10</td>
                    <td className="py-2 px-3">{a.pdr_percent.toFixed(1)}%</td>
                    <td className="py-2 px-3">{a.latency_ms.toFixed(1)} ms</td>
                    <td className="py-2 px-3">{a.battery_percent.toFixed(1)}%</td>
                    <td className="py-2 px-3"><LevelBadge level={a.level} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
