"""Index links and headings from Adobe's After Effects desktop guide.

This stores navigation metadata and source URLs, not Adobe article text.
"""

from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urldefrag, urljoin, urlparse

import requests
from bs4 import BeautifulSoup


HOME = "https://helpx.adobe.com/after-effects/desktop.html"
PREFIX = "https://helpx.adobe.com/after-effects/desktop/"


def links_from_home() -> list[str]:
    response = requests.get(HOME, timeout=25)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    urls = set()
    for link in soup.select("a[href]"):
        url = urldefrag(urljoin(HOME, link["href"]))[0]
        parsed = urlparse(url)
        if url.startswith(PREFIX) and parsed.path.endswith(".html"):
            urls.add(url)
    return sorted(urls)


def index_page(url: str) -> dict:
    response = requests.get(url, timeout=25)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    heading = soup.find("h1")
    if heading is None:
        raise ValueError("No article heading")
    title = re.sub(r"\s+", " ", heading.get_text(" ", strip=True)).strip()
    headings = []
    for element in heading.next_elements:
        if getattr(element, "name", None) in ("footer",):
            break
        if getattr(element, "name", None) in ("h2", "h3"):
            label = re.sub(r"\s+", " ", element.get_text(" ", strip=True)).strip()
            if label and label not in headings:
                headings.append(label)
        if len(headings) >= 120:
            break
    return {"title": title, "url": url, "headings": headings}


def main() -> None:
    parser = argparse.ArgumentParser()
    default_output = ("motion/mcp/knowledge/adobe-ae-desktop.json"
                      if Path("motion/mcp").exists() else "mcp/knowledge/adobe-ae-desktop.json")
    parser.add_argument("--output", default=default_output)
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()
    urls = links_from_home()
    if args.limit:
        urls = urls[: args.limit]
    pages = []
    failures = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(index_page, url): url for url in urls}
        for future in as_completed(futures):
            try:
                pages.append(future.result())
            except (requests.RequestException, ValueError) as error:
                failures.append({"url": futures[future], "error": str(error)[:180]})
    pages.sort(key=lambda row: row["url"])
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(
            {
                "source": HOME,
                "indexedAt": datetime.now(timezone.utc).isoformat(),
                "discovered": len(urls),
                "indexed": len(pages),
                "failures": failures,
                "pages": pages,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Indexed {len(pages)}/{len(urls)} Adobe pages; failures: {len(failures)}")


if __name__ == "__main__":
    main()
