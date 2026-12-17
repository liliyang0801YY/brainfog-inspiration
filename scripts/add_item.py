#!/usr/bin/env python3
"""Add one inspiration item to data/inspiration.json.
Downloads (or copies) the image, resizes to 960px-wide JPEG, extracts a palette."""
import argparse, json, os, sys, io, datetime, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "inspiration.json")

def palette(im, n=5):
    q = im.convert("RGB").resize((240, 180)).quantize(colors=10, method=Image.MEDIANCUT)
    cols = q.getpalette(); out = []
    for c, i in sorted(q.getcolors(), reverse=True):
        rgb = tuple(cols[i*3:i*3+3])
        if all(sum((a-b)**2 for a, b in zip(rgb, o))**.5 > 48 for o in out): out.append(rgb)
        if len(out) == n: break
    return ["#%02X%02X%02X" % c for c in out]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True); ap.add_argument("--title", required=True)
    ap.add_argument("--subtitle", default=""); ap.add_argument("--category", choices=["B", "C", "P"], required=True)
    ap.add_argument("--subcats", required=True, help="逗号分隔，取自 taxonomy")
    ap.add_argument("--platform", default="Web"); ap.add_argument("--styles", default="")
    ap.add_argument("--notes", default="", help="用 | 分隔多条借鉴点")
    ap.add_argument("--source", required=True); ap.add_argument("--source-url", required=True)
    ap.add_argument("--image-url"); ap.add_argument("--image-file")
    ap.add_argument("--full-set", action="store_true"); ap.add_argument("--screens", type=int)
    ap.add_argument("--tags", default=""); ap.add_argument("--colors", default="", help="可选，逗号分隔 hex，覆盖自动取色")
    a = ap.parse_args()
    data = json.load(open(DATA, encoding="utf-8"))
    if any(x["id"] == a.id for x in data["items"]): sys.exit("id 已存在: " + a.id)
    if a.image_url:
        req = urllib.request.Request(a.image_url, headers={"User-Agent": "Mozilla/5.0"})
        im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read()))
    elif a.image_file: im = Image.open(a.image_file)
    else: sys.exit("需要 --image-url 或 --image-file")
    im = im.convert("RGB"); w = 960; h = round(im.height * w / im.width)
    rel = "assets/inspiration/%s.jpg" % a.id
    im.resize((w, h), Image.LANCZOS).save(os.path.join(ROOT, rel), "JPEG", quality=82, optimize=True, progressive=True)
    split = lambda s, sep=",": [x.strip() for x in s.split(sep) if x.strip()]
    tx = data["taxonomy"]; valid = [s for c in tx["categories"] if c["key"] == a.category for s in c["subcats"]]
    for s in split(a.subcats):
        if s not in valid: sys.exit("subcat 不在 taxonomy 中: %s（可选：%s）" % (s, "、".join(valid)))
    item = {"id": a.id, "title": a.title, "subtitle": a.subtitle, "category": a.category,
            "subcats": split(a.subcats), "platform": a.platform, "isFullSet": a.full_set,
            "styles": split(a.styles), "colors": split(a.colors) or palette(im),
            "notes": split(a.notes, "|"), "source": a.source, "sourceUrl": a.source_url,
            "image": rel, "addedAt": datetime.date.today().isoformat(), "tags": split(a.tags)}
    if a.screens: item["screens"] = a.screens
    data["items"].insert(0, item); data["updatedAt"] = item["addedAt"]
    json.dump(data, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("added", a.id, "->", rel, "total", len(data["items"]))

if __name__ == "__main__": main()
