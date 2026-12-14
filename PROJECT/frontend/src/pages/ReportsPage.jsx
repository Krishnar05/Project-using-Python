import React, { useEffect, useState } from 'react'
import { Download, FileSpreadsheet, FileText } from 'lucide-react'
import { api } from '../api/client'
import { CardSkeleton } from '../components/UiPrimitives'
import { downloadCsv, downloadReportPdf } from '../utils/export'

export default function ReportsPage({ summary, kSigma, notify }) {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .getReport({ k: kSigma, m: 6, target: 0.99 })
      .then((res) => {
        if (active) setReport(res)
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [summary?.total_records, kSigma, notify])

  const handleDownloadCsv = async () => {
    try {
      const res = await api.getReadings({ limit: 2000, offset: 0, order: 'asc' })
      downloadCsv(res.readings || [], 'sensor_reliability_full_report_data.csv')
      notify('Downloaded full telemetry CSV.')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  if (loading && !report) {
    return <CardSkeleton height="h-96" />
  }

  if (!report) return null

  const { moments, mgf, reliability, chernoff, alerts, optimization } = report

  return (
    <div className="space-y-5">
      {/* Report Header & Export Buttons */}
      <div className="control-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Automated Analytics Report · Generated {report.generated_at}
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
            {report.project_title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadReportPdf(report)
              notify('PDF report downloaded.')
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2563EB] text-white hover:bg-blue-700 transition-colors shadow-sm"
          >
            <FileText className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2E9E5B] text-white hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Summary Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="control-card p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            1. Moments &amp; Distributional Parameters
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Total Records</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{report.summary.total_records}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Node Reliability p̂</div>
              <div className="text-base font-bold text-[#2563EB]">{moments.p_hat.toFixed(4)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Expectation E(X)</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{moments.expected_x.toFixed(4)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Variance / Std Dev</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {moments.variance.toFixed(4)} / {moments.std_dev.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Skewness</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{moments.skewness.toFixed(4)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500">Excess Kurtosis</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">{moments.excess_kurtosis.toFixed(4)}</div>
            </div>
          </div>
        </div>

        <div className="control-card p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            2. Network Reliability &amp; Optimization Highlights
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>k-out-of-n Reliability R(≥6 of 10)</span>
              <span className="font-mono font-bold text-[#2E9E5B]">{(reliability.r_6_of_10 * 100).toFixed(3)}%</span>
            </li>
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Series Reliability (p̂¹⁰)</span>
              <span className="font-mono font-semibold">{(reliability.series_reliability * 100).toFixed(3)}%</span>
            </li>
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Parallel Reliability 1 − (1 − p̂)¹⁰</span>
              <span className="font-mono font-semibold">{(reliability.parallel_reliability * 100).toFixed(6)}%</span>
            </li>
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Alert Slots (X &lt; {alerts.threshold.toFixed(2)}, k={alerts.k_sigma})</span>
              <span className="font-mono font-bold text-[#DC2626]">{alerts.alert_count} ({alerts.alert_percentage}%)</span>
            </li>
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Normal Approximation P(X &lt; Threshold)</span>
              <span className="font-mono font-semibold">{(alerts.normal_approx_prob * 100).toFixed(2)}%</span>
            </li>
            <li className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Min Deployed Nodes (m=6, R≥0.99)</span>
              <span className="font-mono font-bold text-[#2563EB]">{optimization.redundancy.min_n} nodes</span>
            </li>
            <li className="flex justify-between py-1.5">
              <span>Optimum Transmit Power (R(≥8 of 10)≥0.95)</span>
              <span className="font-mono font-bold text-[#E8871E]">
                {optimization.power.optimal.feasible ? `${optimization.power.optimal.optimal_power} (Life ${optimization.power.optimal.relative_lifetime_pct}%)` : 'Infeasible'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Direct vs MGF + Chernoff Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="control-card p-5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-3">
            3. Direct vs MGF Moment Verification
          </h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
              <tr>
                <th className="py-2 px-3">Metric</th>
                <th className="py-2 px-3">Direct</th>
                <th className="py-2 px-3">MGF</th>
                <th className="py-2 px-3">|Diff|</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(mgf.comparison || []).map((row) => (
                <tr key={row.metric}>
                  <td className="py-2 px-3 font-medium">{row.metric}</td>
                  <td className="py-2 px-3 font-mono">{row.direct_value.toFixed(6)}</td>
                  <td className="py-2 px-3 font-mono text-[#2563EB]">{row.mgf_value.toFixed(6)}</td>
                  <td className="py-2 px-3 font-mono text-[#2E9E5B]">{row.abs_diff.toExponential(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="control-card p-5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-3">
            4. Chernoff Upper Bounds Summary
          </h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
              <tr>
                <th className="py-2 px-3">Tail Event</th>
                <th className="py-2 px-3">Exact P(X ≤ a)</th>
                <th className="py-2 px-3">Chernoff Bound</th>
                <th className="py-2 px-3">t*</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(chernoff.bounds || []).map((b) => (
                <tr key={b.a}>
                  <td className="py-2 px-3 font-semibold">X ≤ {b.a}</td>
                  <td className="py-2 px-3 font-mono">{b.exact_tail.toFixed(6)}</td>
                  <td className="py-2 px-3 font-mono text-[#E8871E]">{b.chernoff_bound.toFixed(6)}</td>
                  <td className="py-2 px-3 font-mono">{b.optimal_t.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
