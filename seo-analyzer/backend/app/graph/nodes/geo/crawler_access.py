"""
GEO Gate Agent: AI Crawler Accessibility (runs BEFORE the 5 analysis agents).

Question: "Can AI engines actually reach this content at all?"

This is a HARD GATE, not a weighted scoring factor. A page can ace every
other GEO agent and still be invisible to AI search if robots.txt blocks the
AI crawlers. Crawler accessibility therefore produces a MULTIPLIER applied to
the final GEO score, not just points.

IMPORTANT — no extra crawling: this node does NOT make any HTTP requests.
It reuses the robots.txt content that the technical analyzer already fetched
(stored in state["technical_result"]["robots_txt"]). Analysis stays scoped to
the single page the user submitted.

Three categories of AI bots (per 2025/2026 crawler research):
  1. Training crawlers      - feed foundation models (GPTBot, ClaudeBot,
                              Google-Extended, CCBot, Applebot-Extended)
  2. Search/retrieval bots  - index for AI answers + provide citations
                              (OAI-SearchBot, PerplexityBot, Claude-SearchBot,
                              DuckAssistBot, Bingbot)
  3. User-triggered fetchers- live fetch when a user asks (ChatGPT-User,
                              Perplexity-User, Claude-User, Google-Extended)

Search/retrieval + user-triggered bots are the ones that actually drive
citations, so blocking them is weighted most heavily.
"""
from __future__ import annotations

from app.graph.state import SEOState


# AI crawler user agents grouped by category and the engine they serve.
# weight = relative importance for AI-search visibility (citations).
AI_CRAWLERS = {
    # ─── Search / retrieval bots (drive citations — highest weight) ───────────
    "OAI-SearchBot":     {"category": "search",   "engine": "ChatGPT",    "weight": 3},
    "PerplexityBot":     {"category": "search",   "engine": "Perplexity", "weight": 3},
    "Claude-SearchBot":  {"category": "search",   "engine": "Claude",     "weight": 3},
    "DuckAssistBot":     {"category": "search",   "engine": "DuckAssist", "weight": 1},
    "Bingbot":           {"category": "search",   "engine": "Copilot",    "weight": 2},
    # ─── User-triggered fetchers (live fetch on user request — high weight) ───
    "ChatGPT-User":      {"category": "user",     "engine": "ChatGPT",    "weight": 3},
    "Perplexity-User":   {"category": "user",     "engine": "Perplexity", "weight": 3},
    "Claude-User":       {"category": "user",     "engine": "Claude",     "weight": 2},
    # ─── Training crawlers (feed models — moderate weight) ────────────────────
    "GPTBot":            {"category": "training", "engine": "ChatGPT",    "weight": 2},
    "ClaudeBot":         {"category": "training", "engine": "Claude",     "weight": 2},
    "Google-Extended":   {"category": "training", "engine": "Gemini",     "weight": 2},
    "Applebot-Extended": {"category": "training", "engine": "Apple",      "weight": 1},
    "CCBot":             {"category": "training", "engine": "CommonCrawl","weight": 1},
}


def _parse_robots(content: str) -> list[dict]:
    """
    Parse robots.txt into a list of {agents: [...], disallow: [...]} groups.
    Tracks which user-agents share a rule block.
    """
    groups: list[dict] = []
    current_agents: list[str] = []
    current_disallow: list[str] = []
    last_was_agent = False

    for raw in content.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if ":" not in line:
            continue
        field, value = line.split(":", 1)
        field = field.strip().lower()
        value = value.strip()

        if field == "user-agent":
            # New group starts when we hit a user-agent after a directive
            if not last_was_agent and current_agents:
                groups.append({"agents": current_agents, "disallow": current_disallow})
                current_agents = []
                current_disallow = []
            current_agents.append(value)
            last_was_agent = True
        elif field == "disallow":
            current_disallow.append(value)
            last_was_agent = False
        else:
            last_was_agent = False

    if current_agents:
        groups.append({"agents": current_agents, "disallow": current_disallow})

    return groups


def _is_blocked(bot: str, groups: list[dict]) -> bool:
    """
    Determine whether a specific bot is blocked from the site root.

    A bot is blocked if a group matching its name (or '*') has a
    'Disallow: /' rule. Bot-specific rules override the wildcard group.
    """
    bot_lower = bot.lower()

    bot_specific = None
    wildcard = None

    for group in groups:
        agents_lower = [a.lower() for a in group["agents"]]
        if bot_lower in agents_lower:
            bot_specific = group
        if "*" in agents_lower:
            wildcard = group

    target = bot_specific if bot_specific is not None else wildcard
    if target is None:
        return False  # No matching rule = allowed

    # Blocked only if a blanket root disallow exists
    for rule in target["disallow"]:
        if rule.strip() == "/":
            return True
    return False


