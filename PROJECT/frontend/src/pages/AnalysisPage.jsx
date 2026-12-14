import React, { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { CardSkeleton, ChartCard } from '../components/UiPrimitives'

export default function AnalysisPage({ summary, moments, pmf, notify }) {
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const res = await api.getReadings({ limit: 1000, offset: 0, order: 'asc' })
        if (!active) return
        // Downsample lightly if huge, keep all 672 points cleanly
        const rows = (res.readings || []).map((r) => ({
          ...r,
          short_ts: r.timestamp.slice(5, 16),
        }))
        setSeries(rows)
      } catch (err) {
        notify(err.message, 'error')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [summary?.total_records, notify])

  if (loading && !series.length) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
      </div>
    )
  }

  const statRows = moments
    ? [
        ['Sample Size (N)', moments.total_records, 'Total 15-minute observation slots'],
        ['Expected Working Nodes E(X)', moments.expected_x.toFixed(4), 'First moment Σ x P(x)'],
        ['Second Moment E(X²)', moments.expected_x2.toFixed(4), 'Σ x² P(x)'],
        ['Variance Var(X)', moments.variance.toFixed(4), 'E(X²) − [E(X)]²'],
        ['Standard Deviation σ', moments.std_dev.toFixed(4), '√Var(X)'],
        ['Estimated Node Availability p̂', moments.p_hat.toFixed(4), 'E(X) / 10'],
        ['Binomial Model Variance n·p̂(1−p̂)', moments.binomial_variance.toFixed(4), 'Theoretical Binomial variance'],
        ['Skewness γ₁', moments.skewness.toFixed(4), 'E[(X−μ)³] / σ³'],
        ['Excess Kurtosis γ₂', moments.excess_kurtosis.toFixed(4), 'E[(X−μ)⁴] / σ⁴ − 3'],
        ['Min / Median / Max', `${moments.min_x} / ${moments.median_x} / ${moments.max_x}`, `IQR = ${moments.iqr_x}`],
      ]
    : []

  return (
    <div className="space-y-5">
      {/* Summary Statistics + Histogram */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="control-card p-5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-1">
            Descriptive &amp; Moment Statistics
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Computed dynamically in Python via NumPy &amp; SciPy
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 px-3">Measure</th>
                  <th className="py-2 px-3">Value</th>
                  <th className="py-2 px-3">Definition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {statRows.map(([name, val, defn]) => (
                  <tr key={name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{name}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{val}</td>
                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{defn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <ChartCard
          title="Frequency Histogram of Active Nodes (X)"
          subtitle="Observed slot counts across x = 0..10 colored by reliability level"
          exportFilename="active_nodes_histogram.png"
        >
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pmf?.distribution || []} margin={{ top: 12, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="frequency" name="Slot Count f(x)" radius={[5, 5, 0, 0]} isAnimationActive={false}>
                  {(pmf?.distribution || []).map((entry) => (
                    <Cell key={`hist-${entry.x}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Time Series of X */}
      <ChartCard
        title="Time Series of Active Working Sensor Nodes X(t)"
        subtitle={`7-day 15-minute slot trace with E(X) = ${summary?.expected_x?.toFixed(2)} and Alert Threshold = ${summary?.alert_threshold?.toFixed(2)}`}
        exportFilename="active_nodes_timeseries.png"
      >
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 12, right: 16, left: -10, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="short_ts" tick={{ fontSize: 10, fill: '#64748B' }} interval={95} />
              <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip />
              <ReferenceLine
                y={summary?.expected_x}
                stroke="#2563EB"
                strokeDasharray="4 4"
                label={{ value: 'E(X)', fill: '#2563EB', fontSize: 11, position: 'insideTopRight' }}
              />
              <ReferenceLine
                y={summary?.alert_threshold}
                stroke="#DC2626"
                strokeDasharray="4 4"
                label={{ value: 'Alert Threshold', fill: '#DC2626', fontSize: 11, position: 'insideBottomRight' }}
              />
              <Line
                type="monotone"
                dataKey="nodes_active"
                name="Active Nodes X"
                stroke="#2E9E5B"
                strokeWidth={1.6}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* PDR, Latency, Battery Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Packet Delivery Ratio (PDR %)" subtitle="Cluster link reliability over time" exportFilename="pdr_trend.png">
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="short_ts" tick={{ fontSize: 10, fill: '#64748B' }} interval={160} />
                <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area type="monotone" dataKey="pdr_percent" name="PDR %" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Network Latency (ms)" subtitle="End-to-end packet delay trace" exportFilename="latency_trend.png">
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="short_ts" tick={{ fontSize: 10, fill: '#64748B' }} interval={160} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="latency_ms" name="Latency (ms)" stroke="#E8871E" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Battery Discharge Drift (%)" subtitle="Slow multi-day energy depletion" exportFilename="battery_trend.png">
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="short_ts" tick={{ fontSize: 10, fill: '#64748B' }} interval={160} />
                <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area type="monotone" dataKey="battery_percent" name="Battery %" stroke="#2E9E5B" fill="#2E9E5B" fillOpacity={0.16} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  )
}
