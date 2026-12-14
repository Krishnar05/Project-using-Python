import React from 'react'
import { Award, BookOpen, CheckCircle2, Cpu, GraduationCap, Users } from 'lucide-react'
import MathFormula from '../components/MathFormula'

const TEAM = [
  { name: 'S.V.N. Sreedevi', regNo: '192311218' },
  { name: 'Boreddy Lavanya', regNo: '192311131' },
  { name: 'D. Sasikala Reddy', regNo: '192311186' },
]

export default function AboutPage() {
  return (
    <div className="space-y-5">
      {/* Project Header Banner */}
      <div className="control-card p-6 bg-gradient-to-br from-[#0B1A33] via-[#102344] to-[#173361] text-white border-none">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 text-xs font-semibold mb-3">
          <BookOpen className="w-3.5 h-3.5" />
          Probability and Statistics (UBA0902)
        </div>
        <h2 className="text-xl sm:text-2xl font-bold leading-snug">
          Modelling and Optimization of Reliability in IoT-Based Sensor Networks Using Random Variables, Moment Generating Functions and Statistical Performance Measures
        </h2>
        <p className="text-sm text-slate-300 mt-2 max-w-3xl">
          SensorReliability AI is a stochastic control-room analytics platform that models active IoT cluster node counts as discrete random variables, verifies moments via Moment Generating Functions, bounds failure tails with Chernoff inequalities, and optimizes redundancy &amp; transmit power in real time.
        </p>
      </div>

      {/* Objectives & Methodology */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="control-card p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2E9E5B]" />
            Project Objectives
          </h3>
          <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <li className="flex gap-2">
              <span className="font-bold text-[#2563EB]">01.</span>
              <span>Model the number of working sensor nodes X ∈ {'{0,…,10}'} in 15-minute intervals as a discrete random variable governed by time-varying Binomial(n, p(t)) dynamics.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-[#2563EB]">02.</span>
              <span>Construct the empirical PMF, estimate node availability p̂ = E(X)/n, and evaluate goodness-of-fit against Binomial(10, p̂) and Normal N(μ, σ²) approximations.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-[#2563EB]">03.</span>
              <span>Derive raw and central moments from the Moment Generating Function M_X(t) and establish tight Chernoff upper bounds on rare failure-risk tail events.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-[#2563EB]">04.</span>
              <span>Optimize cluster node redundancy and transmit power allocation to satisfy target k-out-of-n reliability while maximizing battery lifetime.</span>
            </li>
          </ul>
        </div>

        <div className="control-card p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#2563EB]" />
            Core Mathematical Framework
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 overflow-x-auto">
              <MathFormula display tex="P(X = x) = \frac{f(x)}{N}, \quad \sum_{x=0}^{10} P(X=x) = 1, \quad \hat{p} = \frac{\mathbb{E}[X]}{n}" />
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 overflow-x-auto">
              <MathFormula display tex="M_X(t) = \sum_{x=0}^{n} e^{tx} P(X=x), \quad \text{Var}(X) = M_X''(0) - [M_X'(0)]^2" />
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 overflow-x-auto">
              <MathFormula display tex="R(m) = \sum_{x=m}^{n} P(X=x), \quad P(X \le a) \le \min_{t > 0} e^{ta} M_X(-t)" />
            </div>
          </div>
        </div>
      </div>

      {/* Team, Guide, Course */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="control-card p-5 lg:col-span-2">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-[#2563EB]" />
            Project Team Members
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {TEAM.map((member) => (
              <div
                key={member.regNo}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700"
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white">{member.name}</div>
                <div className="text-xs font-mono text-[#2563EB] dark:text-blue-400 mt-1">
                  Reg. No: {member.regNo}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="control-card p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4 text-[#2E9E5B]" />
            </div>
            <div>
              <div className="text-xs uppercase font-semibold text-slate-500">Project Guide</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Dr. Mary Jeya Jothi
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div>
              <div className="text-xs uppercase font-semibold text-slate-500">Course</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Probability and Statistics (UBA0902)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
