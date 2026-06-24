/**
 * Audit Results Page - Shows the complete SEO audit report.
 * Displays health score, category breakdowns, and prioritized issues.
 */

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Globe, FileText, Code, Gauge, Lock, Shield, Brain,
  ArrowLeft, ExternalLink, Loader2, Cpu, Calendar, TrendingUp,
  ChevronDown, ChevronUp, Zap, Search
} from 'lucide-react'
import { getAudit } from '../api'
import ScoreCircle from '../components/ScoreCircle'
import CategoryCard from '../components/CategoryCard'
import IssueCard from '../components/IssueCard'
import GeoResults from './GeoResults'
import ReportPanel from '../components/ReportPanel'

// ─── SEO Score Breakdown Component ──────────────────────────────────────────
const SEO_CATEGORIES = [
  { key: 'technical', title: 'Technical SEO', icon: Globe, weight: '22%', color: 'from-blue-500 to-blue-600',
    description: 'Crawlability, indexability, robots.txt, sitemap, canonicals, HTTPS, mobile viewport',
    parameters: ['robots.txt existence & rules', 'XML sitemap', 'Canonical tags', 'Redirect chains', 'HTTPS enforcement', 'Mobile viewport meta'] },
  { key: 'content', title: 'Content Quality', icon: FileText, weight: '23%', color: 'from-green-500 to-green-600',
    description: 'Word count, readability, heading structure, E-E-A-T signals, thin content detection',
    parameters: ['Word count vs. page-type minimum', 'Flesch-Kincaid readability', 'Heading hierarchy (H1-H6)', 'E-E-A-T signals', 'Thin content detection'] },
  { key: 'onpage', title: 'On-Page SEO', icon: Shield, weight: '20%', color: 'from-indigo-500 to-indigo-600',
    description: 'Title tag, meta description, heading optimization, image alt text, internal/external links',
    parameters: ['Title tag (length, keyword presence)', 'Meta description (length, CTA)', 'H1 presence & uniqueness', 'Image alt text coverage', 'Internal link count', 'External link quality'] },
  { key: 'schema_markup', title: 'Schema Markup', icon: Code, weight: '10%', color: 'from-purple-500 to-purple-600',
    description: 'JSON-LD structured data detection, validation, and type-specific recommendations',
    parameters: ['JSON-LD presence', 'Schema type validity', 'Required properties coverage', 'Site-type-specific schemas'] },
  { key: 'performance', title: 'Performance', icon: Gauge, weight: '15%', color: 'from-orange-500 to-orange-600',
    description: 'Core Web Vitals (LCP, INP, CLS), FCP, TTFB, page size optimization',
    parameters: ['LCP (Largest Contentful Paint)', 'INP (Interaction to Next Paint)', 'CLS (Cumulative Layout Shift)', 'FCP (First Contentful Paint)', 'TTFB (Time to First Byte)', 'Page size'] },
  { key: 'security', title: 'Security', icon: Lock, weight: '10%', color: 'from-red-500 to-red-600',
    description: 'HTTPS, security headers (CSP, HSTS, X-Frame-Options), mixed content detection',
    parameters: ['HTTPS with valid certificate', 'HSTS header', 'Content-Security-Policy', 'X-Frame-Options', 'X-Content-Type-Options', 'Mixed content detection'] },
]

