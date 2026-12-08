#!/usr/bin/env python3
"""Snapshot scraper for Pulse.

Reads the source list embedded in index.html (<script id="sources">), fetches every
feed, and writes feed.json next to it. Stdlib only, so it runs on a bare GitHub
Actions runner. The web page loads feed.json instantly and then scrapes live on top.
"""
import gzip
import html
import zlib
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
PER_SOURCE = 15
UA = "Mozilla/5.0 (compatible; PulseFeed/1.0; +https://github.com)"


def load_sources():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<script type="application/json" id="sources">(.*?)</script>', page, re.S)
    return json.loads(m.group(1))


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        raw = r.read()
    if raw[:2] == b"\x1f\x8b":
        raw = gzip.decompress(raw)
    elif r.headers.get("Content-Encoding") == "deflate":
        raw = zlib.decompress(raw)
    if not raw.strip():
        raise ValueError("empty body")
    return raw


def local(tag):
    return tag.rsplit("}", 1)[-1].lower()


def strip_html(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s or "")
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def first_img(s):
    m = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', s or "", re.I)
    return html.unescape(m.group(1)) if m else ""


def parse_date(s):
    if not s:
        return None
    s = s.strip()
    try:
        d = parsedate_to_datetime(s)
    except Exception:
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def parse_feed(raw, src):
    root = ET.fromstring(raw)
    nodes = [e for e in root.iter() if local(e.tag) in ("item", "entry")]
    out = []
    for n in nodes[:PER_SOURCE]:
        f = {"title": "", "link": "", "date": "", "img": "", "desc": "", "content": ""}
        for c in n:
            t = local(c.tag)
            txt = (c.text or "").strip()
            if t == "title":
                f["title"] = txt
            elif t == "link":
                href = c.get("href")
                if href and c.get("rel", "alternate") == "alternate":
                    f["link"] = f["link"] or href
                elif txt:
                    f["link"] = f["link"] or txt
            elif t in ("pubdate", "published", "updated", "date") and not f["date"]:
                f["date"] = txt
            elif t in ("description", "summary"):
                f["desc"] = f["desc"] or txt
            elif t in ("encoded", "content"):
                f["content"] = f["content"] or txt
            elif t in ("content", "thumbnail") and c.get("url") and not f["img"]:
                if t == "thumbnail" or (c.get("medium") == "image" or "image" in (c.get("type") or "") or re.search(r"\.(jpe?g|png|webp|gif)", c.get("url"), re.I)):
                    f["img"] = c.get("url")
            elif t == "enclosure" and "image" in (c.get("type") or "") and not f["img"]:
                f["img"] = c.get("url") or ""
            elif t == "group":
                for g in c:
                    if local(g.tag) in ("content", "thumbnail") and g.get("url") and not f["img"]:
                        f["img"] = g.get("url")
            elif t == "image" and not f["img"]:
                f["img"] = c.get("href") or c.get("url") or txt
        if not f["link"] or not f["title"]:
            continue
        img = f["img"] or first_img(f["content"]) or first_img(f["desc"])
        out.append({
            "src": src["id"],
            "title": strip_html(f["title"]),
            "link": f["link"],
            "date": parse_date(f["date"]) or "",
            "img": img if img.startswith("http") else "",
            "text": strip_html(f["desc"] or f["content"])[:500],
        })
    return out


def parse_hf(raw, src):
    out = []
    for p in json.loads(raw)[:PER_SOURCE]:
        paper = p.get("paper", {})
        out.append({
            "src": src["id"],
            "title": p.get("title") or paper.get("title", ""),
            "link": "https://huggingface.co/papers/" + paper.get("id", ""),
            "date": p.get("publishedAt", ""),
            "img": p.get("thumbnail", ""),
            "text": (p.get("summary") or paper.get("summary", ""))[:500],
        })
    return out


def scrape(src):
    try:
        raw = get(src["url"])
        items = parse_hf(raw, src) if src.get("type") == "hf" else parse_feed(raw, src)
        return src["id"], items, None
    except Exception as e:  # one bad feed must not sink the snapshot
        return src["id"], [], f"{type(e).__name__}: {e}"[:160]


def main():
    sources = load_sources()
    items, status = [], {}
    with ThreadPoolExecutor(12) as pool:
        for sid, got, err in pool.map(scrape, sources):
            items += got
            status[sid] = {"count": len(got), "error": err}
            print(f"{'OK ' if got else 'ERR'} {len(got):>3}  {sid}  {err or ''}")
    out = {"generated": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"), "status": status, "items": items}
    (ROOT / "feed.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    ok = sum(1 for s in status.values() if s["count"])
    print(f"\n{len(items)} items from {ok}/{len(sources)} sources -> feed.json")
    if ok == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
