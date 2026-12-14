import React, { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { ChartCard } from '../components/UiPrimitives'

export default function VisualizationPage({
  hourly,
  pmf,
  mgf,
  chernoff,
  reliability,
  alerts,
  summary,
  notify,
}) {
  const [redOpt, setRedOpt] = useState(null)
  const [pwrOpt, setPwrOpt] = useState(null)

  useEffect(() => {
    Promise.all([
      api.optimizeRedundancy({ m: 6, target: 0.99 }),
      api.optimizePower({ m: 8, n: 10, target: 0.95, power: 0.65 }),
    ])
      .then(([r, p]) => {
        setRedOpt(r)
        setPwrOpt(p)
      })
      .catch((err) => notify(err.message, 'error'))
  }, [summary?.total_records, notify])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="1. Hourly Node Availability (00:00–23:00)"
          subtitle="Color-coded availability profile with E(X) − kσ threshold"
          exportFilename="gallery_hourly_availability.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly?.hourly || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} interval={3} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <ReferenceLine y={hourly?.threshold} stroke="#DC2626" strokeDasharray="4 4" />
                <Bar dataKey="mean_nodes" name="Mean Active Nodes" radius={[4, 4, 0, 0]}>
                  {(hourly?.hourly || []).map((e) => (
                    <Cell key={e.hour} fill={e.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="2. Empirical PMF vs Binomial(10, p̂)"
          subtitle="Discrete probability distribution across active states"
          exportFilename="gallery_pmf_binomial.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pmf?.distribution || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="probability" name="Empirical P(X=x)" radius={[4, 4, 0, 0]}>
                  {(pmf?.distribution || []).map((e) => (
                    <Cell key={e.x} fill={e.color} />
                  ))}
                </Bar>
                <Line type="monotone" dataKey="binomial_pmf" name="Binomial Fit" stroke="#0B1A33" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="3. Moment Generating Function ln M_X(t)"
          subtitle="Log-MGF empirical vs Binomial theoretical curve"
          exportFilename="gallery_mgf_curve.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mgf?.curve || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="log_empirical_mgf" name="Empirical ln M(t)" stroke="#2563EB" strokeWidth={2.2} dot={false} />
                <Line type="monotone" dataKey="log_binomial_mgf" name="Binomial ln M(t)" stroke="#E8871E" strokeDasharray="4 4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="4. Chernoff Bound vs Exact Tail P(X ≤ a)"
          subtitle="Exponential MGF tail bounds for a = 3..7"
          exportFilename="gallery_chernoff_bounds.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chernoff?.bounds || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="a" tickFormatter={(v) => `a=${v}`} tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="exact_tail" name="Exact Tail" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="chernoff_bound" name="Chernoff Bound" fill="#E8871E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="5. k-out-of-n Reliability R(m) = P(X ≥ m)"
          subtitle="Empirical vs Binomial survival curves across thresholds"
          exportFilename="gallery_k_out_of_n.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reliability?.k_out_of_n || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="empirical_reliability" name="Empirical" fill="#2E9E5B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="binomial_reliability" name="Binomial" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="6. Normal Approximation N(μ, σ²) Alert Region"
          subtitle="Continuous Gaussian approximation with shaded alert tail"
          exportFilename="gallery_normal_approximation.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={alerts?.normal_curve || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="x" type="number" domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Area type="monotone" dataKey="pdf" name="Normal PDF" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} />
                <Area type="monotone" dataKey="alert_pdf" name="Alert Region" stroke="#DC2626" fill="#DC2626" fillOpacity={0.45} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="7. Redundancy Scaling Curve (m=6, Target=0.99)"
          subtitle={`Minimum nodes needed: n* = ${redOpt?.min_n ?? '—'}`}
          exportFilename="gallery_redundancy_scaling.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={redOpt?.curve || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="n" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis domain={[0.5, 1]} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <ReferenceLine y={0.99} stroke="#DC2626" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="reliability" name="R(≥6 of n)" stroke="#2563EB" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="8. Transmit Power vs Lifetime Trade-off"
          subtitle={`Optimum power for R(≥8 of 10)≥0.95: P* = ${pwrOpt?.optimal?.optimal_power ?? '—'}`}
          exportFilename="gallery_power_tradeoff.png"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pwrOpt?.curve || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="power" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis yAxisId="l" domain={[0, 1]} tick={{ fontSize: 10, fill: '#2563EB' }} />
                <YAxis yAxisId="r" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: '#2E9E5B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line yAxisId="l" type="monotone" dataKey="reliability" name="Reliability" stroke="#2563EB" strokeWidth={2.2} dot={false} />
                <Line yAxisId="r" type="monotone" dataKey="relative_lifetime_pct" name="Lifetime %" stroke="#2E9E5B" strokeWidth={2.2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  )
}
