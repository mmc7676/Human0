"""Build the wine browser's data file from the MCP server's wines.json (wine records only).
Usage: build_ui_data.py data/wines.json ui/wines.json [data/wineries]"""
import json, os, re, sys, collections

SRC, OUT = sys.argv[1], sys.argv[2]
WINERY_DIR = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(SRC)), "wineries")
doc = json.load(open(SRC))
wines = [w for w in doc["wines"] if w["is_wine"]]

COUNTRY_WORDS = [  # (regex, country) checked in order
    (r"\bnew ?zealand\b|marlborough", "New Zealand"),
    (r"\bfrance\b|champagne|bordeaux|beaujolais|sancerre|c[oô]tes? d[ue] rh[oô]ne|\brh[oô]ne\b|provence|loire|bourgogne|burgundy|languedoc|cr[eé]mant", "France"),
    (r"\bitaly\b|piemonte|piedmont|tuscany|toscana|chianti|barolo|prosecco|veneto|sicil", "Italy"),
    (r"\bspain\b|rioja|cava\b|castilla", "Spain"),
    (r"\bportugal\b|vinho verde|douro", "Portugal"),
    (r"\bargentina\b|mendoza", "Argentina"),
    (r"\bchile\b", "Chile"),
    (r"\baustralia\b|barossa", "Australia"),
    (r"\baustria\b", "Austria"),
    (r"\bgermany\b|mosel", "Germany"),
    (r"\bsouth africa\b", "South Africa"),
    (r"\bgreece\b", "Greece"),
    (r"a/o world", "Multiple countries"),
    (r"\busa\b|united states|\bamerican?\b|california|\bca\b|oregon|washington|napa|sonoma|paso robles|mendocino|monterey|columbia valley|central coast|lodi|santa barbara|\bdomestic\b|a/o usa", "United States"),
]

def derive_country(w):
    lf = w.get("label_facts") or {}
    fields = [lf.get("country_of_origin"), lf.get("country_string"), lf.get("import"), lf.get("appellation"),
              w.get("vineyard_location"), w.get("product_name"), w.get("page_title")]
    for f in fields:
        if not f:
            continue
        t = str(f).lower()
        for rx, c in COUNTRY_WORDS:
            if re.search(rx, t):
                return c
    return None

def pct(note):
    m = re.match(r"(\d+)% off", note or "")
    return int(m.group(1)) if m else None

def vivino_fields(w):
    """Vivino summary for the page. Review texts stay in the server data; the page gets only the word cloud."""
    v = w.get("vivino") or {}
    status = v.get("match_status") or "not_searched"
    out = {"v_status": status}
    if status == "matched":
        page = v.get("page") or {}
        out.update(v_rating=v.get("rating"), v_count=v.get("ratings_count"), v_url=v.get("url"),
                   v_winery=page.get("page_winery"), v_winery_url=page.get("page_winery_url"),
                   v_title=page.get("page_h1"), v_reviews=v.get("reviews_counted", 0),
                   v_cloud=[[c["word"], c["count"]] for c in (v.get("word_cloud") or [])],
                   v_cloud_src=("taste" if v.get("word_cloud_source") == "vivino_taste_summary" else
                                "reviews" if v.get("word_cloud") else
                                "none_shown" if v.get("captured") == "2026-11-22" and not v.get("reused_from") else None),
                   v_taste_n=(v.get("taste_summary") or {}).get("based_on_reviews"),
                   v_groups=taste_groups(v.get("taste_summary")))
    return out


def taste_groups(ts):
    """[[group, mentions, inferred], ...] by mentions; inferred is 1 when the name was matched by keyword."""
    merged = {}
    for g in (ts or {}).get("groups") or []:
        if not g.get("group"):
            continue
        m = merged.setdefault(g["group"], [g["group"], 0, 0])
        m[1] += g.get("mentions") or 0
        m[2] = max(m[2], 1 if g.get("group_source") == "keyword_lookup" else 0)
    return sorted(merged.values(), key=lambda m: (-m[1], m[0])) or None


