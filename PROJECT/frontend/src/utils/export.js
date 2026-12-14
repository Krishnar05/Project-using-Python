import { jsPDF } from 'jspdf'

export function downloadCsv(rows, filename = 'sensor_reliability_readings.csv') {
  if (!rows || !rows.length) return
  const headers = Object.keys(rows[0])
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? ''
          const str = String(val).replace(/"/g, '""')
          return /[",\n]/.test(str) ? `"${str}"` : str
        })
        .join(',')
    ),
  ]
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function downloadChartPng(containerEl, filename = 'chart.png', title = '') {
  if (!containerEl) return false
  const svg = containerEl.querySelector('svg.recharts-surface') || containerEl.querySelector('svg')
  if (!svg) return false

  const rect = svg.getBoundingClientRect()
  const width = Math.max(rect.width || 720, 600)
  const height = Math.max(rect.height || 360, 300)

  const cloned = svg.cloneNode(true)
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  cloned.setAttribute('width', String(width))
  cloned.setAttribute('height', String(height))

  const xml = new XMLSerializer().serializeToString(cloned)
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  const img = new Image()
  img.onload = () => {
    const padTop = title ? 44 : 20
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = (height + padTop + 20) * 2
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height + padTop + 20)

    if (title) {
      ctx.fillStyle = '#0B1A33'
      ctx.font = '600 15px Inter, system-ui, sans-serif'
      ctx.fillText(title, 20, 28)
    }

    ctx.drawImage(img, 0, padTop, width, height)
    URL.revokeObjectURL(url)

    canvas.toBlob((pngBlob) => {
      if (!pngBlob) return
      const dlUrl = URL.createObjectURL(pngBlob)
      const a = document.createElement('a')
      a.href = dlUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(dlUrl)
    }, 'image/png')
  }
  img.src = url
  return true
}

export function downloadReportPdf(report) {
  if (!report) return
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  let y = 48

  const addLine = (text, opts = {}) => {
    const { size = 10, bold = false, color = [30, 41, 59], gap = 15 } = opts
    if (y > 770) {
      doc.addPage()
      y = 48
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
    const lines = doc.splitTextToSize(text, pageW - 84)
    doc.text(lines, 42, y)
    y += lines.length * (size + 3) + (gap - size)
  }

  doc.setFillColor(11, 26, 51)
  doc.rect(0, 0, pageW, 76, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('SensorReliability AI — Statistical & Reliability Report', 42, 34)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`Generated: ${report.generated_at}  |  Stochastic Reliability Control for IoT Sensor Networks`, 42, 54)

  y = 102
  addLine(report.project_title, { size: 11, bold: true, color: [11, 26, 51], gap: 18 })

  const s = report.summary
  const m = report.moments
  addLine('1. Core Statistical Summary', { size: 13, bold: true, color: [37, 99, 235], gap: 18 })
  addLine(`Total Records: ${s.total_records} (${s.synthetic_records} synthetic, ${s.user_records} user-added)`)
  addLine(`Expected Active Nodes E(X): ${m.expected_x}   |   Second Moment E(X^2): ${m.expected_x2}`)
  addLine(`Variance Var(X): ${m.variance}   |   Std Deviation (sigma): ${m.std_dev}`)
  addLine(`Skewness: ${m.skewness}   |   Excess Kurtosis: ${m.excess_kurtosis}   |   Estimated Node Reliability p-hat: ${m.p_hat}`)

  y += 6
  addLine('2. Moment Generating Function Verification (Direct vs MGF)', { size: 13, bold: true, color: [37, 99, 235], gap: 18 })
  for (const row of report.mgf.comparison || []) {
    addLine(`${row.metric} (${row.symbol}): Direct = ${row.direct_value}, MGF = ${row.mgf_value}, |Diff| = ${row.abs_diff}`)
  }

  y += 6
  addLine('3. Network Reliability & Alert Performance', { size: 13, bold: true, color: [37, 99, 235], gap: 18 })
  addLine(`k-out-of-n Reliability R(>=6 of 10): ${(report.reliability.r_6_of_10 * 100).toFixed(2)}%   |   R(>=8 of 10): ${(report.reliability.r_8_of_10 * 100).toFixed(2)}%`)
  addLine(`Series Reliability (p^n): ${report.reliability.series_reliability}   |   Parallel Reliability (1-(1-p)^n): ${report.reliability.parallel_reliability}`)
  addLine(`Alert Rule (X < E(X) - ${report.alerts.k_sigma}*sigma = ${report.alerts.threshold}): ${report.alerts.alert_count} slots (${report.alerts.alert_percentage}%)`)
  addLine(`Normal Approximation P(X < Threshold): ${(report.alerts.normal_approx_prob * 100).toFixed(2)}%`)

  y += 6
  addLine('4. Chernoff Tail Bounds P(X <= a) <= min_{t>0} e^(ta) M_X(-t)', { size: 13, bold: true, color: [37, 99, 235], gap: 18 })
  for (const b of report.chernoff.bounds || []) {
    addLine(`a = ${b.a}: Exact Tail = ${b.exact_tail}, Chernoff Bound = ${b.chernoff_bound} (t* = ${b.optimal_t})`)
  }

  y += 6
  addLine('5. Stochastic Optimization Recommendations', { size: 13, bold: true, color: [37, 99, 235], gap: 18 })
  const red = report.optimization.redundancy
  const pwr = report.optimization.power
  addLine(`Redundancy Optimization (m=${red.m_required}, target=${red.target_reliability}): Minimum Deployed Nodes n = ${red.min_n} (R = ${red.optimal_reliability})`)
  if (pwr.optimal.feasible) {
    addLine(`Transmit Power Optimization (m=${pwr.m_required} of ${pwr.n_nodes}, target=${pwr.target_reliability}): Optimal Power = ${pwr.optimal.optimal_power}, p = ${pwr.optimal.p_delivery}, Relative Lifetime = ${pwr.optimal.relative_lifetime_pct}%`)
  }

  doc.save('SensorReliability_AI_Report.pdf')
}
