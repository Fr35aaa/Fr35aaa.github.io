#!/usr/bin/env python3
"""Build the static article index used by Ja1l13reak5."""

import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"}


def latest_commit_times(article_dir: Path) -> dict[str, int]:
    try:
        result = subprocess.run(
            ["git", "-C", str(article_dir.parent), "log", "-z", "--format=format:%x00%ct%x00", "--name-only", "--", article_dir.name],
            check=True,
            capture_output=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return {}

    commit_time = 0
    timestamps: dict[str, int] = {}
    for token in result.stdout.split(b"\0"):
        value = token.decode("utf-8", errors="surrogateescape")
        if value.startswith("\n"):
            value = value[1:]
        if not value:
            continue
        if value.isdecimal():
            commit_time = int(value)
        elif commit_time:
            timestamps.setdefault(Path(value).name, commit_time)
    return timestamps


def build_index(article_dir: Path) -> list[dict[str, str]]:
    files = sorted((p for p in article_dir.iterdir() if p.is_file()), key=lambda p: p.name.casefold())
    images: dict[str, list[Path]] = {}
    for path in files:
        if path.suffix.lower() in IMAGE_EXTENSIONS:
            images.setdefault(path.stem.casefold(), []).append(path)

    entries = []
    commit_times = latest_commit_times(article_dir)
    for path in files:
        if path.suffix.lower() != ".txt":
            continue
        text = path.read_text(encoding="utf-8-sig").lstrip("\ufeff")
        if not text.strip():
            raise ValueError(f"Article is empty: {path.name}")
        lines = text.splitlines()
        title_index = next((i for i, line in enumerate(lines) if line.strip()), None)
        if title_index is None:
            raise ValueError(f"Article title is empty: {path.name}")
        title = lines[title_index].strip()
        body_start_line = title_index + 1
        if len(title) > 180:
            title = path.stem.replace("-", " ").replace("_", " ")
            body_start_line = 0
        elif title.startswith("#"):
            heading = title.lstrip("#")
            if heading.startswith(" "):
                title = heading.strip()
        body = "\n".join(lines[body_start_line:]).strip()
        matches = images.get(path.stem.casefold(), [])
        if len(matches) > 1:
            raise ValueError(f"Multiple banner images match {path.name}: {', '.join(p.name for p in matches)}")
        entries.append((commit_times.get(path.name, int(path.stat().st_mtime)), {
            "id": path.name,
            "title": title,
            "body": " ".join(body[:512].split())[:180],
            "bodyFile": f"../article/{quote(path.name, safe='')}",
            "bodyStartLine": body_start_line,
            "image": f"../article/{quote(matches[0].name, safe='')}" if matches else "",
        }))
    entries.sort(key=lambda item: (-item[0], item[1]["id"].casefold()))
    return [entry for _, entry in entries]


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