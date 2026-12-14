import React, { useCallback, useEffect, useState } from 'react'
import { api } from './api/client'
import Sidebar, { NAV_ITEMS } from './components/Sidebar'
import TopBar from './components/TopBar'
import { ToastBanner } from './components/UiPrimitives'
import DashboardPage from './pages/DashboardPage'
import CollectionPage from './pages/CollectionPage'
import AnalysisPage from './pages/AnalysisPage'
import DistributionPage from './pages/DistributionPage'
import MgfPage from './pages/MgfPage'
import PredictionPage from './pages/PredictionPage'
import OptimizationPage from './pages/OptimizationPage'
import VisualizationPage from './pages/VisualizationPage'
import ReportsPage from './pages/ReportsPage'
import AboutPage from './pages/AboutPage'

export default function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [kSigma, setKSigma] = useState(1.0)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)

  const [summary, setSummary] = useState(null)
  const [hourly, setHourly] = useState(null)
  const [pmf, setPmf] = useState(null)
  const [moments, setMoments] = useState(null)
  const [mgf, setMgf] = useState(null)
  const [reliability, setReliability] = useState(null)
  const [chernoff, setChernoff] = useState(null)
  const [alerts, setAlerts] = useState(null)
  const [heatmap, setHeatmap] = useState(null)

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    const root = document.documentElement
    if (darkMode) root.classList.add('dark')
    else root.classList.remove('dark')
  }, [darkMode])

  const loadAnalytics = useCallback(
    async (kVal = kSigma) => {
      setLoading(true)
      try {
        const [s, h, p, mo, mg, rel, ch, al, hm] = await Promise.all([
          api.getSummary({ k: kVal }),
          api.getHourly(kVal),
          api.getPmf(),
          api.getMoments(),
          api.getMgf(),
          api.getReliability(kVal),
          api.getChernoff(),
          api.getAlerts(kVal, 25),
          api.getHeatmap(),
        ])
        setSummary(s)
        setHourly(h)
        setPmf(p)
        setMoments(mo)
        setMgf(mg)
        setReliability(rel)
        setChernoff(ch)
        setAlerts(al)
        setHeatmap(hm)
      } catch (err) {
        notify(err.message || 'Failed to load analytics from Python backend.', 'error')
      } finally {
        setLoading(false)
      }
    },
    [kSigma, notify]
  )

  useEffect(() => {
    loadAnalytics(kSigma)
  }, [loadAnalytics, kSigma])

  const handleReset = async () => {
    setLoading(true)
    try {
      const res = await api.resetDataset()
      notify(res.message)
      await loadAnalytics(kSigma)
    } catch (err) {
      notify(err.message, 'error')
      setLoading(false)
    }
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0]

  return (
    <div className="min-h-screen bg-[#F4F6FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex-1 lg:pl-[248px] min-w-0 flex flex-col">
        <TopBar
          title={currentNav.label}
          subtitle={currentNav.subtitle}
          summary={summary}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onRefresh={() => loadAnalytics(kSigma)}
          onReset={handleReset}
          onOpenMobileMenu={() => setMobileOpen(true)}
          loading={loading}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardPage
              summary={summary}
              hourly={hourly}
              pmf={pmf}
              loading={loading}
              onRefresh={() => loadAnalytics(kSigma)}
              onNavigate={setActivePage}
            />
          )}
          {activePage === 'collection' && (
            <CollectionPage
              summary={summary}
              onDataChanged={() => loadAnalytics(kSigma)}
              notify={notify}
            />
          )}
          {activePage === 'analysis' && (
            <AnalysisPage
              summary={summary}
              moments={moments}
              pmf={pmf}
              notify={notify}
            />
          )}
          {activePage === 'distribution' && (
            <DistributionPage
              pmf={pmf}
              moments={moments}
              loading={loading}
            />
          )}
          {activePage === 'mgf' && (
            <MgfPage
              mgf={mgf}
              chernoff={chernoff}
              moments={moments}
              loading={loading}
            />
          )}
          {activePage === 'prediction' && (
            <PredictionPage
              reliability={reliability}
              alerts={alerts}
              heatmap={heatmap}
              kSigma={kSigma}
              onChangeK={setKSigma}
              loading={loading}
            />
          )}
          {activePage === 'optimization' && (
            <OptimizationPage
              summary={summary}
              notify={notify}
            />
          )}
          {activePage === 'visualization' && (
            <VisualizationPage
              hourly={hourly}
              pmf={pmf}
              mgf={mgf}
              chernoff={chernoff}
              reliability={reliability}
              alerts={alerts}
              summary={summary}
              notify={notify}
            />
          )}
          {activePage === 'reports' && (
            <ReportsPage
              summary={summary}
              kSigma={kSigma}
              notify={notify}
            />
          )}
          {activePage === 'about' && <AboutPage />}
        </main>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
