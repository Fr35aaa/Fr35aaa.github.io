#!/usr/bin/env python3
"""Build the static article index used by Ja1l13reak5."""

import argparse
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def build_index(article_dir: Path) -> list[dict[str, str]]:
    files = sorted((p for p in article_dir.iterdir() if p.is_file()), key=lambda p: p.name.casefold())
    images: dict[str, list[Path]] = {}
    for path in files:
        if path.suffix.lower() in IMAGE_EXTENSIONS:
            images.setdefault(path.stem.casefold(), []).append(path)

    entries = []
    for path in files:
        if path.suffix.lower() != ".txt":
            continue
        text = path.read_text(encoding="utf-8-sig").strip()
        if not text:
            raise ValueError(f"Article is empty: {path.name}")
        lines = text.splitlines()
        title_index = next((i for i, line in enumerate(lines) if line.strip()), None)
        if title_index is None:
            raise ValueError(f"Article title is empty: {path.name}")
        title = lines[title_index].strip()
        body = "\n".join(lines[title_index + 1:]).strip()
        matches = images.get(path.stem.casefold(), [])
        if len(matches) > 1:
            raise ValueError(f"Multiple banner images match {path.name}: {', '.join(p.name for p in matches)}")
        entries.append({
            "id": path.name,
            "title": title,
            "body": body,
            "image": f"../article/{quote(matches[0].name, safe='')}" if matches else "",
        })
    return entries


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--articles", type=Path, default=ROOT / "article")
    parser.add_argument("--output", type=Path, default=ROOT / "Ja1l13reak5" / "articles.json")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    data = build_index(args.articles)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Indexed {len(data)} article(s) in {args.output}")


if __name__ == "__main__":
    main()