import React, { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Database,
  Info,
  RefreshCw,
  ShieldCheck,
  Sigma,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CardSkeleton, ChartCard, EmptyState, KpiCard, LevelBadge } from '../components/UiPrimitives'

export default function DashboardPage({
  summary,
  hourly,
  pmf,
  loading,
  onRefresh,
  onNavigate,
}) {
  const [selectedHour, setSelectedHour] = useState(null)
  const [showPmfModal, setShowPmfModal] = useState(false)

  if (loading && !summary) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <CardSkeleton key={i} height="h-32" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <CardSkeleton height="h-96" />
          <CardSkeleton height="h-96" />
        </div>
      </div>
    )
  }

  if (!summary || summary.total_records === 0) {
    return <EmptyState title="No sensor records found" description="Reset the demo dataset or upload telemetry records to populate the control room." />
  }

  const hourlyList = hourly?.hourly || []
  const pmfDist = pmf?.distribution || []
  const threshold = hourly?.threshold ?? summary.alert_threshold

  const lowestHoursData = hourlyList.filter((h) => h.is_lowest)

  return (
    <div className="space-y-5">
      {/* Blue Info Banner */}
      <div className="rounded-[16px] bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
            <span className="font-semibold text-[#0B1A33] dark:text-white">
              Demonstration Dataset Active (Sample / Synthetic Data)
            </span>{' '}
            — Currently analyzing <span className="font-semibold">{summary.total_records}</span> records (
            {summary.synthetic_records} reproducible synthetic records + {summary.user_records} user-added).
            All probability, expectation, variance, MGF and reliability metrics are dynamically computed in Python.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#2563EB] text-white hover:bg-blue-700 transition-colors shrink-0 self-start sm:self-center shadow-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Row of 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard
          title="Total Sensor Records"
          value={summary.total_records.toLocaleString()}
          sublabel={`${summary.synthetic_records} demo · ${summary.user_records} user`}
          icon={Database}
          iconBg="bg-blue-50 dark:bg-blue-950/60"
          iconColor="text-[#2563EB] dark:text-blue-400"
        />
        <KpiCard
          title="Expected Working Nodes E(X)"
          value={summary.expected_x.toFixed(3)}
          sublabel={`p̂ = ${(summary.p_hat * 100).toFixed(2)}% of ${summary.n_nodes} nodes`}
          icon={Activity}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
        />
        <KpiCard
          title="Variance Var(X)"
          value={summary.variance.toFixed(4)}
          sublabel={`E(X²) = ${summary.expected_x2.toFixed(3)}`}
          icon={TrendingUp}
          iconBg="bg-amber-50 dark:bg-amber-950/60"
          iconColor="text-[#EAB308] dark:text-amber-400"
        />
        <KpiCard
          title="Std Deviation σ"
          value={summary.std_dev.toFixed(4)}
          sublabel={`Alert cutoff < ${summary.alert_threshold.toFixed(2)} (k=${summary.k_sigma})`}
          icon={Sigma}
          iconBg="bg-orange-50 dark:bg-orange-950/60"
          iconColor="text-[#E8871E] dark:text-orange-400"
        />
        <KpiCard
          title="Network Reliability R(≥6 of 10)"
          value={`${(summary.r_6_of_10 * 100).toFixed(2)}%`}
          sublabel="k-out-of-n threshold"
          icon={ShieldCheck}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
          badge={
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-[#DC2626] dark:bg-red-950/80 dark:text-red-300">
              <AlertTriangle className="w-3 h-3" />
              Alerts: {summary.alert_count} ({summary.alert_percentage}%)
            </span>
          }
        />
      </div>

      {/* Two Main Charts Side by Side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Chart A: Hourly Node Availability */}
        <ChartCard
          title="Hourly Node Availability (00:00–23:00)"
          subtitle="Mean active nodes by hour · Dashed line = E(X) − kσ threshold · Tap bar to inspect"
          exportFilename="hourly_node_availability.png"
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={hourlyList}
                margin={{ top: 18, right: 16, left: -10, bottom: 4 }}
                onClick={(state) => {
                  if (state && state.activePayload && state.activePayload[0]) {
                    setSelectedHour(state.activePayload[0].payload)
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  interval={2}
                />
                <YAxis
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.08)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 text-xs space-y-1">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-3">
                          <span>Hour {d.label}</span>
                          <LevelBadge level={d.level} />
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">
                          Mean Active Nodes: <span className="font-semibold">{d.mean_nodes}</span> / 10 ({d.availability_pct}%)
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Range: {d.min_nodes}–{d.max_nodes} · PDR: {d.mean_pdr}% · Latency: {d.mean_latency} ms
                        </div>
                        {d.is_lowest && (
                          <div className="text-[#DC2626] font-semibold">Lowest-availability window marker</div>
                        )}
                      </div>
                    )
                  }}
                />
                <Bar dataKey="mean_nodes" radius={[5, 5, 0, 0]} cursor="pointer" isAnimationActive={false}>
                  {hourlyList.map((entry) => (
                    <Cell key={`h-${entry.hour}`} fill={entry.color} />
                  ))}
                </Bar>
                <ReferenceLine
                  y={threshold}
                  stroke="#DC2626"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  label={{
                    value: `Threshold ${threshold.toFixed(2)}`,
                    position: 'insideTopRight',
                    fill: '#DC2626',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                {lowestHoursData.map((item) => (
                  <ReferenceDot
                    key={`low-${item.hour}`}
                    x={item.label}
                    y={item.mean_nodes}
                    r={5}
                    fill="#DC2626"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#2E9E5B]" />Healthy (≥9)</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#EAB308]" />Degraded (8–8.9)</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#E8871E]" />Critical (7–7.9)</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" />Lowest / Risk</span>
            </div>
            {selectedHour && (
              <span className="font-medium text-[#2563EB] dark:text-blue-400">
                Selected {selectedHour.label}: {selectedHour.mean_nodes} nodes ({selectedHour.availability_pct}%)
              </span>
            )}
          </div>
        </ChartCard>

        {/* Chart B: Discrete Probability Distribution P(X = x) */}
        <ChartCard
          title="Discrete Probability Distribution P(X = x)"
          subtitle="Empirical PMF across working node states x = 0..10"
          exportFilename="discrete_pmf_distribution.png"
          action={
            <button
              type="button"
              onClick={() => setShowPmfModal(true)}
              className="text-xs font-semibold text-[#2563EB] hover:text-blue-700 dark:text-blue-400 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60"
            >
              View Table
            </button>
          }
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pmfDist} margin={{ top: 18, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="x"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  label={{ value: 'Active Nodes (X)', position: 'insideBottom', offset: -2, fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => v.toFixed(2)}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.08)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 text-xs space-y-1">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-3">
                          <span>X = {d.x} nodes</span>
                          <LevelBadge level={d.level} />
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">
                          P(X = {d.x}) = <span className="font-semibold">{d.probability.toFixed(4)}</span> ({d.frequency} slots)
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Binomial Fit: {d.binomial_pmf.toFixed(4)} · CDF: {d.cumulative_probability.toFixed(4)}
                        </div>
                      </div>
                    )
                  }}
                />
                <Bar dataKey="probability" radius={[5, 5, 0, 0]} isAnimationActive={false}>
                  {pmfDist.map((entry) => (
                    <Cell key={`x-${entry.x}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              Sum of probabilities = {pmf?.pmf_sum ?? 1}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('distribution')}
              className="font-semibold text-[#2563EB] hover:underline dark:text-blue-400"
            >
              Explore Binomial Fit &amp; CDF →
            </button>
          </div>
        </ChartCard>
      </div>

      {/* PMF Modal */}
      {showPmfModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Discrete PMF Frequency Table
                </h3>
                <p className="text-xs text-slate-500">
                  N = {pmf?.total_records} slots · Sum of P(X=x) = {pmf?.pmf_sum}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPmfModal(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Close
              </button>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 px-3">X</th>
                    <th className="py-2 px-3">Freq f(x)</th>
                    <th className="py-2 px-3">P(X = x)</th>
                    <th className="py-2 px-3">Binomial Fit</th>
                    <th className="py-2 px-3">CDF F(x)</th>
                    <th className="py-2 px-3">Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pmfDist.map((row) => (
                    <tr key={row.x} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-semibold">{row.x}</td>
                      <td className="py-2 px-3">{row.frequency}</td>
                      <td className="py-2 px-3 font-mono">{row.probability.toFixed(4)}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{row.binomial_pmf.toFixed(4)}</td>
                      <td className="py-2 px-3 font-mono">{row.cumulative_probability.toFixed(4)}</td>
                      <td className="py-2 px-3"><LevelBadge level={row.level} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
