#!/usr/bin/env python3
"""Import article documents from the adjacent workspace articles/ directory."""

import argparse
import shutil
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = ROOT.parent / "articles"
ICON_IDS = {
    "ALIBABA": "alibabacloud",
    "ANTHROPIC": "anthropic",
    "APPLE": "apple",
    "BRAVE": "brave",
    "CURSOR": "cursor",
    "DEEPSEEK": "deepseek",
    "GOOGLE": "google",
    "META": "meta",
    "NVIDIA": "nvidia",
    "PERPLEXITY": "perplexity",
}
COLORS = {
    "1337": ("#10151f", "#92f3b3"),
    "AAA": ("#181818", "#e5e5e5"),
    "ALIBABA": ("#fff8eb", "#ff6a00"),
    "AMAZON": ("#111827", "#ff9900"),
    "ANTHROPIC": ("#f5f0e8", "#c16b3a"),
    "APPLE": ("#f5f5f7", "#171719"),
    "BRAVE": ("#fff4eb", "#fb542b"),
    "CHATGPT": ("#f1f7f4", "#10a37f"),
    "COHERE": ("#f7f4ed", "#39594d"),
    "CURSOR": ("#f2f3f5", "#111827"),
    "DEEPSEEK": ("#eff6ff", "#4d6bfe"),
    "FETCHAI": ("#eff9f7", "#00a98f"),
    "GOOGLE": ("#ffffff", "#4285f4"),
    "GRAYSWAN": ("#f4f4f5", "#34343c"),
    "GROK-MEGA": ("#111111", "#f4f4f4"),
    "HUME": ("#f8f0f3", "#d45a88"),
    "INCEPTION": ("#f1f3ff", "#6264ef"),
    "INFLECTION": ("#fff6ed", "#ee8955"),
    "LIQUIDAI": ("#eaf9fa", "#0c9ca7"),
    "META": ("#f2f7ff", "#0866ff"),
    "MICROSOFT": ("#f5f5f5", "#737373"),
    "MIDJOURNEY": ("#f2f1f7", "#393650"),
    "MISTRAL": ("#fff5ed", "#f26736"),
    "MOONSHOT": ("#f1f1f1", "#222222"),
    "MULTION": ("#eff3ff", "#405de6"),
    "NOUS": ("#f1f1f6", "#514f81"),
    "NVIDIA": ("#f3f9f0", "#76b900"),
    "OPENAI": ("#eff7f5", "#10a37f"),
    "PERPLEXITY": ("#eff7f5", "#20808d"),
    "REFLECTION": ("#f3f0ff", "#7054d8"),
    "REKA": ("#eff7f7", "#287b7d"),
    "SYSTEMPROMPTS": ("#171717", "#e9c46a"),
    "TOKEN80M8": ("#17151c", "#cdb8ff"),
    "TOKENADE": ("#fff3ed", "#ed6237"),
    "WINDSURF": ("#eff7fa", "#168aad"),
    "XAI": ("#111111", "#ffffff"),
    "ZAI": ("#f2f5ff", "#405de6"),
    "ZYPHRA": ("#f1f5ee", "#58734f"),
    "-MISCELLANEOUS-": ("#f5f0e7", "#9b744b"),
    "#MOTHERLOAD": ("#18201d", "#a4d5ad"),
}


def icon_paths(stem: str) -> tuple[str, str]:
    icon_id = ICON_IDS.get(stem)
    if not icon_id:
        return "", ""
    request = urllib.request.Request(
        f"https://cdn.simpleicons.org/{quote(icon_id)}",
        headers={"User-Agent": "ArticleArchiveAssetBuilder/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=12) as response:
            root = ET.fromstring(response.read())
    except (OSError, ET.ParseError, urllib.error.URLError):
        return "", ""

    paths = []
    for element in root.iter():
        if element.tag.rsplit("}", 1)[-1] == "path" and element.get("d"):
            paths.append(f'<path d="{element.get("d")}"/>')
    return root.get("fill", "#252525"), "".join(paths)


def make_banner(stem: str) -> str:
    background, accent = COLORS.get(stem, ("#f3f1ec", "#6e6255"))
    label = {
        "-MISCELLANEOUS-": "THE LIBRARY",
        "#MOTHERLOAD": "MOTHERLOAD",
        "1337": "LEET SPEAK",
        "AAA": "SYSTEM PROMPT",
        "GROK-MEGA": "GROK",
        "SYSTEMPROMPTS": "SYSTEM PROMPTS",
        "TOKEN80M8": "TOKEN 80M8",
        "TOKENADE": "TOKENADE",
    }.get(stem, stem.replace("-", " "))
    fill, paths = icon_paths(stem)
    if paths:
        logo = (
            f'<svg x="440" y="98" width="320" height="320" viewBox="0 0 24 24" '
            f'fill="{fill}" aria-hidden="true">{paths}</svg>'
        )
        word_y = 500
    else:
        initials = "".join(part[0] for part in label.split() if part)[:3]
        if stem == "MICROSOFT":
            logo = ('<g transform="translate(506 126)" fill="#737373">'
                    '<path d="M0 0h82v82H0zM94 0h82v82H94zM0 94h82v82H0zM94 94h82v82H94z"/>'
                    '</g>')
            word_y = 430
        elif stem == "GOOGLE":
            logo = ('<text x="600" y="350" text-anchor="middle" '
                    'font-family="Arial,sans-serif" font-size="210" font-weight="700" fill="#4285f4">G</text>')
            word_y = 500
        else:
            logo = (
                f'<circle cx="600" cy="270" r="140" fill="{accent}" opacity=".1"/>'
                f'<text x="600" y="326" text-anchor="middle" font-family="Arial,sans-serif" '
                f'font-size="150" font-weight="700" letter-spacing="-8" fill="{accent}">{initials}</text>'
            )
            word_y = 500
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="{label} article banner">
  <rect width="1200" height="630" fill="{background}"/>
  <circle cx="1060" cy="85" r="210" fill="{accent}" opacity=".045"/>
  <circle cx="100" cy="610" r="250" fill="{accent}" opacity=".04"/>
  {logo}
  <text x="600" y="{word_y}" text-anchor="middle" font-family="Arial,sans-serif" font-size="42" font-weight="700" letter-spacing="5" fill="{accent}">{label}</text>
  <path d="M530 548h140" stroke="{accent}" stroke-width="3" opacity=".35"/>
</svg>
'''


def import_articles(source: Path, destination: Path) -> int:
    files = sorted(source.glob("*.mkd"), key=lambda path: path.name.casefold())
    motherload = source / "#MOTHERLOAD.txt"
    if motherload.is_file():
        files.append(motherload)
    if not files:
        raise ValueError(f"No .mkd articles found in {source}")

    destination.mkdir(parents=True, exist_ok=True)
    for path in files:
        stem = path.stem
        target = destination / f"{stem}.txt"
        if path.suffix.lower() == ".mkd":
            shutil.copyfile(path, target)
        else:
            text = path.read_text(encoding="utf-8-sig")
            target.write_text(f"MOTHERLOAD\n\n{text}", encoding="utf-8")
        (destination / f"{stem}.svg").write_text(make_banner(stem), encoding="utf-8")
    return len(files)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--destination", type=Path, default=ROOT / "article")
    args = parser.parse_args()
    count = import_articles(args.source, args.destination)
    print(f"Imported {count} article(s) and generated matching SVG banners in {args.destination}")


if __name__ == "__main__":
    main()
