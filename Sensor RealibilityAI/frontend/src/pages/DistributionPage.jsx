import React from 'react'
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import MathFormula from '../components/MathFormula'
import { CardSkeleton, ChartCard, KpiCard, LevelBadge } from '../components/UiPrimitives'
import { Activity, CheckCircle2, Percent, Sigma } from 'lucide-react'

export default function DistributionPage({ pmf, moments, loading }) {
  if (loading && !pmf) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <CardSkeleton height="h-80" />
        <CardSkeleton height="h-80" />
      </div>
    )
  }

  const dist = pmf?.distribution || []

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Estimated Availability p̂"
          value={`${((pmf?.p_hat || 0) * 100).toFixed(2)}%`}
          sublabel={`p̂ = E(X)/n = ${(pmf?.p_hat || 0).toFixed(4)}`}
          icon={Percent}
          iconBg="bg-blue-50 dark:bg-blue-950/60"
          iconColor="text-[#2563EB] dark:text-blue-400"
        />
        <KpiCard
          title="PMF Normalization"
          value={pmf?.pmf_sum?.toFixed(4) ?? '1.0000'}
          sublabel="Σ P(X = x) across x = 0..10"
          icon={CheckCircle2}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
        />
        <KpiCard
          title="Binomial Fit MAE"
          value={pmf?.binomial_fit_mae?.toFixed(5) ?? '0.00000'}
          sublabel={`RMSE = ${pmf?.binomial_fit_rmse?.toFixed(5) ?? '0.00000'}`}
          icon={Activity}
          iconBg="bg-amber-50 dark:bg-amber-950/60"
          iconColor="text-[#EAB308] dark:text-amber-400"
        />
        <KpiCard
          title="Dispersion Comparison"
          value={`${moments?.variance?.toFixed(3) ?? 0} vs ${moments?.binomial_variance?.toFixed(3) ?? 0}`}
          sublabel="Empirical Var(X) vs n·p̂(1−p̂)"
          icon={Sigma}
          iconBg="bg-orange-50 dark:bg-orange-950/60"
          iconColor="text-[#E8871E] dark:text-orange-400"
        />
      </div>

      {/* PMF + Binomial Overlay and CDF */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="Empirical PMF vs Binomial(n, p̂) Fit"
          subtitle="Bars show observed P(X = x); curve shows theoretical Binomial(10, p̂)"
          exportFilename="pmf_vs_binomial.png"
        >
          <div className="mb-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200">
            <MathFormula tex={`P_{\\text{Bin}}(X = x) = \\binom{10}{x} \\hat{p}^x (1 - \\hat{p})^{10 - x}, \\quad \\hat{p} = ${(pmf?.p_hat || 0).toFixed(4)}`} />
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dist} margin={{ top: 10, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="probability" name="Empirical P(X=x)" radius={[5, 5, 0, 0]} isAnimationActive={false}>
                  {dist.map((entry) => (
                    <Cell key={`pmf-${entry.x}`} fill={entry.color} />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="binomial_pmf"
                  name="Binomial(10, p̂)"
                  stroke="#0B1A33"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#2563EB', stroke: '#fff', strokeWidth: 1.5 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Cumulative Distribution Function F(x) = P(X ≤ x)"
          subtitle="Step-wise cumulative probability across active node states"
          exportFilename="cumulative_distribution_cdf.png"
        >
          <div className="mb-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200">
            <MathFormula tex={`F(x) = P(X \\le x) = \\sum_{i=0}^{x} P(X = i), \\quad F(10) = 1`} />
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dist} margin={{ top: 10, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="stepAfter"
                  dataKey="cumulative_probability"
                  name="CDF F(x)"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="#2563EB"
                  fillOpacity={0.16}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Full PMF Table */}
      <div className="control-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Complete PMF &amp; Binomial Goodness-of-Fit Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All values computed over N = {pmf?.total_records} slots
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Σ P(X = x) = {pmf?.pmf_sum}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 px-3">Working Nodes (x)</th>
                <th className="py-2.5 px-3">Frequency f(x)</th>
                <th className="py-2.5 px-3">Empirical P(X = x)</th>
                <th className="py-2.5 px-3">Binomial(10, p̂)</th>
                <th className="py-2.5 px-3">|Residual|</th>
                <th className="py-2.5 px-3">CDF F(x)</th>
                <th className="py-2.5 px-3">Reliability Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dist.map((r) => (
                <tr key={r.x} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.x}</td>
                  <td className="py-2.5 px-3">{r.frequency}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{r.probability.toFixed(6)}</td>
                  <td className="py-2.5 px-3 font-mono">{r.binomial_pmf.toFixed(6)}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{Math.abs(r.probability - r.binomial_pmf).toFixed(6)}</td>
                  <td className="py-2.5 px-3 font-mono">{r.cumulative_probability.toFixed(6)}</td>
                  <td className="py-2.5 px-3"><LevelBadge level={r.level} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