VIVINO = re.compile(r"^https://www\.vivino\.com/[^?#\s]*$")


def load_wineries(d):
    """scw_id -> winery profile, from the Vivino winery capture (empty when absent)."""
    idx_path = os.path.join(d, "wineries.json")
    if not os.path.exists(idx_path):
        return {}
    idx = json.load(open(idx_path, encoding="utf-8"))
    by_url = {}
    for row in idx["wineries"]:
        p = json.load(open(os.path.join(d, row["file"]), encoding="utf-8"))
        by_url[p["vivino_winery_url"]] = p
    return {scw: by_url[l["vivino_winery_url"]] for scw, l in idx["wine_to_winery"].items() if l["vivino_winery_url"] in by_url}


WINERY_OF = load_wineries(WINERY_DIR)


def winery_fields(w):
    """Slim winery block. Only vivino.com links are kept; the winery's own site and social links stay in the server data."""
    p = WINERY_OF.get(w["scw_id"])
    if not p:
        return {"w_status": "not_found"}
    if p["match_status"] != "matched":
        return {"w_status": p["match_status"]}
    pr = p.get("profile") or {}
    more = [[x["name"], x["url"]] for x in p.get("wines_on_page") or [] if x.get("url") and VIVINO.match(x["url"])][:6]
    url = p["vivino_winery_url"] if VIVINO.match(p["vivino_winery_url"]) else None
    return {"w_status": "matched", "w_conf": p["match_confidence"], "w_name": pr.get("name"), "w_url": url,
            "w_country": pr.get("country"), "w_region": pr.get("region"), "w_rating": pr.get("avg_rating"),
            "w_count": pr.get("ratings_count"), "w_wines": pr.get("wines_count"), "w_owner": pr.get("owned_by"),
            "w_founded": pr.get("founded"), "w_logo": pr.get("logo_url"), "w_summary": pr.get("description_summary"), "w_more": more or None,
            "w_wf": [i for i in p.get("wf_wine_ids") or [] if i != w["scw_id"]] or None}


rows = []
for w in wines:
    rows.append({
        "id": w["scw_id"], "pos": w["grid_position"], "asin": w["asin"],
        "brand": w["brand"], "name": w["product_name"], "page_title": w["page_title"], "grid_title": w["grid_title"],
        "size": w["size"], "size_raw": w["size_raw"],
        "price": w["price_usd"], "list_price": w["list_price_usd"], "off_pct": pct(w["discount_note"]),
        "variants": w["variants_note"],
        "color": w["color"], "varietal": w["varietal"], "country": w["country"] if "country_source" in w else derive_country(w),
        "country_source": w.get("country_source"),
        "location": w["vineyard_location"], "abv": w["abv_pct"], "non_alcoholic": w["non_alcoholic"],
        "aisle": (w["in_store_location"] or "").replace("Located in ", "") or None,
        "vintage": w["vintage"], "winemaking": w["winemaking"], "tasting": w["tasting_notes"],
        "pairing": w["pairing"], "other": w["other_notes"], "label_facts": w["label_facts"] or {},
        "bullets": w["description_bullets"], "sections": w["other_sections"] or {}, "url": w["url"],
        **vivino_fields(w), **winery_fields(w),
    })
rows.sort(key=lambda r: r["pos"])
with open(OUT, "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n")
print("rows", len(rows), "country", collections.Counter(r["country"] for r in rows).most_common())
print("source", json.dumps(doc["source"]))
print("vivino", collections.Counter(r["v_status"] for r in rows), "rated", sum(1 for r in rows if r.get("v_rating") is not None),
      "with cloud", sum(1 for r in rows if r.get("v_cloud")))
print("winery", collections.Counter(r["w_status"] for r in rows), "with region", sum(1 for r in rows if r.get("w_region")))
