/**
 * Competitive Analysis Page - Combined content gap analysis + AI visibility check.
 * 
 * Flow:
 * 1. Select category (site type) from dropdown
 * 2. Select your URL from filtered audited URLs
 * 3. Select competitor URLs (multi-select with "Select All")
 * 4. Enter search query
 * 5. Runs both competitive gap analysis AND AI visibility check
 */

import { useState } from 'react'
import {
  Loader2, Globe, Search, BarChart3, TrendingUp, AlertTriangle,
  Lightbulb, Target, Layers, FileText, ChevronDown, ChevronUp,
  Eye, CheckCircle, XCircle, Cpu, Check, X
} from 'lucide-react'
import { runCompetitiveGap, checkVisibility } from '../api'

// ─── Helper Components ────────────────────────────────────────────────────────

function ScoreBar({ label, value, max = 1, color = 'bg-navy' }) {
  const pct = Math.min((value / max) * 100, 100)
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-600">{label}</span>
        <span className="font-medium text-gray-900">{typeof value === 'number' ? value.toFixed(3) : value}</span>
      </div>
      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function GapCard({ gap, index }) {
  const [expanded, setExpanded] = useState(false)
  const severity = gap.gap_score >= 0.7 ? 'high' : gap.gap_score >= 0.4 ? 'medium' : 'low'
  const severityColors = {
    high: 'border-red-200 bg-red-50',
    medium: 'border-amber-200 bg-amber-50',
    low: 'border-blue-200 bg-blue-50',
  }
  const severityBadge = {
    high: 'bg-red-100 text-red-700',
    medium: 'bg-amber-100 text-amber-700',
    low: 'bg-blue-100 text-blue-700',
  }

  return (
    <div className={`rounded-xl border p-4 ${severityColors[severity]}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1 min-w-0">
          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-gray-800 text-white flex items-center justify-center text-xs font-bold">
            {index + 1}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-900 text-sm">{gap.topic_hint}</p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className={`px-2 py-0.5 text-xs font-medium rounded ${severityBadge[severity]}`}>
                Gap: {(gap.gap_score * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
        <button onClick={() => setExpanded(!expanded)} className="text-gray-400 hover:text-gray-600 ml-2">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>
      {expanded && gap.content && (
        <div className="mt-3 pl-10 text-sm text-gray-700 bg-white/60 rounded-lg p-3">{gap.content}</div>
      )}
    </div>
  )
}

function RecommendationCard({ rec }) {
  const impactColors = {
    high: 'bg-red-100 text-red-700',
    medium: 'bg-amber-100 text-amber-700',
    low: 'bg-blue-100 text-blue-700',
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-navy to-blue-600 text-white flex items-center justify-center text-sm font-bold">
          {rec.priority}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900">{rec.action}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className={`px-2 py-0.5 text-xs font-medium rounded ${impactColors[rec.impact] || 'bg-gray-100 text-gray-700'}`}>
              {rec.impact} impact
            </span>
            {rec.estimated_words_needed && (
              <span className="px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 font-medium">
                ~{rec.estimated_words_needed} words
              </span>
            )}
          </div>
          {rec.rationale && <p className="text-sm text-gray-500 mt-2">{rec.rationale}</p>}
        </div>
      </div>
    </div>
  )
}

// ─── Multi-Select Dropdown Component ─────────────────────────────────────────

function MultiSelect({ options, selected, onChange, placeholder, disabled }) {
  const [open, setOpen] = useState(false)
  const allSelected = selected.length === options.length && options.length > 0

  const toggleAll = () => {
    if (allSelected) onChange([])
    else onChange(options.map(o => o.value))
  }

  const toggle = (value) => {
    if (selected.includes(value)) onChange(selected.filter(v => v !== value))
    else onChange([...selected, value])
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-left flex items-center justify-between bg-white disabled:opacity-50 disabled:cursor-not-allowed focus:ring-2 focus:ring-navy/20 focus:border-navy outline-none"
      >
        <span className={selected.length > 0 ? 'text-gray-900' : 'text-gray-400'}>
          {selected.length > 0 ? `${selected.length} URL${selected.length > 1 ? 's' : ''} selected` : placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {options.length > 1 && (
            <button
              type="button"
              onClick={toggleAll}
              className="w-full px-4 py-2 text-left text-sm font-medium text-navy hover:bg-blue-50 border-b border-gray-100 flex items-center space-x-2"
            >
              <div className={`w-4 h-4 rounded border flex items-center justify-center ${allSelected ? 'bg-navy border-navy' : 'border-gray-300'}`}>
                {allSelected && <Check className="h-3 w-3 text-white" />}
              </div>
              <span>Select All ({options.length})</span>
            </button>
          )}
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
            >
              <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${selected.includes(opt.value) ? 'bg-navy border-navy' : 'border-gray-300'}`}>
                {selected.includes(opt.value) && <Check className="h-3 w-3 text-white" />}
              </div>
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
          {options.length === 0 && (
            <p className="px-4 py-3 text-sm text-gray-400">No URLs available</p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function CompetitiveAnalysis() {
  // Form state
  const [myUrl, setMyUrl] = useState('')
  const [competitorInputs, setCompetitorInputs] = useState([''])
  const [query, setQuery] = useState('')
  const [provider, setProvider] = useState('groq')

  // Results state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [gapResults, setGapResults] = useState(null)
  const [visibilityResults, setVisibilityResults] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')

  // Competitor URL management
  const addCompetitor = () => {
    if (competitorInputs.length < 10) {
      setCompetitorInputs([...competitorInputs, ''])
    }
  }
  const removeCompetitor = (index) => {
    if (competitorInputs.length > 1) {
      setCompetitorInputs(competitorInputs.filter((_, i) => i !== index))
    }
  }
  const updateCompetitor = (index, value) => {
    const updated = [...competitorInputs]
    updated[index] = value
    setCompetitorInputs(updated)
  }

  // Get valid competitor URLs (non-empty)
  const competitorUrls = competitorInputs.filter(u => u.trim())

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!query.trim() || !myUrl.trim() || competitorUrls.length === 0) return

    setLoading(true)
    setError('')
    setGapResults(null)
    setVisibilityResults(null)

    console.log('[COMPETITIVE] Submitting analysis:')
    console.log('  Query:', query.trim())
    console.log('  My URL:', myUrl.trim())
    console.log('  Competitor URLs:', competitorUrls)
    console.log('  Provider:', provider)

    try {
      console.log('[COMPETITIVE] Starting parallel requests...')
      const [gapData, visData] = await Promise.all([
        runCompetitiveGap({
          query: query.trim(),
          my_url: myUrl.trim(),
          competitor_urls: competitorUrls,
        }).catch(err => {
          console.error('[COMPETITIVE] Gap analysis failed:', err.response?.status, err.response?.data || err.message)
          return null
        }),
        checkVisibility({
          query: query.trim(),
          target_url: myUrl.trim(),
          provider,
          num_results: 20,
        }).catch(err => {
          console.error('[COMPETITIVE] Visibility check failed:', err.response?.status, err.response?.data || err.message)
          return null
        }),
      ])
      console.log('[COMPETITIVE] Gap results:', gapData)
      console.log('[COMPETITIVE] Visibility results:', visData)
      setGapResults(gapData)
      setVisibilityResults(visData)
      setActiveTab('overview')

      if (!gapData && !visData) {
        setError('Both analyses failed. Check browser console for details.')
      }
    } catch (err) {
      console.error('[COMPETITIVE] Unexpected error:', err)
      setError(
        err.response?.data?.detail ||
        'Analysis failed. Check the URLs and try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'visibility', label: `AI Visibility${visibilityResults ? ` (#${visibilityResults.target_rank || '—'})` : ''}` },
    { id: 'gaps', label: `Content Gaps (${gapResults?.gaps?.length || 0})` },
    { id: 'recommendations', label: `Recommendations (${gapResults?.recommendations?.length || 0})` },
  ]

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <header className="text-center mb-8">
        <div className="badge-pill mb-4">Sentinel AI | Competitive Gap Engine</div>
        <h1 className="text-3xl md:text-4xl font-bold text-navy mb-3 tracking-tight">
          Competitive Analysis + <span className="gradient-text">AI Visibility</span>
        </h1>
        <p className="text-gray-500 max-w-xl mx-auto">
          Compare your content against competitors and check AI search visibility for a given query.
          Enter your URL, add competitor URLs, and provide a search query.
        </p>
      </header>

      {/* Form */}
      <form onSubmit={handleSubmit} className="glass-card !p-6 mb-8">
        {/* Row 1: Query */}
        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            <Search className="inline h-4 w-4 mr-1 -mt-0.5" />
            Search Query / Topic
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g., "best vehicle info sites in india", "car service near me"'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/20 focus:border-navy outline-none"
            disabled={loading}
          />
        </div>

        {/* Row 2: My URL + Provider */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Globe className="inline h-4 w-4 mr-1 -mt-0.5" />
              Your URL
            </label>
            <input
              type="text"
              value={myUrl}
              onChange={(e) => setMyUrl(e.target.value)}
              placeholder="https://yoursite.com/page"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/20 focus:border-navy outline-none"
              disabled={loading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Cpu className="inline h-4 w-4 mr-1 -mt-0.5" />
              AI Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-navy/20 focus:border-navy outline-none"
              disabled={loading}
            >
              <option value="groq">⚡ Groq (Free/Fast)</option>
              <option value="anthropic">🧠 Claude (Paid)</option>
            </select>
          </div>
        </div>

        {/* Row 3: Competitor URLs */}
        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            <Layers className="inline h-4 w-4 mr-1 -mt-0.5" />
            Competitor URLs <span className="text-gray-400 font-normal">(up to 10)</span>
          </label>
          <div className="space-y-2">
            {competitorInputs.map((url, index) => (
              <div key={index} className="flex items-center space-x-2">
                <div className="relative flex-1">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => updateCompetitor(index, e.target.value)}
                    placeholder={`https://competitor${index + 1}.com`}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/20 focus:border-navy outline-none"
                    disabled={loading}
                  />
                </div>
                {competitorInputs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCompetitor(index)}
                    className="p-2 text-gray-400 hover:text-crimson transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {competitorInputs.length < 10 && (
            <button
              type="button"
              onClick={addCompetitor}
              className="mt-2 flex items-center text-sm text-navy hover:text-navy/80 transition-colors"
            >
              <Check className="h-4 w-4 mr-1" />
              Add competitor
            </button>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !query.trim() || !myUrl.trim() || competitorUrls.length === 0}
          className="w-full py-3 btn-primary flex items-center justify-center space-x-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Running analysis...</span>
            </>
          ) : (
            <>
              <BarChart3 className="h-5 w-5" />
              <span>Run Competitive + Visibility Analysis</span>
            </>
          )}
        </button>

        {error && <p className="mt-3 text-crimson text-sm">{error}</p>}
        {loading && (
          <p className="mt-3 text-center text-sm text-gray-500">
            Running content gap analysis + AI visibility check in parallel... 30-60 seconds.
          </p>
        )}
      </form>

      {/* Results */}
      {(gapResults || visibilityResults) && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className={`text-2xl font-bold ${visibilityResults?.target_found ? 'text-forest' : 'text-crimson'}`}>
                {visibilityResults?.target_rank || '—'}
              </p>
              <p className="text-xs text-gray-500 mt-1">AI Rank</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-navy">
                {gapResults ? (gapResults.summary.content_overlap * 100).toFixed(0) : '—'}%
              </p>
              <p className="text-xs text-gray-500 mt-1">Content Overlap</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-crimson">{gapResults?.summary?.total_gaps_found || 0}</p>
              <p className="text-xs text-gray-500 mt-1">Gaps Found</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-forest">{gapResults?.summary?.my_relevance?.toFixed(3) || '—'}</p>
              <p className="text-xs text-gray-500 mt-1">Your Relevance</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className={`text-2xl font-bold ${(gapResults?.summary?.depth_gap || 0) > 0 ? 'text-crimson' : 'text-forest'}`}>
                {gapResults ? `${gapResults.summary.depth_gap > 0 ? '+' : ''}${gapResults.summary.depth_gap}` : '—'}
              </p>
              <p className="text-xs text-gray-500 mt-1">Word Gap</p>
            </div>
          </div>

          {/* SEO Scores from last audit */}
          {gapResults?.seo_scores && gapResults.seo_scores.health_score !== undefined && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <Globe className="h-5 w-5 mr-2 text-blue-600" />
                Your Site Scores (from last audit)
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
                {[
                  { label: 'SEO', score: gapResults.seo_scores.health_score },
                  { label: 'GEO', score: gapResults.seo_scores.geo_score },
                  { label: 'Technical', score: gapResults.seo_scores.technical_score },
                  { label: 'Content', score: gapResults.seo_scores.content_score },
                  { label: 'On-Page', score: gapResults.seo_scores.onpage_score },
                  { label: 'Schema', score: gapResults.seo_scores.schema_score },
                  { label: 'Perf', score: gapResults.seo_scores.performance_score },
                  { label: 'Security', score: gapResults.seo_scores.security_score },
                ].map(item => (
                  <div key={item.label} className="text-center p-2 bg-white rounded-lg border border-blue-100">
                    <p className={`text-lg font-bold ${item.score >= 70 ? 'text-forest' : item.score >= 40 ? 'text-amber' : 'text-crimson'}`}>
                      {Math.round(item.score)}
                    </p>
                    <p className="text-xs text-gray-500">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <div className="flex space-x-6 overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-navy text-navy'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab: Overview */}
          {activeTab === 'overview' && gapResults && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* My Site */}
                <div className="bg-blue-50 rounded-xl border border-blue-200 p-5">
                  <div className="flex items-center space-x-2 mb-4">
                    <Target className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold text-blue-900">Your Site</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Chunks Found</span>
                      <span className="font-medium">{gapResults.comparison.my_site.chunks_found}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Words</span>
                      <span className="font-medium">{gapResults.comparison.my_site.total_words.toLocaleString()}</span>
                    </div>
                    <ScoreBar label="Avg Relevance" value={gapResults.comparison.my_site.avg_similarity} color="bg-blue-500" />
                    {gapResults.comparison.my_site.top_content_preview && (
                      <div className="mt-3 p-3 bg-white/70 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Top content:</p>
                        <p className="text-sm text-gray-700 line-clamp-3">{gapResults.comparison.my_site.top_content_preview}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Competitors */}
                <div className="bg-orange-50 rounded-xl border border-orange-200 p-5">
                  <div className="flex items-center space-x-2 mb-4">
                    <Layers className="h-5 w-5 text-orange-600" />
                    <h3 className="font-semibold text-orange-900">Competitors ({competitorUrls.length})</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Chunks Found</span>
                      <span className="font-medium">{gapResults.comparison.competitor.chunks_found}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Words</span>
                      <span className="font-medium">{gapResults.comparison.competitor.total_words.toLocaleString()}</span>
                    </div>
                    <ScoreBar label="Avg Relevance" value={gapResults.comparison.competitor.avg_similarity} color="bg-orange-500" />
                  </div>
                </div>
              </div>

              {/* Content Overlap Bar */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <TrendingUp className="h-5 w-5 mr-2 text-navy" />
                  Content Overlap
                </h3>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-crimson via-amber to-forest"
                    style={{ width: `${gapResults.comparison.content_overlap * 100}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  {(gapResults.comparison.content_overlap * 100).toFixed(1)}% semantic similarity
                </p>
              </div>
            </div>
          )}

          {/* Tab: AI Visibility */}
          {activeTab === 'visibility' && visibilityResults && (
            <div className="space-y-6">
              {/* Found / Not Found Banner */}
              <div className={`rounded-xl border-2 p-6 ${
                visibilityResults.target_found ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-300'
              }`}>
                <div className="flex items-center space-x-4">
                  {visibilityResults.target_found ? (
                    <CheckCircle className="h-10 w-10 text-green-600 flex-shrink-0" />
                  ) : (
                    <XCircle className="h-10 w-10 text-red-500 flex-shrink-0" />
                  )}
                  <div>
                    {visibilityResults.target_found ? (
                      <>
                        <h2 className="text-xl font-bold text-green-800">Found at Rank #{visibilityResults.target_rank}</h2>
                        <p className="text-green-700">
                          Your site appears via <span className="font-semibold">{visibilityResults.match_type} match</span> in
                          {' '}{visibilityResults.model}'s recommendations for "{visibilityResults.query}"
                        </p>
                      </>
                    ) : (
                      <>
                        <h2 className="text-xl font-bold text-red-800">Not Found in AI Results</h2>
                        <p className="text-red-700">
                          Your site does not appear in {visibilityResults.model}'s top {visibilityResults.total_valid_results} recommendations
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <p className="text-2xl font-bold text-navy">{visibilityResults.target_rank || '—'}</p>
                  <p className="text-sm text-gray-500">Your Rank</p>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <p className="text-2xl font-bold text-navy">{visibilityResults.total_valid_results}</p>
                  <p className="text-sm text-gray-500">Valid Results</p>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <p className="text-2xl font-bold text-navy">{visibilityResults.competitors_above?.length || 0}</p>
                  <p className="text-sm text-gray-500">Above You</p>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <p className="text-2xl font-bold text-navy capitalize">{visibilityResults.match_type}</p>
                  <p className="text-sm text-gray-500">Match Type</p>
                </div>
              </div>

              {/* Token Usage */}
              {visibilityResults.token_usage && (
                <div className="flex items-center space-x-4 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg border border-purple-200 p-4">
                  <Cpu className="h-5 w-5 text-purple-600 flex-shrink-0" />
                  <div className="flex items-center space-x-4 text-sm flex-wrap">
                    <span className="font-medium text-purple-800">
                      {visibilityResults.token_usage.provider === 'groq' ? '⚡ Groq' : '🧠 Claude'}
                    </span>
                    <span className="text-purple-700">
                      Total: <span className="font-bold">{visibilityResults.token_usage.total_tokens?.toLocaleString()}</span> tokens
                    </span>
                    <span className="text-xs text-purple-500 font-mono">{visibilityResults.token_usage.model}</span>
                  </div>
                </div>
              )}

              {/* Results Table */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-200">
                  <h3 className="font-semibold text-gray-900">AI Rankings for "{visibilityResults.query}"</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-gray-600">Rank</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-600">URL</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-600">Reason</th>
                        <th className="px-4 py-3 text-center font-medium text-gray-600">Valid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {visibilityResults.results?.map((item, i) => {
                        const normalizeForMatch = (u) => {
                          if (!u) return ''
                          return u.toLowerCase().replace(/https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').trim()
                        }
                        const targetNorm = normalizeForMatch(visibilityResults.target_url || myUrl)
                        const itemNorm = normalizeForMatch(item.url || '')
                        const isTarget = targetNorm && itemNorm && (
                          itemNorm.includes(targetNorm) || targetNorm.includes(itemNorm)
                        )
                        const isCompetitor = competitorUrls.some(cu => {
                          const cuNorm = normalizeForMatch(cu)
                          return cuNorm && itemNorm && (itemNorm.includes(cuNorm) || cuNorm.includes(itemNorm))
                        })
                        return (
                          <tr key={i} className={
                            isTarget
                              ? 'bg-green-100 font-semibold border-l-4 border-l-green-500'
                              : isCompetitor
                              ? 'bg-orange-100 font-medium border-l-4 border-l-orange-400'
                              : 'hover:bg-gray-50'
                          }>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                                isTarget ? 'bg-green-600 text-white ring-2 ring-green-300' : isCompetitor ? 'bg-orange-500 text-white ring-2 ring-orange-300' : 'bg-gray-200 text-gray-700'
                              }`}>{item.rank}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <a href={item.url} target="_blank" rel="noopener noreferrer" className={`hover:underline ${isTarget ? 'text-green-800 font-bold' : isCompetitor ? 'text-orange-800 font-bold' : 'text-navy'}`}>
                                  {item.url?.length > 45 ? item.url.substring(0, 45) + '...' : item.url}
                                </a>
                                {isTarget && <span className="px-2.5 py-1 text-xs bg-green-600 text-white rounded-full font-bold shadow-sm">✓ YOUR SITE</span>}
                                {isCompetitor && <span className="px-2.5 py-1 text-xs bg-orange-500 text-white rounded-full font-bold shadow-sm">⚔ COMPETITOR</span>}
                              </div>
                            </td>
                            <td className={`px-4 py-3 max-w-xs truncate ${isTarget ? 'text-green-800' : isCompetitor ? 'text-orange-800' : 'text-gray-600'}`}>{item.reason}</td>
                            <td className="px-4 py-3 text-center">
                              {item.valid ? <CheckCircle className={`h-4 w-4 inline ${isTarget ? 'text-green-600' : 'text-green-500'}`} /> : <AlertTriangle className="h-4 w-4 text-amber-500 inline" />}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Competitors Above */}
              {visibilityResults.competitors_above?.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="font-semibold text-gray-900 mb-3">Sites Ranked Above You</h3>
                  <div className="flex flex-wrap gap-2">
                    {visibilityResults.competitors_above.slice(0, 15).map((domain, i) => (
                      <span key={i} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                        #{i + 1} {domain}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab: Content Gaps */}
          {activeTab === 'gaps' && (
            <div className="space-y-3">
              {gapResults?.gaps?.length > 0 ? (
                <>
                  <div className="flex items-center space-x-2 mb-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    <p className="text-sm text-gray-600">
                      Topics your competitors cover that are missing or underrepresented on your site.
                    </p>
                  </div>
                  {gapResults.gaps.map((gap, i) => (
                    <GapCard key={i} gap={gap} index={i} />
                  ))}
                </>
              ) : (
                <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                  <Target className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No significant content gaps detected.</p>
                </div>
              )}
            </div>
          )}

          {/* Tab: Recommendations */}
          {activeTab === 'recommendations' && (
            <div className="space-y-3">
              {gapResults?.recommendations?.length > 0 ? (
                <>
                  <div className="flex items-center space-x-2 mb-2">
                    <Lightbulb className="h-5 w-5 text-amber-500" />
                    <p className="text-sm text-gray-600">
                      Actionable steps to close content gaps and improve your competitive position.
                    </p>
                  </div>
                  {gapResults.recommendations.map((rec, i) => (
                    <RecommendationCard key={i} rec={rec} />
                  ))}
                </>
              ) : (
                <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                  <Lightbulb className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No recommendations available.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
