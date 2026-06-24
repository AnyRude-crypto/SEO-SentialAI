/**
 * ReportPanel - Renders the final reevaluation report (before → after) and
 * provides a clean, downloadable standalone HTML report.
 *
 * Design goals:
 * - Self-contained: doesn't alter any existing layout/components.
 * - The download produces a polished, print-ready HTML file (Save as PDF works).
 */

import { useState } from 'react'
import {
  FileDown, ArrowRight, TrendingUp, CheckCircle2, Sparkles,
  FileText, ListChecks, Gauge, Cpu, Loader2
} from 'lucide-react'
import { buildReportHtml } from '../utils/reportTemplate'

function Delta({ current, projected, suffix = '' }) {
  const gain = Math.round((projected - current) * 10) / 10
  const positive = gain > 0
  return (
    <div className="flex items-center space-x-2">
      <span className="text-gray-500 font-medium">{Math.round(current)}{suffix}</span>
      <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
      <span className="font-bold text-forest">{Math.round(projected)}{suffix}</span>
      {positive && (
        <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-medium">
          +{gain}
        </span>
      )}
    </div>
  )
}

function ScoreRow({ label, current, projected }) {
  const pct = Math.min(100, projected)
  const curPct = Math.min(100, current)
  return (
    <div className="py-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-gray-700 capitalize">{label}</span>
        <Delta current={current} projected={projected} />
      </div>
      <div className="relative w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        {/* projected (light) */}
        <div className="absolute h-full rounded-full bg-green-200" style={{ width: `${pct}%` }} />
        {/* current (solid) */}
        <div className="absolute h-full rounded-full bg-navy" style={{ width: `${curPct}%` }} />
      </div>
    </div>
  )
}

