"""
GEO Agent 7: Engine Optimization (per-engine readiness).

Question: "Which specific AI engines is this site actually optimized for?"

A single blended GEO score hides the fact that AI engines diverge sharply in
what they reward. Industry analysis of 100k+ AI answers found only ~11% of
cited domains appeared across multiple platforms — they index and rank
differently. Known tendencies (2025/2026):

  • ChatGPT (OpenAI)     - encyclopedic/authoritative sources, readability,
                          domain authority; live-fetches via ChatGPT-User
  • Perplexity           - recency/freshness, word count, Reddit/community
                          signals, sentence structure; retrieval-index based
  • Gemini (Google)      - inherits Google ranking signals, cross-platform
                          entity authority, structured data
  • Claude (Anthropic)   - multi-source verification, balanced non-promotional
                          content, depth
  • AI Overviews (Google)- word count, structure, traditional ranking signals,
                          schema

This agent does NOT add a new weighted component to the core GEO score.
Instead it REMAPS the existing agent results (+ crawler gate + enrichment)
into a per-engine readiness profile so the user sees where they stand on each
platform and what to fix for each.
"""
from __future__ import annotations

from app.graph.state import SEOState


# Each engine: which underlying signals matter most, and their relative weights.
# Signal keys map to component scores assembled below.
ENGINE_PROFILES = {
    "ChatGPT": {
        "label": "ChatGPT / OpenAI",
        "fetch_bots": ["OAI-SearchBot", "ChatGPT-User", "GPTBot"],
        "weights": {
            "authority": 0.25,
            "entity": 0.20,
            "answer": 0.20,
            "enrichment": 0.20,
            "readability": 0.15,
        },
        "focus": "Encyclopedic authority, clear answers, readability",
    },
    "Perplexity": {
        "label": "Perplexity",
        "fetch_bots": ["PerplexityBot", "Perplexity-User"],
        "weights": {
            "enrichment": 0.25,
            "freshness": 0.20,
            "content_depth": 0.20,
            "answer": 0.20,
            "conversational": 0.15,
        },
        "focus": "Freshness, citations/stats, depth, structured answers",
    },
    "Gemini": {
        "label": "Google Gemini",
        "fetch_bots": ["Google-Extended"],
        "weights": {
            "entity": 0.25,
            "authority": 0.20,
            "answer": 0.20,
            "citation": 0.20,
            "conversational": 0.15,
        },
        "focus": "Entity authority, structured data, traditional ranking",
    },
    "Claude": {
        "label": "Claude / Anthropic",
        "fetch_bots": ["Claude-SearchBot", "Claude-User", "ClaudeBot"],
        "weights": {
            "citation": 0.25,
            "enrichment": 0.25,
            "authority": 0.20,
            "content_depth": 0.15,
            "balance": 0.15,
        },
        "focus": "Multi-source verification, balanced non-promotional content",
    },
    "AI Overviews": {
        "label": "Google AI Overviews",
        "fetch_bots": ["Google-Extended", "Bingbot"],
        "weights": {
            "answer": 0.25,
            "content_depth": 0.20,
            "entity": 0.20,
            "conversational": 0.20,
            "authority": 0.15,
        },
        "focus": "Word count, structure, schema, traditional signals",
    },
}


def _readability_score(answer_result: dict, conversational_result: dict) -> float:
    """Proxy readability from conversational tone + answer structure checks."""
    tone = (conversational_result.get("conversational_tone", {}) or {}).get("score", 0)
    structure = (answer_result.get("structure", {}) or {}).get("score", 0)
    return round((tone * 0.6 + structure * 0.4), 1)


def _content_depth_score(citation_result: dict) -> float:
    """Pull the content-depth sub-score from the citation agent."""
    return (citation_result.get("content_depth", {}) or {}).get("score", 0)


def _balance_score(entity_result: dict) -> float:
    """
    Proxy for 'balanced / non-promotional' content (Claude favors this).
    High vagueness/marketing buzzwords => less balanced. Invert the penalty.
    """
    vagueness = (entity_result.get("vagueness", {}) or {}).get("penalty", 0)
    return round(max(0, 100 - vagueness * 3), 1)


