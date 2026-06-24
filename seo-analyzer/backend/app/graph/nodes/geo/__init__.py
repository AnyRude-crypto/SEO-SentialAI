"""
GEO (Generative Engine Optimization) Agent Nodes.

GEO analyzes how well a website is optimized for AI-powered search engines
(ChatGPT, Perplexity, Google AI Overviews, Copilot, etc.)

The GEO system uses a crawler gate + 7 specialized agents:
0. Crawler Access Gate     - Can AI bots even reach the content? (hard gate/multiplier)
1. Entity Understanding    - Can AI identify what this business is?
2. Answer Extraction       - Can AI extract direct answers from content?
3. Authority & Trust       - Why should AI trust this source?
4. Citation Probability    - Would AI cite this as a source?
5. Conversational Search   - Does content match how users ask AI?
6. Content Enrichment      - Does content deploy statistics/citations/quotes (Princeton GEO levers)?
7. Engine Optimization     - Per-engine readiness (ChatGPT/Perplexity/Gemini/Claude/AI Overviews)

Plus:
8. GEO Scorer - Computes weighted, gated GEO score
9. GEO Improvement Agent - Generates prioritized fixes
10. GEO Report Agent - Produces final GEO strategy report
"""

from app.graph.nodes.geo.crawler_access import crawler_access_node
from app.graph.nodes.geo.entity_understanding import entity_understanding_node
from app.graph.nodes.geo.answer_extraction import answer_extraction_node
from app.graph.nodes.geo.authority_trust import authority_trust_node
from app.graph.nodes.geo.citation_probability import citation_probability_node
from app.graph.nodes.geo.conversational_search import conversational_search_node
from app.graph.nodes.geo.content_enrichment import content_enrichment_node
from app.graph.nodes.geo.engine_optimization import engine_optimization_node
from app.graph.nodes.geo.geo_scorer import geo_scorer_node
from app.graph.nodes.geo.geo_improvement import geo_improvement_node
from app.graph.nodes.geo.geo_report import geo_report_node
from app.graph.nodes.geo.reevaluation import reevaluation_node

__all__ = [
    "crawler_access_node",
    "entity_understanding_node",
    "answer_extraction_node",
    "authority_trust_node",
    "citation_probability_node",
    "conversational_search_node",
    "content_enrichment_node",
    "engine_optimization_node",
    "geo_scorer_node",
    "geo_improvement_node",
    "geo_report_node",
    "reevaluation_node",
]
