#!/usr/bin/env python3
"""Add profile.logo_url to every Vivino winery profile in data/wineries/.

The logo is the winery logo image link recorded on the winery page (links_level2): a link whose text names a logo
and whose address is a Vivino winery logo image. Profiles without one get logo_url null. Safe to rerun; nothing is
fetched. Called at the end of build_wineries.py.
Usage: python3 build/add_winery_logos.py [data/wineries]"""
import json, os, re, sys

LOGO = re.compile(r"^https://images\.vivino\.com/wineries/\d+/logos/[\w-]+\.(jpe?g|png|webp)$")


def logo_of(p):
    for l in p.get("links_level2") or []:
        if "logo" in (l.get("text") or "").lower() and LOGO.match(l.get("url") or ""):
            return l["url"]
    return None


def main(d):
    idx = json.load(open(os.path.join(d, "wineries.json"), encoding="utf-8"))
    n = found = 0
    for row in idx["wineries"]:
        path = os.path.join(d, row["file"])
        p = json.load(open(path, encoding="utf-8"))
        p["profile"]["logo_url"] = logo_of(p)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(p, f, ensure_ascii=False, indent=1)
        n += 1; found += p["profile"]["logo_url"] is not None
    print(json.dumps({"profiles": n, "with_logo": found}))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "wineries"))