async def engine_optimization_node(state: SEOState) -> dict:
    """
    Compute per-engine readiness from existing agent outputs.

    Runs AFTER geo_scorer so component scores are available.
    """
    scores = state.get("geo_scores", {}) or {}
    entity_result = state.get("geo_entity_result", {}) or {}
    answer_result = state.get("geo_answer_result", {}) or {}
    citation_result = state.get("geo_citation_result", {}) or {}
    conversational_result = state.get("geo_conversational_result", {}) or {}
    enrichment_result = state.get("geo_enrichment_result", {}) or {}
    crawler_result = state.get("geo_crawler_result", {}) or {}

    # Assemble the full signal pool engines draw from
    signals = {
        "entity": scores.get("entity", 0),
        "answer": scores.get("answer", 0),
        "authority": scores.get("authority", 0),
        "citation": scores.get("citation", 0),
        "conversational": scores.get("conversational", 0),
        "enrichment": enrichment_result.get("score", 0),
        "freshness": (enrichment_result.get("freshness", {}) or {}).get("score", 0),
        "readability": _readability_score(answer_result, conversational_result),
        "content_depth": _content_depth_score(citation_result),
        "balance": _balance_score(entity_result),
    }

    engine_access = crawler_result.get("engine_access", {})

    engine_scores: dict[str, dict] = {}
    for engine, profile in ENGINE_PROFILES.items():
        weights = profile["weights"]
        raw = sum(signals.get(sig, 0) * w for sig, w in weights.items())
        raw = round(min(100, max(0, raw)), 1)

        # Apply this engine's own crawler accessibility as a gate
        access = engine_access.get(engine, {"accessible": True})
        accessible = access.get("accessible", True)
        gated = raw if accessible else round(raw * 0.4, 1)

        # Top contributing + lagging signals for guidance
        contribs = sorted(
            ((sig, signals.get(sig, 0), w) for sig, w in weights.items()),
            key=lambda x: x[1],
        )
        weakest = [c[0] for c in contribs[:2]]

        if gated >= 70:
            readiness = "Strong"
        elif gated >= 50:
            readiness = "Moderate"
        elif gated >= 30:
            readiness = "Weak"
        else:
            readiness = "Poor"

        engine_scores[engine] = {
            "label": profile["label"],
            "score": gated,
            "readiness": readiness,
            "accessible": accessible,
            "focus": profile["focus"],
            "improve": weakest,
            "fetch_bots": profile["fetch_bots"],
        }

    # Identify best and worst engines
    ranked = sorted(engine_scores.items(), key=lambda x: x[1]["score"], reverse=True)
    best_engine = ranked[0][0] if ranked else None
    worst_engine = ranked[-1][0] if ranked else None

    issues = []
    for engine, data in engine_scores.items():
        if not data["accessible"]:
            issues.append({
                "signal": f"engine_{engine.lower()}",
                "issue": f"{data['label']}: content is blocked from this engine's crawlers ({', '.join(data['fetch_bots'])})",
                "suggestion": f"Allow {', '.join(data['fetch_bots'])} in robots.txt to become eligible for {data['label']} citations",
                "impact": "Unlocks this engine entirely",
            })
        elif data["score"] < 50:
            label_map = {
                "entity": "entity clarity",
                "answer": "answer extractability",
                "authority": "authority signals",
                "citation": "citation-worthiness",
                "conversational": "conversational coverage",
                "enrichment": "statistics & citations",
                "freshness": "content freshness",
                "readability": "readability",
                "content_depth": "content depth",
                "balance": "balanced/non-promotional tone",
            }
            weak_labels = ", ".join(label_map.get(s, s) for s in data["improve"])
            issues.append({
                "signal": f"engine_{engine.lower()}",
                "issue": f"{data['label']}: low readiness ({data['score']}/100) — {data['focus']}",
                "suggestion": f"To rank in {data['label']}, prioritize: {weak_labels}",
                "impact": "+ engine-specific visibility",
            })

    return {
        "geo_engine_scores": {
            "engines": engine_scores,
            "best_engine": best_engine,
            "worst_engine": worst_engine,
            "signals_used": signals,
            "issues": issues,
        }
    }
