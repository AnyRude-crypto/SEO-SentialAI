"""
GEO Agent 6: Content Enrichment Score (Princeton GEO levers).

Question: "Does the content use the specific elements that research proves
           boost AI citation rates the most?"

The Princeton "GEO: Generative Engine Optimization" paper (KDD 2024) and its
replications found that three content edits produced the largest visibility
gains in generative engines — far more than stylistic changes like
authoritative tone or simplified wording:

  • Adding STATISTICS      → +30-40% visibility
  • Adding CITATIONS/SOURCES → +30-40% visibility
  • Adding QUOTATIONS       → +25-30% visibility

The existing Citation Probability agent (#4) checks whether content is
*citation-worthy* (original research, depth). This agent is complementary:
it measures whether the page actually *deploys the proven levers* — inline
cited statistics, outbound authoritative references, and named quotations —
at sufficient density. It is weighted heavily because these are the highest-
ROI, most-validated GEO tactics.
"""
from __future__ import annotations

import re
from urllib.parse import urlparse

from bs4 import BeautifulSoup

from app.graph.state import SEOState


def _check_statistics(text: str) -> dict:
    """Density and quality of concrete statistics (strongest lever)."""
    result = {
        "count": 0,
        "examples": [],
        "has_cited_stat": False,
        "score": 0,
    }

    patterns = [
        r'\d+(?:\.\d+)?%',                                   # percentages
        r'(?:\$|£|€|₹)[\d,]+(?:\.\d+)?\s*(?:million|billion|M|B|K|bn|mn)?',  # money
        r'\b\d{1,3}(?:,\d{3})+\b',                           # large counts (1,000+)
        r'\b\d+(?:\.\d+)?x\b',                               # multipliers (3x)
        r'\b\d+(?:\.\d+)?\s*(?:percent|percentage points?)', # spelled-out pct
    ]
    found = []
    for p in patterns:
        found.extend(re.findall(p, text, flags=re.IGNORECASE))

    result["count"] = len(found)
    result["examples"] = found[:6]

    # A statistic placed near a source word is the highest-value form
    if re.search(
        r'(?:\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\b)[^.]{0,60}'
        r'(?:according to|source|study|survey|report|research|per\b|\(\d{4}\))',
        text, flags=re.IGNORECASE,
    ) or re.search(
        r'(?:according to|source|study|survey|report|research)[^.]{0,60}'
        r'(?:\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\b)',
        text, flags=re.IGNORECASE,
    ):
        result["has_cited_stat"] = True

    if result["count"] >= 8:
        result["score"] = 100
    elif result["count"] >= 5:
        result["score"] = 80
    elif result["count"] >= 3:
        result["score"] = 60
    elif result["count"] >= 1:
        result["score"] = 30
    else:
        result["score"] = 0

    if result["has_cited_stat"]:
        result["score"] = min(100, result["score"] + 15)

    return result


def _check_citations(soup: BeautifulSoup, text: str, url: str) -> dict:
    """Outbound references to authoritative external sources."""
    result = {
        "external_link_count": 0,
        "authoritative_link_count": 0,
        "has_inline_citations": False,
        "authoritative_domains": [],
        "score": 0,
    }

    try:
        host = urlparse(url).netloc.lower().replace("www.", "")
    except Exception:
        host = ""

    # Authoritative TLDs / known reference domains
    authoritative_tld = (".gov", ".edu", ".org", ".ac.uk", ".int")
    authoritative_domains = (
        "wikipedia.org", "nih.gov", "who.int", "nature.com", "sciencedirect.com",
        "harvard.edu", "stanford.edu", "mit.edu", "gartner.com", "forrester.com",
        "statista.com", "pewresearch.org", "mckinsey.com", "reuters.com",
        "nytimes.com", "bbc.com", "arxiv.org", "doi.org", "scholar.google.com",
    )

    external = []
    auth_domains_found = set()
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href.startswith("http"):
            continue
        netloc = urlparse(href).netloc.lower().replace("www.", "")
        if not netloc or (host and host in netloc):
            continue
        external.append(netloc)
        if netloc.endswith(authoritative_tld) or any(d in netloc for d in authoritative_domains):
            auth_domains_found.add(netloc)

    result["external_link_count"] = len(external)
    result["authoritative_link_count"] = len(auth_domains_found)
    result["authoritative_domains"] = list(auth_domains_found)[:8]

    # Inline citation markers like [1], (Smith, 2024), superscripts
    if re.search(r'\[\d+\]|\(\w[\w\s.&]+,\s*\d{4}\)', text):
        result["has_inline_citations"] = True

    score = 0
    if result["authoritative_link_count"] >= 3:
        score += 55
    elif result["authoritative_link_count"] >= 1:
        score += 35

    if result["external_link_count"] >= 5:
        score += 25
    elif result["external_link_count"] >= 2:
        score += 15

    if result["has_inline_citations"]:
        score += 20

    result["score"] = min(100, score)
    return result