function SeoScoreBar({ title, score, weight, icon: Icon, color, description, parameters, issues }) {
  const [expanded, setExpanded] = useState(false)
  const getBarColor = (s) => {
    if (s >= 80) return 'bg-forest'
    if (s >= 50) return 'bg-amber'
    return 'bg-crimson'
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-center space-x-3">
        <div className={`flex-shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold text-gray-900">{title}</span>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-gray-400">weight: {weight}</span>
              <span className={`text-sm font-bold ${score >= 80 ? 'text-forest' : score >= 50 ? 'text-amber' : 'text-crimson'}`}>
                {Math.round(score)}/100
              </span>
            </div>
          </div>
          <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${getBarColor(score)}`}
              style={{ width: `${score}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">{description}</p>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-gray-400 hover:text-gray-600 ml-2"
          aria-label={expanded ? 'Collapse details' : 'Expand details'}
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 ml-[3.25rem] border-t border-gray-100 pt-3">
          <p className="text-xs font-medium text-gray-700 mb-2">Parameters checked:</p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1 mb-3">
            {parameters.map((param, i) => (
              <li key={i} className="flex items-center text-xs text-gray-600">
                <span className="w-1.5 h-1.5 rounded-full bg-navy mr-2 flex-shrink-0" />
                {param}
              </li>
            ))}
          </ul>
          {issues && issues.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-medium text-red-700 mb-1">Issues found ({issues.length}):</p>
              <ul className="space-y-1">
                {issues.slice(0, 5).map((issue, i) => (
                  <li key={i} className="flex items-start text-xs text-gray-700">
                    <span className={`mr-2 mt-0.5 flex-shrink-0 ${
                      issue.severity === 'critical' ? 'text-red-500' :
                      issue.severity === 'high' ? 'text-orange-500' :
                      'text-yellow-500'
                    }`}>●</span>
                    <span>{issue.title}</span>
                  </li>
                ))}
                {issues.length > 5 && (
                  <li className="text-xs text-gray-400 pl-4">...and {issues.length - 5} more</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SeoScoreBreakdown({ audit }) {
  const healthScore = audit.health_score || 0

  const seoScores = SEO_CATEGORIES.map(cat => {
    const data = audit[cat.key] || {}
    return {
      ...cat,
      score: data.score || 0,
      issues: data.issues || [],
    }
  })

  // Determine overall SEO health level
  const healthLevel = healthScore >= 80 ? 'Good' : healthScore >= 50 ? 'Needs Improvement' : 'Poor'
  const healthColor = healthScore >= 80 ? 'text-forest' : healthScore >= 50 ? 'text-amber' : 'text-crimson'
  const healthBg = healthScore >= 80 ? 'bg-green-100 text-green-800 border-green-300' :
    healthScore >= 50 ? 'bg-yellow-100 text-yellow-800 border-yellow-300' : 'bg-red-100 text-red-800 border-red-300'

  // Find strongest and weakest
  const sorted = [...seoScores].sort((a, b) => b.score - a.score)
  const strongest = sorted[0]
  const weakest = sorted[sorted.length - 1]

  // Total issues count
  const totalIssues = seoScores.reduce((sum, cat) => sum + cat.issues.length, 0)

  return (
    <div className="space-y-6">
      {/* SEO Header */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6">
        <div className="flex items-center space-x-3 mb-4">
          <Search className="h-7 w-7 text-blue-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">SEO Analysis</h2>
            <p className="text-sm text-gray-600">Traditional Search Engine Optimization — Weighted Health Score</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* SEO Score Circle */}
          <div className="flex justify-center">
            <ScoreCircle score={healthScore} size={130} label="SEO Score" />
          </div>

          {/* Health Level + Stats */}
          <div className="space-y-3">
            <div className={`inline-flex items-center px-3 py-1.5 rounded-full border text-sm font-medium ${healthBg}`}>
              <Globe className="h-4 w-4 mr-1.5" />
              SEO Health: {healthLevel}
            </div>
            <div className="text-sm text-gray-600 space-y-1">
              <p>Total issues detected: <span className="font-bold text-gray-900">{totalIssues}</span></p>
              <p>Categories analyzed: <span className="font-bold text-gray-900">6</span></p>
              <p className="text-xs text-gray-400 mt-1">
                Score = Σ (category_score × weight)
              </p>
            </div>
          </div>

          {/* Strongest/Weakest */}
          <div className="space-y-2">
            {strongest && strongest.score > 0 && (
              <div className="flex items-center text-sm text-green-700">
                <span className="mr-2">✓</span> {strongest.title} ({Math.round(strongest.score)})
              </div>
            )}
            {weakest && (
              <div className="flex items-center text-sm text-red-600">
                <span className="mr-2">✗</span> {weakest.title} ({Math.round(weakest.score)})
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Score Breakdown Bars */}
      <div className="space-y-3">
        <h3 className="font-semibold text-gray-900 flex items-center">
          <Zap className="h-5 w-5 mr-2 text-blue-500" />
          SEO Score Breakdown
        </h3>
        {seoScores.map(cat => (
          <SeoScoreBar
            key={cat.key}
            title={cat.title}
            score={cat.score}
            weight={cat.weight}
            icon={cat.icon}
            color={cat.color}
            description={cat.description}
            parameters={cat.parameters}
            issues={cat.issues}
          />
        ))}
      </div>

      {/* Score formula explanation */}
      <div className="bg-gray-50 rounded-xl border border-gray-200 p-5">
        <h4 className="font-semibold text-gray-800 mb-2 text-sm">How the SEO Score is Calculated</h4>
        <p className="text-xs text-gray-600 mb-3">
          The overall SEO health score is a weighted average of 6 category scores. Each category starts at 100 and deducts points for detected issues based on severity.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {SEO_CATEGORIES.map(cat => (
            <div key={cat.key} className="flex items-center justify-between text-xs bg-white rounded p-2 border border-gray-100">
              <span className="text-gray-700">{cat.title}</span>
              <span className="font-bold text-navy">{cat.weight}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── SEO Action Plan Component ──────────────────────────────────────────────
function SeoActionPlan({ audit }) {
  // Extract SEO-specific recommendations (filter from the recommendations that have SEO categories)
  const seoCategories = ['technical', 'content', 'onpage', 'schema', 'performance', 'security']
  const seoRecs = (audit.recommendations || []).filter(rec =>
    seoCategories.includes(rec.category)
  )

  // Also gather issues that have recommendations
  const allIssues = audit.issues || []
  const criticalAndHigh = allIssues.filter(i => i.severity === 'critical' || i.severity === 'high')

  if (seoRecs.length === 0 && criticalAndHigh.length === 0) return null

  // Calculate potential score improvement
  const currentScore = audit.health_score || 0
  // Each critical/high issue roughly corresponds to 10-20 points loss spread across categories
  const potentialGain = Math.min(100 - currentScore, criticalAndHigh.length * 12)
  const projectedScore = Math.min(100, currentScore + potentialGain)

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <TrendingUp className="h-5 w-5 text-blue-500" />
          <h3 className="font-semibold text-gray-900">SEO Improvement Plan</h3>
        </div>
        {potentialGain > 0 && (
          <div className="flex items-center space-x-2 text-sm">
            <span className="text-gray-500">Current: <span className="font-bold">{Math.round(currentScore)}</span></span>
            <ArrowLeft className="h-3 w-3 text-gray-400 rotate-180" />
            <span className="text-green-700 font-bold">Projected: {Math.round(projectedScore)}</span>
            <span className="px-2 py-0.5 text-xs font-bold rounded bg-green-100 text-green-700">
              +{Math.round(potentialGain)} SEO
            </span>
          </div>
        )}
      </div>

      {/* SEO-specific recommendations */}
      {seoRecs.length > 0 && (
        <div className="space-y-3 mb-6">
          {seoRecs.map((rec, i) => {
            const catInfo = SEO_CATEGORIES.find(c => c.key === rec.category)
            const CatIcon = catInfo?.icon || Globe
            return (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start space-x-3">
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-sm font-bold`}>
                    {rec.priority}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900">{rec.action}</p>
                    {rec.why && <p className="text-sm text-gray-500 mt-1">{rec.why}</p>}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded ${
                        rec.impact === 'high' ? 'bg-red-100 text-red-700' :
                        rec.impact === 'medium' ? 'bg-amber-100 text-amber-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {rec.impact} impact
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 text-xs rounded bg-blue-50 text-blue-700 font-medium">
                        <CatIcon className="h-3 w-3 mr-1" />
                        {catInfo?.title || rec.category}
                      </span>
                      {rec.effort_hours && (
                        <span className="text-xs text-gray-400">~{rec.effort_hours}h effort</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Quick wins from critical/high issues */}
      {criticalAndHigh.length > 0 && seoRecs.length === 0 && (
        <div className="bg-orange-50 rounded-xl border border-orange-200 p-5 mb-6">
          <h4 className="font-semibold text-orange-800 mb-3">Priority SEO Fixes ({criticalAndHigh.length})</h4>
          <div className="space-y-2">
            {criticalAndHigh.slice(0, 8).map((issue, i) => (
              <div key={i} className="flex items-start space-x-2 text-sm">
                <span className={`mt-0.5 ${issue.severity === 'critical' ? 'text-red-500' : 'text-orange-500'}`}>●</span>
                <div>
                  <span className="font-medium text-gray-900">{issue.title}</span>
                  {issue.recommendation && (
                    <p className="text-xs text-gray-500 mt-0.5">{issue.recommendation}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AuditResults() {
  const { id } = useParams()
  const [audit, setAudit] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    async function loadAudit() {
      try {
        const data = await getAudit(id)
        setAudit(data)
      } catch (err) {
        setError('Failed to load audit results.')
      } finally {
        setLoading(false)
      }
    }
    loadAudit()
  }, [id])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-navy" />
      </div>
    )
  }

  if (error || !audit) {
    return (
      <div className="text-center py-12">
        <p className="text-crimson">{error || 'Audit not found'}</p>
        <Link to="/" className="text-navy underline mt-4 inline-block">Back to analyzer</Link>
      </div>
    )
  }

  const categories = [
    { key: 'technical', title: 'Technical SEO', icon: Globe, score: audit.technical?.score || 0 },
    { key: 'content', title: 'Content Quality', icon: FileText, score: audit.content?.score || 0 },
    { key: 'onpage', title: 'On-Page SEO', icon: Shield, score: audit.onpage?.score || 0 },
    { key: 'schema', title: 'Schema Markup', icon: Code, score: audit.schema_markup?.score || 0 },
    { key: 'performance', title: 'Performance', icon: Gauge, score: audit.performance?.score || 0 },
    { key: 'security', title: 'Security', icon: Lock, score: audit.security?.score || 0 },
    { key: 'geo', title: 'GEO (AI Visibility)', icon: Brain, score: audit.geo?.geo_score || audit.geo_score || 0 },
  ]

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'seo', label: `SEO Score (${Math.round(audit.health_score || 0)})` },
    { id: 'geo', label: `GEO Score (${Math.round(audit.geo?.geo_score || audit.geo_score || 0)})` },
    { id: 'issues', label: `Issues (${audit.issues?.length || 0})` },
    { id: 'recommendations', label: 'Action Plan' },
    { id: 'report', label: 'Report' },
  ]

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4">
          <Link to="/" className="text-gray-400 hover:text-navy transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-navy">Audit Results</h1>
            <a
              href={audit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-gray-500 hover:text-navy flex items-center space-x-1"
            >
              <span>{audit.url}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <div className="text-sm text-gray-500">
          {new Date(audit.created_at).toLocaleString()}
        </div>
      </div>

      {/* What this site does — derived from URL + content */}
      {audit.site_purpose?.summary && (
        <div className="flex items-start space-x-3 mb-6 bg-gradient-to-r from-sky-50 to-blue-50 rounded-lg border border-sky-200 p-4">
          <Globe className="h-5 w-5 text-sky-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-sky-700 uppercase tracking-wide mb-0.5">What this site does</p>
            <p className="text-sm text-gray-700">{audit.site_purpose.summary}</p>
            {audit.site_purpose.page_role && (
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-xs px-2 py-0.5 rounded bg-white border border-sky-200 text-sky-700 font-medium capitalize">
                  {audit.site_purpose.page_role}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-600 capitalize">
                  {audit.site_type}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Score + Categories Row */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Score circles - SEO and GEO */}
        <div className="glass-card flex items-center justify-center space-x-6">
          <ScoreCircle score={audit.health_score} size={120} label="SEO Score" />
          <ScoreCircle score={audit.geo?.geo_score || audit.geo_score || 0} size={120} label="GEO Score" />
        </div>

        {/* Category cards */}
        <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-3 gap-3">
          {categories.map(cat => (
            <CategoryCard
              key={cat.key}
              title={cat.title}
              score={cat.score}
              icon={cat.icon}
            />
          ))}
        </div>
      </div>

      {/* Issue Summary Bar */}
      <div className="flex items-center space-x-4 mb-6 glass-card">
        <span className="text-sm font-medium text-gray-600">Issues:</span>
        {audit.critical_count > 0 && (
          <span className="px-2 py-1 text-xs font-bold rounded bg-red-100 text-red-800">
            {audit.critical_count} Critical
          </span>
        )}
        {audit.high_count > 0 && (
          <span className="px-2 py-1 text-xs font-bold rounded bg-orange-100 text-orange-800">
            {audit.high_count} High
          </span>
        )}
        {audit.medium_count > 0 && (
          <span className="px-2 py-1 text-xs font-bold rounded bg-yellow-100 text-yellow-800">
            {audit.medium_count} Medium
          </span>
        )}
        {audit.low_count > 0 && (
          <span className="px-2 py-1 text-xs font-bold rounded bg-blue-100 text-blue-800">
            {audit.low_count} Low
          </span>
        )}
        <span className="ml-auto text-xs text-gray-400">
          Site type: <span className="font-medium capitalize">{audit.site_purpose?.page_role || audit.site_type}</span>
        </span>
      </div>

      {/* LLM Token Usage */}
      {audit.token_usage && (
        <div className="flex items-center space-x-4 mb-6 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg border border-purple-200 p-4">
          <Cpu className="h-5 w-5 text-purple-600 flex-shrink-0" />
          <div className="flex items-center space-x-6 text-sm">
            <span className="font-medium text-purple-800">
              {audit.token_usage.provider === 'groq' ? '⚡ Groq' : '🧠 Claude'} Token Usage
            </span>
            <div className="flex items-center space-x-4">
              <span className="text-purple-700">
                <span className="text-gray-500">Input:</span>{' '}
                <span className="font-semibold">{audit.token_usage.input_tokens.toLocaleString()}</span>
              </span>
              <span className="text-purple-700">
                <span className="text-gray-500">Output:</span>{' '}
                <span className="font-semibold">{audit.token_usage.output_tokens.toLocaleString()}</span>
              </span>
              <span className="text-purple-700">
                <span className="text-gray-500">Total:</span>{' '}
                <span className="font-bold">{audit.token_usage.total_tokens.toLocaleString()}</span>
              </span>
            </div>
          </div>
          {audit.token_usage.model && (
            <span className="ml-auto text-xs text-purple-500 font-mono">
              {audit.token_usage.model}
            </span>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <div className="flex space-x-6">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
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

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Technical details */}
          {audit.technical?.robots_txt && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Technical Details</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">robots.txt</span>
                  <p className="font-medium">{audit.technical.robots_txt.exists ? '✓ Found' : '✗ Missing'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Sitemap</span>
                  <p className="font-medium">{audit.technical.sitemap?.found ? '✓ Found' : '✗ Missing'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Canonical</span>
                  <p className="font-medium">{audit.technical.canonicals?.has_canonical ? '✓ Present' : '✗ Missing'}</p>
                </div>
                <div>
                  <span className="text-gray-500">HTTPS</span>
                  <p className="font-medium">{audit.technical.https?.is_https ? '✓ Secure' : '✗ Not secure'}</p>
                </div>
              </div>
            </div>
          )}

          {/* Content stats */}
          {audit.content && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Content Analysis</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Word Count</span>
                  <p className="font-medium">{audit.content.word_count || 0}</p>
                </div>
                <div>
                  <span className="text-gray-500">Readability</span>
                  <p className="font-medium">{audit.content.readability?.grade_level || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-gray-500">H1 Tags</span>
                  <p className="font-medium">{audit.content.headings?.h1_count || 0}</p>
                </div>
                <div>
                  <span className="text-gray-500">Thin Content</span>
                  <p className="font-medium">{audit.content.thin_content ? '⚠ Yes' : '✓ No'}</p>
                </div>
              </div>
            </div>
          )}

          {/* Performance metrics */}
          {audit.performance && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Core Web Vitals</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                {['lcp', 'inp', 'cls', 'fcp', 'ttfb'].map(metric => {
                  const data = audit.performance[metric]
                  if (!data || !data.value) return null
                  return (
                    <div key={metric}>
                      <span className="text-gray-500 uppercase">{metric}</span>
                      <p className={`font-medium ${
                        data.rating === 'good' ? 'text-forest' :
                        data.rating === 'needs_improvement' ? 'text-amber' : 'text-crimson'
                      }`}>
                        {data.display || data.value}
                      </p>
                    </div>
                  )
                })}
              </div>
              <p className="text-xs text-gray-400 mt-3">
                Source: {audit.performance.source === 'pagespeed_insights' ? 'Google PageSpeed Insights API' : 'HTML heuristic estimate'}
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'geo' && (
        <GeoResults audit={audit} />
      )}

      {activeTab === 'seo' && (
        <SeoScoreBreakdown audit={audit} />
      )}

      {activeTab === 'issues' && (
        <div className="space-y-3">
          {audit.issues?.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No issues found — great job!</p>
          ) : (
            audit.issues?.map((issue, i) => (
              <IssueCard key={i} issue={issue} />
            ))
          )}
        </div>
      )}

      {activeTab === 'report' && (
        <ReportPanel audit={audit} />
      )}

      {activeTab === 'recommendations' && (
        <div className="space-y-6">
          {/* SEO Improvement Recommendations */}
          <SeoActionPlan audit={audit} />

          {/* 90-Day GEO Plan cards (restored) */}
          {audit.geo?.plan_90_day && (
            <div>
              <div className="flex items-center space-x-2 mb-3">
                <Calendar className="h-5 w-5 text-purple-500" />
                <h3 className="font-semibold text-gray-900">90-Day GEO Improvement Plan</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {['month_1', 'month_2', 'month_3'].map((m, idx) => {
                  const data = audit.geo.plan_90_day[m] || {}
                  const monthLabels = { month_1: 'Month 1', month_2: 'Month 2', month_3: 'Month 3' }
                  return (
                    <div key={m} className="bg-white rounded-xl border border-gray-200 p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h4 className="font-semibold text-gray-900">{monthLabels[m]}</h4>
                          <p className="text-sm text-gray-500">{data.title}</p>
                        </div>
                        <span className="px-2 py-1 text-xs font-bold rounded bg-green-100 text-green-700">
                          +{data.expected_gain || 0} GEO
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mb-3">{data.focus}</p>
                      <ul className="space-y-2">
                        {data.tasks?.map((task, i) => (
                          <li key={i} className="flex items-start space-x-2 text-sm text-gray-700">
                            <span className="text-purple-500 mt-0.5">•</span>
                            <span>{task}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Prioritized recommendations list */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">All Prioritized Recommendations</h3>
            <div className="space-y-3">
              {audit.recommendations?.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No action items — everything looks good.</p>
              ) : (
                audit.recommendations?.map((rec, i) => (
                  <div key={i} className="bg-white rounded-lg border border-gray-200 p-4 flex items-start space-x-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-navy text-white flex items-center justify-center text-sm font-bold">
                      {rec.priority}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{rec.action}</p>
                      {rec.why && <p className="text-sm text-gray-500 mt-1">{rec.why}</p>}
                      {!rec.why && rec.impact && <p className="text-sm text-gray-500 mt-1">{rec.impact}</p>}
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`px-2 py-0.5 text-xs rounded ${
                          rec.severity === 'critical' || rec.impact === 'high' ? 'bg-red-100 text-red-700' :
                          rec.severity === 'high' || rec.impact === 'medium' ? 'bg-orange-100 text-orange-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {rec.severity || rec.impact || 'medium'}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                          {rec.category}
                        </span>
                        {rec.effort_hours && (
                          <span className="text-xs text-gray-400">~{rec.effort_hours}h effort</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
