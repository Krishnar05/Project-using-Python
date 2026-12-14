import React, { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import MathFormula from '../components/MathFormula'
import { CardSkeleton, ChartCard, KpiCard } from '../components/UiPrimitives'
import { CheckCircle2, Cpu, FunctionSquare, Shield } from 'lucide-react'

export default function MgfPage({ mgf, chernoff, moments, loading }) {
  const [logScale, setLogScale] = useState(true)

  if (loading && !mgf) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
      </div>
    )
  }

  const curve = mgf?.curve || []
  const comparison = mgf?.comparison || []
  const bounds = chernoff?.bounds || []

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Normalization M_X(0)"
          value={mgf?.m_zero?.toFixed(6) ?? '1.000000'}
          sublabel="Verified Σ e^(0·x) P(x) = 1"
          icon={CheckCircle2}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
        />
        <KpiCard
          title="First Derivative M'(0)"
          value={mgf?.m_prime_0?.toFixed(6) ?? '0.000000'}
          sublabel={`Matches E(X) = ${moments?.expected_x?.toFixed(6) ?? 0}`}
          icon={FunctionSquare}
          iconBg="bg-blue-50 dark:bg-blue-950/60"
          iconColor="text-[#2563EB] dark:text-blue-400"
        />
        <KpiCard
          title="Second Derivative M''(0)"
          value={mgf?.m_double_prime_0?.toFixed(6) ?? '0.000000'}
          sublabel={`Matches E(X²) = ${moments?.expected_x2?.toFixed(6) ?? 0}`}
          icon={Cpu}
          iconBg="bg-amber-50 dark:bg-amber-950/60"
          iconColor="text-[#EAB308] dark:text-amber-400"
        />
        <KpiCard
          title="MGF Variance M''(0) − [M'(0)]²"
          value={mgf?.var_mgf?.toFixed(6) ?? '0.000000'}
          sublabel={`Matches Var(X) = ${moments?.variance?.toFixed(6) ?? 0}`}
          icon={Shield}
          iconBg="bg-orange-50 dark:bg-orange-950/60"
          iconColor="text-[#E8871E] dark:text-orange-400"
        />
      </div>

      {/* KaTeX Mathematical Formulation Card */}
      <div className="control-card p-5">
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-3">
          Moment Generating Function &amp; Chernoff Tail Theory
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-2">
            <div className="font-semibold text-slate-700 dark:text-slate-200">Empirical &amp; Binomial MGF</div>
            <div className="overflow-x-auto py-1">
              <MathFormula display tex="M_X(t) = \mathbb{E}[e^{tX}] = \sum_{x=0}^{10} e^{tx} P(X=x), \quad t \in [-1, 1]" />
            </div>
            <div className="overflow-x-auto py-1">
              <MathFormula display tex="M_{\text{Bin}}(t) = (q + \hat{p} e^t)^n, \quad q = 1 - \hat{p}" />
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-2">
            <div className="font-semibold text-slate-700 dark:text-slate-200">Moment Extraction &amp; Chernoff Bound</div>
            <div className="overflow-x-auto py-1">
              <MathFormula display tex="\mathbb{E}[X] = M_X'(0), \quad \text{Var}(X) = M_X''(0) - [M_X'(0)]^2" />
            </div>
            <div className="overflow-x-auto py-1">
              <MathFormula display tex="P(X \le a) \le \min_{t > 0} e^{ta} M_X(-t)" />
            </div>
          </div>
        </div>
      </div>

      {/* MGF Curve + Direct vs MGF Comparison Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="Moment Generating Function M_X(t) vs Binomial MGF"
          subtitle="Evaluated across t ∈ [−1, 1] with M(0) = 1 reference"
          exportFilename="mgf_curve.png"
          action={
            <button
              type="button"
              onClick={() => setLogScale((v) => !v)}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400"
            >
              {logScale ? 'Log Scale (ln M)' : 'Linear Scale'}
            </button>
          }
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curve} margin={{ top: 12, right: 16, left: -4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="t" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine x={0} stroke="#94A3B8" strokeDasharray="4 4" />
                <ReferenceLine y={logScale ? 0 : 1} stroke="#2E9E5B" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey={logScale ? 'log_empirical_mgf' : 'empirical_mgf'}
                  name={logScale ? 'Empirical ln M_X(t)' : 'Empirical M_X(t)'}
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey={logScale ? 'log_binomial_mgf' : 'binomial_mgf'}
                  name={logScale ? 'Binomial ln M(t)' : 'Binomial M(t)'}
                  stroke="#E8871E"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="control-card p-5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-1">
            Direct Formula vs MGF Numerical Verification
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            5-point central finite difference derivatives around t = 0 confirm equivalence to &lt; 10⁻⁴
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Metric</th>
                  <th className="py-2.5 px-3">Formula</th>
                  <th className="py-2.5 px-3">Direct</th>
                  <th className="py-2.5 px-3">From MGF</th>
                  <th className="py-2.5 px-3">|Diff|</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {comparison.map((row) => (
                  <tr key={row.metric} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{row.metric}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{row.symbol}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold">{row.direct_value.toFixed(6)}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{row.mgf_value.toFixed(6)}</td>
                    <td className="py-2.5 px-3 font-mono text-emerald-600 dark:text-emerald-400">{row.abs_diff.toExponential(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Chernoff Bound Chart + Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="Chernoff Upper Bound vs Exact Lower Tail P(X ≤ a)"
          subtitle="Failure-risk tail probability bounds for thresholds a = 3..7"
          exportFilename="chernoff_bounds.png"
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bounds} margin={{ top: 12, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="a" tickFormatter={(v) => `a = ${v}`} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="exact_tail" name="Exact Tail P(X ≤ a)" fill="#2563EB" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="chernoff_bound" name="MGF Chernoff Bound" fill="#E8871E" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="control-card p-5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white mb-1">
            Chernoff Bound Optimization Table (a = 3..7)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Optimal exponent t* minimizing e^(ta) M_X(−t) computed with SciPy
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Threshold (a)</th>
                  <th className="py-2.5 px-3">Exact P(X ≤ a)</th>
                  <th className="py-2.5 px-3">Chernoff Bound</th>
                  <th className="py-2.5 px-3">Optimal t*</th>
                  <th className="py-2.5 px-3">Binomial Tail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bounds.map((b) => (
                  <tr key={b.a} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold">X ≤ {b.a}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{b.exact_tail.toFixed(6)}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#E8871E]">{b.chernoff_bound.toFixed(6)}</td>
                    <td className="py-2.5 px-3 font-mono">{b.optimal_t.toFixed(3)}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{b.binomial_tail.toFixed(6)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
