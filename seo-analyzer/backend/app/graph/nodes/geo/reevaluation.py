"""
Reevaluation & Report Agent (final node).

This agent runs LAST, after every analyzer, the GEO scorer, the improvement
agent, and the LLM recommendations. It re-reads the entire crawled page
context + all scores + all recommendations and produces ONE comprehensive,
downloadable report that answers:

    "What does this page look like now, and what will it look like AFTER
     every recommendation is applied?"

It does NOT crawl anything — it only reevaluates data already in state.

The report contains:
  • Executive summary (current vs projected scores, SEO + GEO + per-engine)
  • A snapshot of the current page (title, meta, headings, word count, signals)
  • A projected "after" snapshot (what each element becomes once fixed)
  • A section-by-section change plan with concrete before → after deltas
  • The ordered implementation roadmap (what to change, why, expected gain)
  • Projected end-state and total achievable gain
"""
from __future__ import annotations

import re

from app.graph.state import SEOState


# How much resolving issues of each severity typically recovers (SEO points).
_SEVERITY_RECOVERY = {"critical": 0.9, "high": 0.7, "medium": 0.4, "low": 0.2}


def _parse_gain(text: str) -> int:
    """Pull the first integer out of a '+12 GEO' style string."""
    m = re.search(r"\+?(\d+)", text or "")
    return int(m.group(1)) if m else 0


def _project_seo_score(category_result: dict, issues: list, category: str) -> float:
    """
    Estimate a category's SEO score AFTER its issues are resolved.
    Each issue that belongs to this category recovers part of the points
    it cost, scaled by severity.
    """
    current = category_result.get("score", 0) or 0
    recovered = 0.0
    for issue in issues:
        if issue.get("category") != category:
            continue
        sev = issue.get("severity", "low")
        # assume each issue cost ~ up to (100-current) potential; recover a slice
        recovered += (100 - current) * 0.25 * _SEVERITY_RECOVERY.get(sev, 0.2)
    return round(min(100, current + recovered), 1)


def _snapshot_current(state: SEOState) -> dict:
    """Build a factual snapshot of the page as it was crawled."""
    onpage = state.get("onpage_result", {}) or {}
    content = state.get("content_result", {}) or {}
    technical = state.get("technical_result", {}) or {}
    schema = state.get("schema_result", {}) or {}
    enrichment = state.get("geo_enrichment_result", {}) or {}

    title = onpage.get("title", {}) or {}
    meta = onpage.get("meta_description", {}) or {}
    images = onpage.get("images", {}) or {}
    headings = content.get("headings", {}) or {}

    return {
        "url": state.get("url", ""),
        "title": {
            "content": title.get("content", ""),
            "length": title.get("length", 0),
            "status": "missing" if not title.get("exists") else (
                "too_short" if title.get("is_too_short") else
                "too_long" if title.get("is_too_long") else "ok"
            ),
        },
        "meta_description": {
            "content": meta.get("content", ""),
            "length": meta.get("length", 0),
            "status": "missing" if not meta.get("exists") else (
                "too_short" if meta.get("is_too_short") else
                "too_long" if meta.get("is_too_long") else "ok"
            ),
        },
        "headings": {
            "h1_count": headings.get("h1_count", onpage.get("headings", {}).get("h1_count", 0)),
            "structure_ok": headings.get("has_proper_hierarchy", True),
        },
        "word_count": content.get("word_count", 0),
        "readability": (content.get("readability", {}) or {}).get("grade_level", "N/A"),
        "images": {
            "total": images.get("total", 0),
            "missing_alt": images.get("without_alt", 0),
        },
        "schema_types": [s.get("type") for s in schema.get("schemas_found", [])],
        "https": (technical.get("https", {}) or {}).get("is_https", False),
        "has_sitemap": (technical.get("sitemap", {}) or {}).get("found", False),
        "has_canonical": (technical.get("canonicals", {}) or {}).get("has_canonical", False),
        "geo_signals": {
            "statistics": (enrichment.get("statistics", {}) or {}).get("count", 0),
            "authoritative_citations": (enrichment.get("citations", {}) or {}).get("authoritative_link_count", 0),
            "attributed_quotes": (enrichment.get("quotations", {}) or {}).get("attributed_quote_count", 0),
        },
    }


def _snapshot_projected(current: dict) -> dict:
    """Describe what the page SHOULD look like once recommendations are applied."""
    t = current["title"]
    m = current["meta_description"]
    return {
        "title": {
            "target": "Unique, descriptive, 30–60 characters with primary keyword near the front",
            "fixed": t["status"] != "ok",
        },
        "meta_description": {
            "target": "Compelling 70–160 character summary with a call-to-action",
            "fixed": m["status"] != "ok",
        },
        "headings": {
            "target": "Exactly one H1; logical H2/H3 hierarchy; question-style headings for AI queries",
            "fixed": not current["headings"]["structure_ok"] or current["headings"]["h1_count"] != 1,
        },
        "word_count": {
            "target": "600+ words of substantive, original content (1500+ for articles)",
            "fixed": current["word_count"] < 600,
        },
        "images": {
            "target": "Descriptive alt text on every informational image",
            "fixed": current["images"]["missing_alt"] > 0,
        },
        "schema": {
            "target": "Valid Organization + relevant structured data (Article/Product/FAQ as applicable)",
            "fixed": len(current["schema_types"]) == 0,
        },
        "geo_signals": {
            "target": "8+ cited statistics, 3+ authoritative outbound citations, named expert quotations",
            "fixed": (
                current["geo_signals"]["statistics"] < 8
                or current["geo_signals"]["authoritative_citations"] < 3
                or current["geo_signals"]["attributed_quotes"] < 1
            ),
        },
    }