async def crawler_access_node(state: SEOState) -> dict:
    """
    GEO Gate: Evaluate whether AI crawlers can access the site.

    Reuses robots.txt already fetched by the technical analyzer — makes NO
    additional network requests, so analysis stays scoped to the given page.

    Produces:
    - score (0-100): accessibility score
    - multiplier (0.4-1.0): applied to the final GEO score downstream
    - gate_status: "open" | "partial" | "blocked"
    - per-bot and per-engine accessibility detail
    - issues with concrete robots.txt fixes
    """
    # Reuse the robots.txt the technical analyzer already fetched (no new crawl)
    technical = state.get("technical_result", {}) or {}
    robots = technical.get("robots_txt", {}) or {}
    robots_text = robots.get("content", "") or ""
    robots_exists = bool(robots.get("exists")) and robots_text.strip() != ""

    groups = _parse_robots(robots_text) if robots_exists else []

    # Evaluate every known AI crawler
    bots_detail: list[dict] = []
    blocked_weight = 0
    total_weight = 0
    blocked_search_or_user = []

    for bot, meta in AI_CRAWLERS.items():
        blocked = _is_blocked(bot, groups) if robots_exists else False
        total_weight += meta["weight"]
        if blocked:
            blocked_weight += meta["weight"]
            if meta["category"] in ("search", "user"):
                blocked_search_or_user.append(bot)
        bots_detail.append({
            "bot": bot,
            "engine": meta["engine"],
            "category": meta["category"],
            "blocked": blocked,
        })

    # Per-engine accessibility (an engine is "accessible" if NOT all its bots are blocked)
    engines: dict[str, dict] = {}
    for d in bots_detail:
        eng = d["engine"]
        engines.setdefault(eng, {"total": 0, "blocked": 0})
        engines[eng]["total"] += 1
        if d["blocked"]:
            engines[eng]["blocked"] += 1
    engine_access = {
        eng: {
            "accessible": v["blocked"] < v["total"],
            "blocked_bots": v["blocked"],
            "total_bots": v["total"],
        }
        for eng, v in engines.items()
    }

    # Score: % of weighted crawler access available
    if total_weight > 0:
        access_ratio = 1 - (blocked_weight / total_weight)
    else:
        access_ratio = 1.0
    score = round(access_ratio * 100, 1)

    # Multiplier: this is the hard gate. Blocking citation-driving bots hurts most.
    # - All accessible           → 1.0
    # - Some search/user blocked → scaled 0.4..0.95
    # - Everything blocked       → 0.4 (content still has latent value if unblocked)
    multiplier = round(0.4 + 0.6 * access_ratio, 3)

    if access_ratio >= 0.95:
        gate_status = "open"
    elif access_ratio >= 0.5:
        gate_status = "partial"
    else:
        gate_status = "blocked"

    # ─── Issues ───────────────────────────────────────────────────────────────
    issues = []

    if not robots_exists:
        # No robots.txt = everything allowed = good for AI access, but worth noting
        issues.append({
            "signal": "robots_txt",
            "issue": "No robots.txt found — AI crawlers are allowed by default",
            "suggestion": "Add a robots.txt that explicitly Allows AI search bots (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot, Claude-SearchBot) and links your sitemap",
            "impact": "+0 GEO points (already accessible, but explicit allow-listing is best practice)",
        })

    if blocked_search_or_user:
        issues.append({
            "signal": "ai_crawler_blocked",
            "issue": f"CRITICAL: robots.txt blocks citation-driving AI bots ({', '.join(blocked_search_or_user[:5])}) — your content is invisible to those AI engines no matter how good it is",
            "suggestion": "Remove the Disallow: / rules for these user-agents in robots.txt. These bots fetch content to generate cited AI answers",
            "impact": "Unblocking restores full GEO score (currently gated)",
        })

    blocked_training = [d["bot"] for d in bots_detail if d["blocked"] and d["category"] == "training"]
    if blocked_training:
        issues.append({
            "signal": "training_crawler_blocked",
            "issue": f"Training crawlers blocked ({', '.join(blocked_training[:5])}) — reduces long-term presence in model knowledge",
            "suggestion": "Decide intentionally: allow training bots for maximum visibility, or block only if you have IP/licensing concerns",
            "impact": "+5 GEO points (long-term model familiarity)",
        })

    # llms.txt is an emerging, unproven, optional standard. We do NOT crawl for
    # it (keeps requests scoped to the page). Surface as an informational tip only.
    issues.append({
        "signal": "llms_txt",
        "issue": "Consider an llms.txt file (optional, emerging standard)",
        "suggestion": "Adding an llms.txt at the root summarizing key pages is low-risk and cheap, though no major AI provider has confirmed reading it yet",
        "impact": "+0 GEO points (experimental — not a proven lever)",
    })

    return {
        "geo_crawler_result": {
            "score": score,
            "multiplier": multiplier,
            "gate_status": gate_status,
            "robots_txt_exists": robots_exists,
            "access_ratio": round(access_ratio, 3),
            "bots": bots_detail,
            "engine_access": engine_access,
            "blocked_search_or_user": blocked_search_or_user,
            "has_llms_txt": None,  # not checked — avoids extra crawling
            "issues": issues,
        }
    }