def _check_quotations(soup: BeautifulSoup, text: str) -> dict:
    """Named expert quotations and attributed statements."""
    result = {
        "blockquote_count": 0,
        "attributed_quote_count": 0,
        "has_named_expert": False,
        "score": 0,
    }

    blockquotes = soup.find_all("blockquote")
    result["blockquote_count"] = len(blockquotes)

    # Quoted text followed/preceded by an attribution + role
    attributed = re.findall(
        r'"[^"]{15,300}"\s*[—\-–,]\s*[A-Z][a-zA-Z.]+(?:\s+[A-Z][a-zA-Z.]+)*',
        text,
    )
    result["attributed_quote_count"] = len(attributed)

    if re.search(
        r'(?:said|says|according to|explained|noted|stated|told)\s+'
        r'[A-Z][a-zA-Z.]+(?:\s+[A-Z][a-zA-Z.]+)*'
        r'[^.]{0,40}(?:CEO|CTO|founder|director|professor|Dr\.|analyst|expert|researcher|president|head of)',
        text,
    ):
        result["has_named_expert"] = True

    score = 0
    if result["blockquote_count"] >= 2:
        score += 30
    elif result["blockquote_count"] >= 1:
        score += 15

    if result["attributed_quote_count"] >= 2:
        score += 35
    elif result["attributed_quote_count"] >= 1:
        score += 20

    if result["has_named_expert"]:
        score += 30

    result["score"] = min(100, score)
    return result


def _check_freshness(text: str) -> dict:
    """Recency signals — AI engines (esp. Perplexity) favor fresh content."""
    result = {"has_recent_year": False, "year_found": "", "score": 0}
    # Look for recent years (kept relative-safe: current era 2024-2027)
    years = re.findall(r'\b(20(?:2[4-9]|3\d))\b', text)
    if years:
        result["has_recent_year"] = True
        result["year_found"] = max(years)
        result["score"] = 100
    elif re.search(r'(?:updated|last revised|as of|recently)\b', text, re.IGNORECASE):
        result["has_recent_year"] = True
        result["score"] = 60
    return result


async def content_enrichment_node(state: SEOState) -> dict:
    """
    GEO Agent 6: Measure deployment of the highest-ROI GEO levers.

    Scoring (research-weighted — statistics & citations dominate):
    - Statistics density:   35 pts
    - Citations/sources:    35 pts
    - Quotations:           20 pts
    - Freshness:            10 pts
    """
    html = state.get("html", "")
    url = state.get("url", "")

    if not html:
        return {
            "geo_enrichment_result": {
                "score": 0,
                "statistics": {},
                "citations": {},
                "quotations": {},
                "freshness": {},
                "issues": [],
            }
        }

    soup_full = BeautifulSoup(html, "lxml")
    soup_text = BeautifulSoup(html, "lxml")
    for tag in soup_text(["script", "style"]):
        tag.decompose()
    text = soup_text.get_text(separator=" ", strip=True)

    statistics = _check_statistics(text)
    citations = _check_citations(soup_full, text, url)
    quotations = _check_quotations(soup_full, text)
    freshness = _check_freshness(text)

    score = (
        statistics["score"] * 0.35
        + citations["score"] * 0.35
        + quotations["score"] * 0.20
        + freshness["score"] * 0.10
    )
    score = round(min(100, max(0, score)), 1)

    issues = []
    if statistics["score"] < 60:
        issues.append({
            "signal": "statistics",
            "issue": "Too few concrete statistics — the single strongest GEO lever (Princeton GEO: +30-40% visibility)",
            "suggestion": "Add specific numbers throughout: percentages, dollar figures, counts, growth multiples. Pair each with a source where possible",
            "impact": "+12 GEO points",
        })

    if citations["score"] < 50:
        issues.append({
            "signal": "citations",
            "issue": "Weak outbound citations to authoritative sources (research-validated +30-40% lever)",
            "suggestion": "Link to .gov/.edu/.org sources, research papers, and recognized data providers (Statista, Pew, Gartner). Add inline citation markers like [1] or (Author, Year)",
            "impact": "+12 GEO points",
        })

    if quotations["score"] < 40:
        issues.append({
            "signal": "quotations",
            "issue": "No attributed expert quotations (validated +25-30% lever)",
            "suggestion": "Add named quotes from experts with their title/role, e.g. '\"...\" — Jane Doe, CTO of Acme'. Use <blockquote> markup",
            "impact": "+8 GEO points",
        })

    if freshness["score"] < 60:
        issues.append({
            "signal": "freshness",
            "issue": "No recency signals — retrieval engines like Perplexity favor fresh content",
            "suggestion": "Add/visibly display a recent 'last updated' date and reference current-year data",
            "impact": "+4 GEO points",
        })

    return {
        "geo_enrichment_result": {
            "score": score,
            "statistics": statistics,
            "citations": citations,
            "quotations": quotations,
            "freshness": freshness,
            "issues": issues,
        }
    }