export default function ReportPanel({ audit }) {
  const [downloading, setDownloading] = useState(false)
  const report = audit?.final_report

  if (!report || !report.summary) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">Detailed report not available for this audit.</p>
      </div>
    )
  }

  const { summary, seo_scores = {}, engine_projection = {}, current_snapshot = {},
          projected_snapshot = {}, change_plan = [] } = report

  const handleDownload = () => {
    setDownloading(true)
    try {
      const html = buildReportHtml(audit)
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const domain = (audit.url || 'site').replace(/^https?:\/\//, '').replace(/[^a-z0-9]/gi, '-').slice(0, 40)
      a.href = url
      a.download = `seo-geo-report-${domain}.html`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } finally {
      setTimeout(() => setDownloading(false), 600)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + download */}
      <div className="bg-gradient-to-r from-navy to-[#2c5282] rounded-xl p-6 text-white">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-start space-x-3">
            <Sparkles className="h-7 w-7 flex-shrink-0 mt-0.5 text-gold" />
            <div>
              <h2 className="text-xl font-bold">Reevaluation Report</h2>
              <p className="text-sm text-white/70 mt-0.5">
                How this page looks now vs. after your full action plan is applied
              </p>
            </div>
          </div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center space-x-2 bg-white text-navy font-medium px-4 py-2.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-70"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            <span>{downloading ? 'Preparing…' : 'Download Report'}</span>
          </button>
        </div>

        {/* Headline before → after */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
          <div className="bg-white/10 rounded-lg p-4 backdrop-blur-sm">
            <div className="flex items-center space-x-2 text-white/70 text-xs mb-1">
              <Gauge className="h-3.5 w-3.5" /><span>SEO Health</span>
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold">{Math.round(summary.health_score.current)}</span>
              <ArrowRight className="h-4 w-4 text-white/50" />
              <span className="text-2xl font-bold text-green-300">{Math.round(summary.health_score.projected)}</span>
            </div>
          </div>
          <div className="bg-white/10 rounded-lg p-4 backdrop-blur-sm">
            <div className="flex items-center space-x-2 text-white/70 text-xs mb-1">
              <Sparkles className="h-3.5 w-3.5" /><span>GEO Score</span>
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold">{Math.round(summary.geo_score.current)}</span>
              <ArrowRight className="h-4 w-4 text-white/50" />
              <span className="text-2xl font-bold text-green-300">{Math.round(summary.geo_score.projected)}</span>
            </div>
          </div>
          <div className="bg-white/10 rounded-lg p-4 backdrop-blur-sm">
            <div className="flex items-center space-x-2 text-white/70 text-xs mb-1">
              <ListChecks className="h-3.5 w-3.5" /><span>Planned Changes</span>
            </div>
            <span className="text-2xl font-bold">{summary.total_changes}</span>
          </div>
        </div>
      </div>

      {/* SEO + GEO projected scores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
            <Gauge className="h-5 w-5 mr-2 text-navy" /> SEO Category Projections
          </h3>
          {Object.entries(seo_scores).map(([k, v]) => (
            <ScoreRow key={k} label={k} current={v.current} projected={v.projected} />
          ))}
          <div className="flex items-center space-x-4 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
            <span className="flex items-center"><span className="w-3 h-2 rounded bg-navy mr-1.5" /> Current</span>
            <span className="flex items-center"><span className="w-3 h-2 rounded bg-green-200 mr-1.5" /> Projected</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
            <Cpu className="h-5 w-5 mr-2 text-purple-600" /> Per-Engine Projection
          </h3>
          {Object.keys(engine_projection).length > 0 ? (
            Object.entries(engine_projection).map(([k, v]) => (
              <ScoreRow key={k} label={v.label || k} current={v.current} projected={v.projected} />
            ))
          ) : (
            <p className="text-sm text-gray-500">No engine data available.</p>
          )}
        </div>
      </div>

      {/* Before / After page snapshot */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
          <FileText className="h-5 w-5 mr-2 text-navy" /> Page: Now vs. After
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Current */}
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Current</span>
            </div>
            <div className="p-4 space-y-3 text-sm">
              <SnapshotItem label="Title" value={current_snapshot.title?.content || '—'}
                meta={`${current_snapshot.title?.length || 0} chars · ${current_snapshot.title?.status}`} />
              <SnapshotItem label="Meta Description" value={current_snapshot.meta_description?.content || 'Missing'}
                meta={`${current_snapshot.meta_description?.length || 0} chars`} />
              <SnapshotItem label="Word Count" value={`${current_snapshot.word_count || 0} words`} />
              <SnapshotItem label="H1 / Hierarchy" value={`${current_snapshot.headings?.h1_count ?? 0} H1 · ${current_snapshot.headings?.structure_ok ? 'OK' : 'Issues'}`} />
              <SnapshotItem label="Images missing alt" value={`${current_snapshot.images?.missing_alt ?? 0} / ${current_snapshot.images?.total ?? 0}`} />
              <SnapshotItem label="GEO signals"
                value={`${current_snapshot.geo_signals?.statistics ?? 0} stats · ${current_snapshot.geo_signals?.authoritative_citations ?? 0} citations · ${current_snapshot.geo_signals?.attributed_quotes ?? 0} quotes`} />
            </div>
          </div>
          {/* Projected */}
          <div className="rounded-lg border border-green-200 overflow-hidden">
            <div className="bg-green-50 px-4 py-2 border-b border-green-200">
              <span className="text-xs font-semibold text-green-700 uppercase tracking-wide">After Recommendations</span>
            </div>
            <div className="p-4 space-y-3 text-sm">
              <ProjItem label="Title" target={projected_snapshot.title?.target} changed={projected_snapshot.title?.fixed} />
              <ProjItem label="Meta Description" target={projected_snapshot.meta_description?.target} changed={projected_snapshot.meta_description?.fixed} />
              <ProjItem label="Word Count" target={projected_snapshot.word_count?.target} changed={projected_snapshot.word_count?.fixed} />
              <ProjItem label="H1 / Hierarchy" target={projected_snapshot.headings?.target} changed={projected_snapshot.headings?.fixed} />
              <ProjItem label="Images" target={projected_snapshot.images?.target} changed={projected_snapshot.images?.fixed} />
              <ProjItem label="GEO signals" target={projected_snapshot.geo_signals?.target} changed={projected_snapshot.geo_signals?.fixed} />
            </div>
          </div>
        </div>
      </div>

      {/* Change plan */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
          <ListChecks className="h-5 w-5 mr-2 text-navy" /> Implementation Plan ({change_plan.length})
        </h3>
        <div className="space-y-3">
          {change_plan.map((c, i) => (
            <div key={i} className="flex items-start space-x-3 p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-navy text-white flex items-center justify-center text-xs font-bold">
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 text-sm">{c.change}</p>
                {c.how && <p className="text-sm text-gray-500 mt-1">{c.how}</p>}
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs px-2 py-0.5 rounded bg-purple-100 text-purple-700 font-medium">{c.area}</span>
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${c.type === 'GEO' ? 'bg-indigo-100 text-indigo-700' : 'bg-blue-100 text-blue-700'}`}>{c.type}</span>
                  {c.expected_gain && <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700 font-medium">{c.expected_gain}</span>}
                  {c.effort && <span className="text-xs text-gray-400">{c.effort}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function SnapshotItem({ label, value, meta }) {
  return (
    <div>
      <span className="text-gray-400 text-xs">{label}</span>
      <p className="text-gray-800 break-words">{value}</p>
      {meta && <p className="text-xs text-gray-400">{meta}</p>}
    </div>
  )
}

function ProjItem({ label, target, changed }) {
  return (
    <div>
      <div className="flex items-center space-x-1.5">
        <span className="text-gray-400 text-xs">{label}</span>
        {changed
          ? <span className="text-xs text-amber font-medium">· to change</span>
          : <CheckCircle2 className="h-3.5 w-3.5 text-forest" />}
      </div>
      <p className="text-gray-700">{target}</p>
    </div>
  )
}