def _build_change_plan(state: SEOState) -> list[dict]:
    """
    Merge SEO recommendations + GEO priority actions into one ordered,
    de-duplicated implementation plan with before → after framing.
    """
    plan: list[dict] = []
    seen = set()

    # GEO priority actions (already sorted, carry score gains)
    for action in state.get("geo_priority_actions", []) or []:
        key = (action.get("issue", "")[:60]).lower()
        if key in seen:
            continue
        seen.add(key)
        plan.append({
            "area": action.get("category", "GEO"),
            "type": "GEO",
            "change": action.get("issue", ""),
            "how": action.get("solution", ""),
            "expected_gain": action.get("estimated_score_gain", ""),
            "effort": action.get("effort", ""),
            "impact": action.get("impact", ""),
        })

    # LLM / rule-based SEO recommendations
    for rec in state.get("recommendations", []) or []:
        change = rec.get("action", "")
        key = change[:60].lower()
        if not change or key in seen:
            continue
        seen.add(key)
        plan.append({
            "area": rec.get("category", "SEO"),
            "type": "SEO",
            "change": change,
            "how": rec.get("why", rec.get("impact", "")),
            "expected_gain": rec.get("impact", ""),
            "effort": f"{rec.get('effort_hours', '')}h" if rec.get("effort_hours") else rec.get("effort", ""),
            "impact": rec.get("severity", rec.get("impact", "")),
        })

    return plan


async def reevaluation_node(state: SEOState) -> dict:
    """
    Reevaluate all crawled data + recommendations and compile the final,
    downloadable before/after report.
    """
    issues = state.get("issues", []) or []

    # ─── Current scores ───────────────────────────────────────────────────────
    seo_categories = {
        "technical": state.get("technical_result", {}) or {},
        "content": state.get("content_result", {}) or {},
        "onpage": state.get("onpage_result", {}) or {},
        "schema": state.get("schema_result", {}) or {},
        "performance": state.get("performance_result", {}) or {},
        "security": state.get("security_result", {}) or {},
    }
    current_seo = {k: (v.get("score", 0) or 0) for k, v in seo_categories.items()}
    projected_seo = {
        k: _project_seo_score(v, issues, k) for k, v in seo_categories.items()
    }

    current_health = state.get("health_score", 0)
    # Reuse the scorer weights implicitly via simple average-of-deltas projection
    projected_health = round(
        current_health + (sum(projected_seo.values()) - sum(current_seo.values())) / max(1, len(current_seo)) * 0.6,
        1,
    )
    projected_health = min(100, projected_health)

    current_geo = state.get("geo_score", 0)
    projected_geo = state.get("geo_potential_score", current_geo)
    total_geo_gain = state.get("geo_total_potential_gain", 0)

    # ─── Per-engine projection (apply the same proportional GEO lift) ─────────
    engine_scores = (state.get("geo_engine_scores", {}) or {}).get("engines", {})
    geo_lift_ratio = (projected_geo / current_geo) if current_geo > 0 else 1.0
    engine_projection = {}
    for name, data in engine_scores.items():
        cur = data.get("score", 0)
        proj = round(min(100, cur * geo_lift_ratio), 1) if data.get("accessible", True) else cur
        engine_projection[name] = {
            "label": data.get("label", name),
            "current": cur,
            "projected": proj,
            "readiness": data.get("readiness", ""),
        }

    # ─── Snapshots + change plan ──────────────────────────────────────────────
    current_snapshot = _snapshot_current(state)
    projected_snapshot = _snapshot_projected(current_snapshot)
    change_plan = _build_change_plan(state)

    # ─── Counts for the executive summary ─────────────────────────────────────
    severity_counts = {
        "critical": sum(1 for i in issues if i.get("severity") == "critical"),
        "high": sum(1 for i in issues if i.get("severity") == "high"),
        "medium": sum(1 for i in issues if i.get("severity") == "medium"),
        "low": sum(1 for i in issues if i.get("severity") == "low"),
    }

    final_report = {
        "generated_for": state.get("url", ""),
        "site_type": state.get("site_type", "other"),
        "site_purpose": state.get("site_purpose", {}),
        "summary": {
            "health_score": {"current": current_health, "projected": projected_health,
                             "gain": round(projected_health - current_health, 1)},
            "geo_score": {"current": current_geo, "projected": projected_geo,
                          "gain": round(total_geo_gain, 1)},
            "total_changes": len(change_plan),
            "issue_counts": severity_counts,
            "gate_status": state.get("geo_gate_status", "open"),
        },
        "seo_scores": {
            k: {"current": current_seo[k], "projected": projected_seo[k]}
            for k in current_seo
        },
        "engine_projection": engine_projection,
        "current_snapshot": current_snapshot,
        "projected_snapshot": projected_snapshot,
        "change_plan": change_plan,
        "plan_90_day": (state.get("geo_report", {}) or {}).get("plan_90_day", {}),
    }

    return {"final_report": final_report}
