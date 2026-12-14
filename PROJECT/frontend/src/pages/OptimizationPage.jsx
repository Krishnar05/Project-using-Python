import React, { useEffect, useState } from 'react'
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Battery, CheckCircle2, Cpu, Sliders } from 'lucide-react'
import { api } from '../api/client'
import { ChartCard } from '../components/UiPrimitives'
import MathFormula from '../components/MathFormula'

export default function OptimizationPage({ summary, notify }) {
  // Redundancy controls
  const [mReq, setMReq] = useState(6)
  const [targetRed, setTargetRed] = useState(0.99)
  const [redundancyData, setRedundancyData] = useState(null)

  // Power controls
  const [nPower, setNPower] = useState(10)
  const [mPower, setMPower] = useState(8)
  const [targetPower, setTargetPower] = useState(0.95)
  const [powerSetting, setPowerSetting] = useState(0.65)
  const [powerData, setPowerData] = useState(null)

  useEffect(() => {
    let active = true
    api
      .optimizeRedundancy({ m: mReq, target: targetRed })
      .then((res) => {
        if (active) setRedundancyData(res)
      })
      .catch((err) => notify(err.message, 'error'))
    return () => {
      active = false
    }
  }, [mReq, targetRed, summary?.p_hat, notify])

  useEffect(() => {
    let active = true
    const clampedM = Math.min(mPower, nPower)
    api
      .optimizePower({ m: clampedM, n: nPower, target: targetPower, power: powerSetting })
      .then((res) => {
        if (active) setPowerData(res)
      })
      .catch((err) => notify(err.message, 'error'))
    return () => {
      active = false
    }
  }, [mPower, nPower, targetPower, powerSetting, notify])

  const redCurve = redundancyData?.curve || []
  const minN = redundancyData?.min_n
  const optRedPt = redCurve.find((c) => c.n === minN)

  const pwrCurve = powerData?.curve || []
  const optPwr = powerData?.optimal

  return (
    <div className="space-y-5">
      {/* Recommendation Banner Card */}
      <div className="control-card p-5 bg-gradient-to-r from-[#0B1A33] to-[#13284A] text-white border-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Stochastic Optimization Recommendation
            </div>
            <h3 className="text-lg font-bold">
              Deploy Minimum <span className="text-emerald-400">{minN ?? '—'} nodes</span> for{' '}
              {mReq}-of-n ≥ {(targetRed * 100).toFixed(1)}% · Set Transmit Power ≈{' '}
              <span className="text-amber-300">
                {optPwr?.feasible ? `${optPwr.optimal_power}` : 'Infeasible'}
              </span>
            </h3>
            <p className="text-xs text-slate-300">
              Using observed node reliability p̂ = {redundancyData?.p_node?.toFixed(4) ?? '—'}, deploying{' '}
              {minN ?? '—'} nodes yields R = {redundancyData?.optimal_reliability ? (redundancyData.optimal_reliability * 100).toFixed(3) : '—'}%.
              {optPwr?.feasible
                ? ` At power ${optPwr.optimal_power}, cluster R(≥${Math.min(mPower, nPower)} of ${nPower}) = ${(optPwr.reliability * 100).toFixed(2)}% with ${optPwr.relative_lifetime_pct}% relative battery lifetime.`
                : ' Target power reliability requires increasing n or lowering target.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl bg-white/10 px-4 py-2.5">
              <div className="text-[11px] text-slate-300">Min Deployed Nodes</div>
              <div className="text-xl font-bold text-emerald-400">{minN ?? '—'} nodes</div>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-2.5">
              <div className="text-[11px] text-slate-300">Optimum Tx Power</div>
              <div className="text-xl font-bold text-amber-300">
                {optPwr?.feasible ? `${(optPwr.optimal_power * 100).toFixed(1)}%` : 'N/A'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Two Interactive Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Panel 1: Redundancy Optimization */}
        <div className="space-y-4">
          <div className="control-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#2563EB]" />
                  A. Node Redundancy Optimization
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Find minimum deployed cluster size n meeting R(X ≥ m) ≥ target
                </p>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
              <MathFormula tex={`n^* = \\min\\left\\{ n \\ge m : \\sum_{x=m}^{n} \\binom{n}{x} \\hat{p}^x (1-\\hat{p})^{n-x} \\ge R_{\\text{target}} \\right\\}`} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Required Working Nodes (m)</span>
                  <span className="font-mono font-bold text-[#2563EB]">{mReq}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={1}
                  value={mReq}
                  onChange={(e) => setMReq(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Target Reliability R</span>
                  <span className="font-mono font-bold text-[#2E9E5B]">{(targetRed * 100).toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={0.999}
                  step={0.005}
                  value={targetRed}
                  onChange={(e) => setTargetRed(Number(e.target.value))}
                  className="w-full accent-[#2E9E5B]"
                />
              </div>
            </div>
          </div>

          <ChartCard
            title={`Redundancy Curve: Minimum n = ${minN ?? '—'}`}
            subtitle={`Reliability R(≥${mReq} of n) at p̂ = ${redundancyData?.p_node?.toFixed(4) ?? '—'}`}
            exportFilename="redundancy_optimization.png"
          >
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={redCurve} margin={{ top: 14, right: 18, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="n" tick={{ fontSize: 11, fill: '#64748B' }} label={{ value: 'Deployed Nodes (n)', position: 'insideBottom', offset: -2, fontSize: 11, fill: '#64748B' }} />
                  <YAxis domain={[0.5, 1.0]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <ReferenceLine
                    y={targetRed}
                    stroke="#DC2626"
                    strokeDasharray="4 4"
                    label={{ value: `Target ${targetRed}`, fill: '#DC2626', fontSize: 11, position: 'insideBottomRight' }}
                  />
                  {minN && (
                    <ReferenceLine
                      x={minN}
                      stroke="#2E9E5B"
                      strokeDasharray="4 4"
                      label={{ value: `min n=${minN}`, fill: '#2E9E5B', fontSize: 11, position: 'top' }}
                    />
                  )}
                  <Line type="monotone" dataKey="reliability" name="R(X ≥ m)" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} />
                  {optRedPt && (
                    <ReferenceDot x={optRedPt.n} y={optRedPt.reliability} r={6} fill="#2E9E5B" stroke="#fff" strokeWidth={2} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        {/* Panel 2: Transmit Power Optimization */}
        <div className="space-y-4">
          <div className="control-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#E8871E]" />
                  B. Transmit Power vs Battery Lifetime Trade-off
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Minimize Tx power while guaranteeing R(≥{Math.min(mPower, nPower)} of {nPower}) ≥ {(targetPower * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs overflow-x-auto">
              <MathFormula tex="p(P) = 0.55 + 0.44 \cdot \frac{1 - e^{-4P}}{1 - e^{-4}}" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Cluster Nodes (n)</span>
                  <span className="font-mono font-bold text-[#2563EB]">{nPower}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={16}
                  step={1}
                  value={nPower}
                  onChange={(e) => {
                    const nextN = Number(e.target.value)
                    setNPower(nextN)
                    if (mPower > nextN) setMPower(nextN)
                  }}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Required Active (m)</span>
                  <span className="font-mono font-bold text-[#2563EB]">{Math.min(mPower, nPower)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={nPower}
                  step={1}
                  value={Math.min(mPower, nPower)}
                  onChange={(e) => setMPower(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Target Reliability R</span>
                  <span className="font-mono font-bold text-[#2E9E5B]">{(targetPower * 100).toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0.80}
                  max={0.995}
                  step={0.005}
                  value={targetPower}
                  onChange={(e) => setTargetPower(Number(e.target.value))}
                  className="w-full accent-[#2E9E5B]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Manual Power Probe (P)</span>
                  <span className="font-mono font-bold text-[#E8871E]">{powerSetting.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1.0}
                  step={0.05}
                  value={powerSetting}
                  onChange={(e) => setPowerSetting(Number(e.target.value))}
                  className="w-full accent-[#E8871E]"
                />
              </div>
            </div>

            {powerData?.current_setting && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Battery className="w-3.5 h-3.5 text-[#2E9E5B]" />
                  Probe P={powerData.current_setting.power}: R = {(powerData.current_setting.reliability * 100).toFixed(2)}%, Lifetime = {powerData.current_setting.relative_lifetime_pct}%
                </span>
                <span className={`font-semibold ${powerData.current_setting.meets_target ? 'text-[#2E9E5B]' : 'text-[#DC2626]'}`}>
                  {powerData.current_setting.meets_target ? 'Meets Target' : 'Below Target'}
                </span>
              </div>
            )}
          </div>

          <ChartCard
            title={`Power–Lifetime Trade-off (Optimum P* = ${optPwr?.feasible ? optPwr.optimal_power : 'N/A'})`}
            subtitle="Network Reliability (left axis) vs Relative Battery Lifetime % (right axis)"
            exportFilename="power_lifetime_tradeoff.png"
          >
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={pwrCurve} margin={{ top: 14, right: 16, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="power" tick={{ fontSize: 11, fill: '#64748B' }} label={{ value: 'Normalized Transmit Power (P)', position: 'insideBottom', offset: -2, fontSize: 11, fill: '#64748B' }} />
                  <YAxis yAxisId="left" domain={[0, 1]} tick={{ fontSize: 11, fill: '#2563EB' }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#2E9E5B' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine yAxisId="left" y={targetPower} stroke="#DC2626" strokeDasharray="4 4" />
                  {optPwr?.feasible && (
                    <ReferenceLine
                      yAxisId="left"
                      x={optPwr.optimal_power}
                      stroke="#E8871E"
                      strokeDasharray="4 4"
                      label={{ value: `Opt ${optPwr.optimal_power}`, fill: '#E8871E', fontSize: 11, position: 'top' }}
                    />
                  )}
                  <Line yAxisId="left" type="monotone" dataKey="reliability" name="Reliability R" stroke="#2563EB" strokeWidth={2.5} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="relative_lifetime_pct" name="Relative Lifetime (%)" stroke="#2E9E5B" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      </div>
    </div>
  )
}
