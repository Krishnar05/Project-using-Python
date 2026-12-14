import React, { useCallback, useEffect, useState } from 'react'
import {
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
  Download,
  PlusCircle,
  Radio,
  Router,
  Search,
  Upload,
} from 'lucide-react'
import { api } from '../api/client'
import { KpiCard, LevelBadge } from '../components/UiPrimitives'
import { downloadCsv } from '../utils/export'

export default function CollectionPage({ summary, onDataChanged, notify }) {
  const [readings, setReadings] = useState([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const limit = 15
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [loadingTable, setLoadingTable] = useState(false)

  // Manual form state
  const [form, setForm] = useState({
    timestamp: new Date().toISOString().slice(0, 16),
    cluster_id: 'CLUSTER-A1',
    nodes_active: 9,
    pdr_percent: 96.5,
    latency_ms: 25.4,
    battery_percent: 84.0,
  })
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadTable = useCallback(async () => {
    setLoadingTable(true)
    try {
      const res = await api.getReadings({
        limit,
        offset,
        search,
        level: levelFilter,
        source: sourceFilter,
        order: 'desc',
      })
      setReadings(res.readings || [])
      setTotal(res.total || 0)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setLoadingTable(false)
    }
  }, [offset, search, levelFilter, sourceFilter, notify])

  useEffect(() => {
    loadTable()
  }, [loadTable])

  const handleAddReading = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.addReading(form)
      notify('New sensor reading added and all Python statistics recomputed.')
      setOffset(0)
      await Promise.all([loadTable(), onDataChanged()])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await api.uploadCsv(file)
      notify(res.message)
      setOffset(0)
      await Promise.all([loadTable(), onDataChanged()])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleExportAll = async () => {
    try {
      const res = await api.getReadings({ limit: 2000, offset: 0, order: 'asc' })
      downloadCsv(res.readings || [], 'sensor_reliability_dataset.csv')
      notify('Exported full dataset as CSV.')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleSampleCsv = () => {
    const sample = [
      {
        timestamp: '2026-03-08 00:00:00',
        cluster_id: 'CLUSTER-A1',
        nodes_active: 9,
        pdr_percent: 96.8,
        latency_ms: 26.2,
        battery_percent: 82.5,
      },
      {
        timestamp: '2026-03-08 00:15:00',
        cluster_id: 'CLUSTER-A1',
        nodes_active: 7,
        pdr_percent: 89.4,
        latency_ms: 41.0,
        battery_percent: 82.1,
      },
    ]
    downloadCsv(sample, 'sample_sensor_upload.csv')
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))
  const currentPage = Math.floor(offset / limit) + 1

  return (
    <div className="space-y-5">
      {/* Hardware & Telemetry Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          title="Sensor Cluster Topology"
          value="10 Nodes / Slot"
          sublabel="15-min telemetry intervals · CLUSTER-A1"
          icon={Radio}
          iconBg="bg-blue-50 dark:bg-blue-950/60"
          iconColor="text-[#2563EB] dark:text-blue-400"
        />
        <KpiCard
          title="Gateway Link Quality (Avg PDR)"
          value={`${summary?.avg_pdr ?? 0}%`}
          sublabel={`Mean latency ${summary?.avg_latency ?? 0} ms`}
          icon={Router}
          iconBg="bg-emerald-50 dark:bg-emerald-950/60"
          iconColor="text-[#2E9E5B] dark:text-emerald-400"
        />
        <KpiCard
          title="Cluster Battery Health"
          value={`${summary?.avg_battery ?? 0}%`}
          sublabel="Slow drift modeled across 7-day window"
          icon={BatteryCharging}
          iconBg="bg-amber-50 dark:bg-amber-950/60"
          iconColor="text-[#EAB308] dark:text-amber-400"
        />
      </div>

      {/* Add Record Form & CSV Ingestion */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <form onSubmit={handleAddReading} className="control-card p-5 xl:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#2563EB]" />
                Add Sensor Reading Manually
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Appends a user reading to SQLite and triggers immediate Python recomputation
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Timestamp</label>
              <input
                type="datetime-local"
                value={form.timestamp}
                onChange={(e) => setForm({ ...form, timestamp: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Cluster ID</label>
              <input
                type="text"
                value={form.cluster_id}
                onChange={(e) => setForm({ ...form, cluster_id: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Active Nodes X (0–10)</label>
              <input
                type="number"
                min={0}
                max={10}
                value={form.nodes_active}
                onChange={(e) => setForm({ ...form, nodes_active: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">PDR (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.pdr_percent}
                onChange={(e) => setForm({ ...form, pdr_percent: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Latency (ms)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={form.latency_ms}
                onChange={(e) => setForm({ ...form, latency_ms: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Battery (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.battery_percent}
                onChange={(e) => setForm({ ...form, battery_percent: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#2563EB] text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <PlusCircle className="w-4 h-4" />
              {submitting ? 'Saving...' : 'Submit Reading'}
            </button>
          </div>
        </form>

        {/* CSV Upload & Export Card */}
        <div className="control-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#2E9E5B]" />
              Bulk CSV Ingestion &amp; Export
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Upload a CSV containing <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">nodes_active</code> (0–10) and optional <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">timestamp</code>, <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">pdr_percent</code>, <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">latency_ms</code>, <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 rounded">battery_percent</code>.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="w-full flex flex-col items-center justify-center px-4 py-5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-[#2563EB] hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors">
              <Upload className="w-5 h-5 text-[#2563EB] mb-1.5" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {uploading ? 'Uploading & Recomputing...' : 'Choose CSV File to Upload'}
              </span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" disabled={uploading} />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSampleCsv}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Sample CSV
              </button>
              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Paginated & Searchable Readings Table */}
      <div className="control-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Recorded Telemetry Slots ({total.toLocaleString()} matching)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              15-minute slot observations stored in SQLite
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search timestamp, cluster..."
                value={search}
                onChange={(e) => {
                  setOffset(0)
                  setSearch(e.target.value)
                }}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-48"
              />
            </div>
            <select
              value={levelFilter}
              onChange={(e) => {
                setOffset(0)
                setLevelFilter(e.target.value)
              }}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Levels</option>
              <option value="Healthy">Healthy (≥9)</option>
              <option value="Degraded">Degraded (8)</option>
              <option value="Critical">Critical (7)</option>
              <option value="Failure risk">Failure risk (≤6)</option>
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => {
                setOffset(0)
                setSourceFilter(e.target.value)
              }}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Sources</option>
              <option value="synthetic">Synthetic</option>
              <option value="user">User-added</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 uppercase">
              <tr>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Cluster</th>
                <th className="py-2.5 px-3">Active Nodes (X)</th>
                <th className="py-2.5 px-3">PDR (%)</th>
                <th className="py-2.5 px-3">Latency (ms)</th>
                <th className="py-2.5 px-3">Battery (%)</th>
                <th className="py-2.5 px-3">Level</th>
                <th className="py-2.5 px-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loadingTable ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">Loading sensor readings...</td>
                </tr>
              ) : readings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">No readings match your filters.</td>
                </tr>
              ) : (
                readings.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-500">#{r.id}</td>
                    <td className="py-2.5 px-3 font-mono">{r.timestamp}</td>
                    <td className="py-2.5 px-3 font-medium">{r.cluster_id}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.nodes_active} / 10</td>
                    <td className="py-2.5 px-3">{r.pdr_percent.toFixed(1)}%</td>
                    <td className="py-2.5 px-3">{r.latency_ms.toFixed(1)} ms</td>
                    <td className="py-2.5 px-3">{r.battery_percent.toFixed(1)}%</td>
                    <td className="py-2.5 px-3"><LevelBadge level={r.level} /></td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${r.source === 'user' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                        {r.source}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={offset + limit >= total}
              onClick={() => setOffset(offset + limit)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
