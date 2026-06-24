/**
 * Builds a polished, standalone, print-ready HTML report from audit data.
 * The output is fully self-contained (inline CSS) so it opens anywhere and
 * can be saved to PDF via the browser print dialog.
 */

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function scoreBar(label, current, projected) {
  const cur = Math.min(100, Math.round(current))
  const proj = Math.min(100, Math.round(projected))
  const gain = proj - cur
  return `
    <div class="row">
      <div class="row-head">
        <span class="row-label">${esc(label)}</span>
        <span class="row-delta">${cur} <span class="arrow">&rarr;</span> <b>${proj}</b>${gain > 0 ? ` <span class="gain">+${gain}</span>` : ''}</span>
      </div>
      <div class="track">
        <div class="proj" style="width:${proj}%"></div>
        <div class="cur" style="width:${cur}%"></div>
      </div>
    </div>`
}

export function buildReportHtml(audit) {
  const r = audit?.final_report || {}
  const s = r.summary || {}
  const seo = r.seo_scores || {}
  const eng = r.engine_projection || {}
  const cur = r.current_snapshot || {}
  const proj = r.projected_snapshot || {}
  const plan = r.change_plan || []
  const plan90 = r.plan_90_day || {}
  const date = new Date().toLocaleString()
  const sitePurpose = audit?.site_purpose?.summary || ''

  const seoRows = Object.entries(seo)
    .map(([k, v]) => scoreBar(k, v.current, v.projected)).join('')
  const engRows = Object.entries(eng)
    .map(([k, v]) => scoreBar(v.label || k, v.current, v.projected)).join('')

  const planRows = plan.map((c, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>
        <div class="chg">${esc(c.change)}</div>
        ${c.how ? `<div class="how">${esc(c.how)}</div>` : ''}
        <div class="tags">
          <span class="tag area">${esc(c.area || '')}</span>
          <span class="tag ${c.type === 'GEO' ? 'geo' : 'seo'}">${esc(c.type || '')}</span>
          ${c.expected_gain ? `<span class="tag gainv">${esc(c.expected_gain)}</span>` : ''}
          ${c.effort ? `<span class="tag effort">${esc(c.effort)}</span>` : ''}
        </div>
      </td>
    </tr>`).join('')

  const monthBlock = (key, label) => {
    const m = plan90[key]
    if (!m) return ''
    const tasks = (m.tasks || []).map((t) => `<li>${esc(t)}</li>`).join('')
    return `
      <div class="month">
        <div class="month-head">
          <div><h4>${label}</h4><p>${esc(m.title || '')}</p></div>
          <span class="month-gain">+${esc(m.expected_gain ?? 0)} GEO</span>
        </div>
        <p class="month-focus">${esc(m.focus || '')}</p>
        <ul>${tasks}</ul>
      </div>`
  }

  const snapshotRow = (label, current, after, changed) => `
    <tr>
      <td class="snap-label">${esc(label)}</td>
      <td class="snap-cur">${esc(current)}</td>
      <td class="snap-aft">${esc(after)} ${changed ? '<span class="flag">to change</span>' : '<span class="ok">&#10003;</span>'}</td>
    </tr>`

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SEO &amp; GEO Report — ${esc(audit.url || '')}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; color: #1f2937; margin: 0; background: #f3f4f6; }
  .page { max-width: 900px; margin: 0 auto; padding: 32px; background: #fff; }
  .hero { background: linear-gradient(135deg, #1e3a5f, #2c5282); color: #fff; padding: 28px 32px; border-radius: 14px; }
  .hero h1 { margin: 0 0 4px; font-size: 24px; }
  .hero .url { color: #cbd5e1; font-size: 14px; word-break: break-all; }
  .hero .meta { color: #94a3b8; font-size: 12px; margin-top: 6px; }
  .hero .purpose { color: #e2e8f0; font-size: 13px; margin-top: 10px; line-height: 1.5; background: rgba(255,255,255,.08); padding: 10px 12px; border-radius: 8px; }
  .cards { display: flex; gap: 14px; margin-top: 20px; flex-wrap: wrap; }
  .card { flex: 1; min-width: 150px; background: rgba(255,255,255,.1); border-radius: 10px; padding: 14px 16px; }
  .card .k { font-size: 11px; color: #cbd5e1; text-transform: uppercase; letter-spacing: .04em; }
  .card .v { font-size: 22px; font-weight: 700; margin-top: 4px; }
  .card .v .arrow { color: #94a3b8; margin: 0 6px; font-weight: 400; }
  .card .v .after { color: #86efac; }
  h2 { font-size: 17px; margin: 32px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; color: #1e3a5f; }
  .grid2 { display: flex; gap: 24px; flex-wrap: wrap; }
  .grid2 > div { flex: 1; min-width: 300px; }
  .row { margin: 10px 0; }
  .row-head { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; }
  .row-label { font-weight: 600; text-transform: capitalize; }
  .row-delta { color: #6b7280; } .row-delta b { color: #2d6a4f; } .arrow { color: #9ca3af; }
  .gain { background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: 700; }
  .track { position: relative; height: 8px; background: #f3f4f6; border-radius: 6px; overflow: hidden; }
  .track .proj { position: absolute; height: 100%; background: #bbf7d0; border-radius: 6px; }
  .track .cur { position: absolute; height: 100%; background: #1e3a5f; border-radius: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .snap th { text-align: left; background: #f9fafb; padding: 8px 10px; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 1px solid #e5e7eb; }
  .snap td { padding: 9px 10px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
  .snap-label { font-weight: 600; width: 22%; color: #374151; }
  .snap-cur { width: 34%; color: #6b7280; }
  .snap-aft { color: #374151; }
  .flag { background: #fef3c7; color: #92400e; font-size: 10px; padding: 1px 5px; border-radius: 4px; margin-left: 4px; }
  .ok { color: #2d6a4f; font-weight: 700; }
  .plan td { padding: 12px 10px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
  .plan .num { width: 30px; font-weight: 700; color: #fff; }
  .plan .num { }
  .plan td.num span, .num { }
  td.num { text-align: center; }
  td.num { color: #1e3a5f; font-weight: 700; }
  .chg { font-weight: 600; color: #111827; }
  .how { color: #6b7280; margin-top: 3px; }
  .tags { margin-top: 6px; }
  .tag { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 4px; margin-right: 5px; font-weight: 600; }
  .tag.area { background: #f3e8ff; color: #6b21a8; }
  .tag.geo { background: #e0e7ff; color: #3730a3; }
  .tag.seo { background: #dbeafe; color: #1e40af; }
  .tag.gainv { background: #dcfce7; color: #166534; }
  .tag.effort { background: #f3f4f6; color: #6b7280; }
  .months { display: flex; gap: 14px; flex-wrap: wrap; }
  .month { flex: 1; min-width: 240px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px; }
  .month-head { display: flex; justify-content: space-between; align-items: flex-start; }
  .month-head h4 { margin: 0; font-size: 14px; }
  .month-head p { margin: 2px 0 0; font-size: 12px; color: #6b7280; }
  .month-gain { background: #dcfce7; color: #166534; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 5px; white-space: nowrap; }
  .month-focus { font-size: 12px; color: #9ca3af; margin: 8px 0; }
  .month ul { margin: 0; padding-left: 18px; font-size: 13px; color: #374151; }
  .month li { margin: 4px 0; }
  .footer { margin-top: 36px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; text-align: center; }
  @media print { body { background: #fff; } .page { padding: 0; } .hero { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head>
<body><div class="page">

  <div class="hero">
    <h1>SEO &amp; GEO Reevaluation Report</h1>
    <div class="url">${esc(audit.url || '')}</div>
    <div class="meta">Site type: ${esc(s.site_type || r.site_type || 'other')} · Crawler gate: ${esc(s.gate_status || 'open')} · Generated ${esc(date)}</div>
    ${sitePurpose ? `<div class="purpose">${esc(sitePurpose)}</div>` : ''}
    <div class="cards">
      <div class="card"><div class="k">SEO Health</div><div class="v">${Math.round(s.health_score?.current ?? 0)}<span class="arrow">&rarr;</span><span class="after">${Math.round(s.health_score?.projected ?? 0)}</span></div></div>
      <div class="card"><div class="k">GEO Score</div><div class="v">${Math.round(s.geo_score?.current ?? 0)}<span class="arrow">&rarr;</span><span class="after">${Math.round(s.geo_score?.projected ?? 0)}</span></div></div>
      <div class="card"><div class="k">Planned Changes</div><div class="v">${s.total_changes ?? plan.length}</div></div>
      <div class="card"><div class="k">Open Issues</div><div class="v">${(s.issue_counts?.critical ?? 0) + (s.issue_counts?.high ?? 0) + (s.issue_counts?.medium ?? 0) + (s.issue_counts?.low ?? 0)}</div></div>
    </div>
  </div>

  <h2>Score Projections</h2>
  <div class="grid2">
    <div><h3 style="font-size:13px;color:#6b7280;margin:0 0 6px;">SEO Categories</h3>${seoRows || '<p>No data</p>'}</div>
    <div><h3 style="font-size:13px;color:#6b7280;margin:0 0 6px;">AI Engines</h3>${engRows || '<p>No data</p>'}</div>
  </div>

  <h2>Page: Now vs. After Recommendations</h2>
  <table class="snap">
    <thead><tr><th>Element</th><th>Current</th><th>After</th></tr></thead>
    <tbody>
      ${snapshotRow('Title', `${cur.title?.content || '—'} (${cur.title?.length || 0} chars)`, proj.title?.target || '', proj.title?.fixed)}
      ${snapshotRow('Meta Description', `${cur.meta_description?.content || 'Missing'} (${cur.meta_description?.length || 0} chars)`, proj.meta_description?.target || '', proj.meta_description?.fixed)}
      ${snapshotRow('Word Count', `${cur.word_count || 0} words`, proj.word_count?.target || '', proj.word_count?.fixed)}
      ${snapshotRow('Headings', `${cur.headings?.h1_count ?? 0} H1 · ${cur.headings?.structure_ok ? 'hierarchy OK' : 'hierarchy issues'}`, proj.headings?.target || '', proj.headings?.fixed)}
      ${snapshotRow('Image Alt Text', `${cur.images?.missing_alt ?? 0} of ${cur.images?.total ?? 0} missing`, proj.images?.target || '', proj.images?.fixed)}
      ${snapshotRow('Structured Data', (cur.schema_types || []).join(', ') || 'None', proj.schema?.target || '', proj.schema?.fixed)}
      ${snapshotRow('GEO Signals', `${cur.geo_signals?.statistics ?? 0} stats · ${cur.geo_signals?.authoritative_citations ?? 0} citations · ${cur.geo_signals?.attributed_quotes ?? 0} quotes`, proj.geo_signals?.target || '', proj.geo_signals?.fixed)}
    </tbody>
  </table>

  <h2>Implementation Plan</h2>
  <table class="plan"><tbody>${planRows || '<tr><td>No changes needed.</td></tr>'}</tbody></table>

  ${Object.keys(plan90).length ? `<h2>90-Day Roadmap</h2><div class="months">${monthBlock('month_1', 'Month 1')}${monthBlock('month_2', 'Month 2')}${monthBlock('month_3', 'Month 3')}</div>` : ''}

  <div class="footer">
    Generated by SEO Analyzer · This report projects expected outcomes if all recommendations are implemented. Actual results may vary.
  </div>

</div></body></html>`
}
