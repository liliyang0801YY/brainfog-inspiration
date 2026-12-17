#!/usr/bin/env python3
"""Add one inspiration item to data/inspiration.json (v3 schema).
Downloads (or copies) the cover image, resizes to 1280px-wide JPEG, extracts a palette.

v3 目录：--category B|C|P，--group 取该大类下的一级目录（如 金融与风控 / 健康与运动），
--subgroups 可选，三级目录（如 教师端 / 仪表盘）。
逐屏：--screen "01|引导页|引导页|/path/or/url" 可重复；第三段为页面类型（taxonomy.pageTypes），
第四段可选，为该单屏图片（本地路径或 URL），没有单屏图时省略（倾斜样机整套展示）。"""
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
    ap.add_argument("--group", required=True, help="一级目录，取自 taxonomy.categories[].groups[].name")
    ap.add_argument("--subgroups", default="", help="可选，三级目录，逗号分隔")
    ap.add_argument("--screen", action="append", default=[], help="逐屏：编号|页面名称|页面类型|单屏图(可选)")
    ap.add_argument("--width", type=int, default=1280, help="封面输出宽度，默认 1280")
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
    def load(src):
        if src.startswith("http"):
            req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"})
            return Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read()))
        return Image.open(src)
    def save(im, rel, width, q):
        im = im.convert("RGB")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(os.path.join(ROOT, rel), "JPEG", quality=q, optimize=True, progressive=True)
        return im
    rel = "assets/inspiration/%s.jpg" % a.id
    im = save(im, rel, a.width, 90)
    split = lambda s, sep=",": [x.strip() for x in s.split(sep) if x.strip()]
    tx = data["taxonomy"]; cat = [c for c in tx["categories"] if c["key"] == a.category][0]
    groups = {g["name"]: g for g in cat["groups"]}
    if a.group not in groups: sys.exit("group 不在 %s 目录中（可选：%s）" % (cat["label"], "、".join(groups)))
    for s in split(a.subgroups):
        if s not in groups[a.group].get("children", []): sys.exit("subgroup 不在「%s」下（可选：%s）" % (a.group, "、".join(groups[a.group].get("children", [])) or "无"))
    screens = []
    for k, raw in enumerate(a.screen):
        parts = [x.strip() for x in raw.split("|")]
        if len(parts) < 3: sys.exit("--screen 格式：编号|页面名称|页面类型|单屏图(可选)")
        if parts[2] not in tx["pageTypes"]: sys.exit("页面类型不在 taxonomy.pageTypes 中：%s（可选：%s）" % (parts[2], "、".join(tx["pageTypes"])))
        sc = {"no": parts[0] or "%02d" % (k + 1), "label": parts[1], "pageType": parts[2]}
        if len(parts) > 3 and parts[3]:
            srel = "assets/inspiration/%s-%s.jpg" % (a.id, sc["no"])
            save(load(parts[3]), srel, 900, 92); sc["image"] = srel
        screens.append(sc)
    item = {"id": a.id, "title": a.title, "subtitle": a.subtitle, "category": a.category,
            "group": a.group, "subgroups": split(a.subgroups), "platform": a.platform, "isFullSet": a.full_set, "split": any("image" in x for x in screens),
            "styles": split(a.styles), "colors": split(a.colors) or palette(im),
            "notes": split(a.notes, "|"), "source": a.source, "sourceUrl": a.source_url,
            "image": rel, "addedAt": datetime.date.today().isoformat(), "tags": split(a.tags)}
    item["screens"] = screens if screens else ([{"no": "%02d" % (k + 1), "label": "", "pageType": ""} for k in range(a.screens)] if a.screens else [])
    data["items"].insert(0, item); data["updatedAt"] = item["addedAt"]
    json.dump(data, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("added", a.id, "->", rel, "total", len(data["items"]))

if __name__ == "__main__": main()
