from app.graph.nodes.scorer import _describe_site_purpose, _detect_site_type

html = """<html><head>
<title>Best Running Shoes for Marathons | RunFast Store</title>
<meta name="description" content="Shop premium marathon running shoes with free shipping and 30-day returns.">
<meta property="og:site_name" content="RunFast">
</head><body><h1>Marathon Running Shoes</h1>
<a href="/cart">Cart</a> Add to cart. Buy now. /checkout /products
</body></html>"""

url = "https://www.runfast.com/products/marathon-shoes"
st = _detect_site_type(html, url)
sp = _describe_site_purpose(html, url, st)
with open("_sp_out.txt", "w", encoding="utf-8") as f:
    f.write(f"site_type: {st}\n")
    f.write(f"summary: {sp['summary']}\n")
    f.write(f"page_role: {sp['page_role']}\n")
    f.write(f"topic: {sp['topic']}\n")
    f.write(f"domain: {sp['domain']}\n")
