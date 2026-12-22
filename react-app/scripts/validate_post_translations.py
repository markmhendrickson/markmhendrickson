#!/usr/bin/env python3
"""Fail deploy if published posts lack a translation in a language the site is built in."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CACHE_POSTS = ROOT / "cache" / "posts.json"
EN_CACHE_POSTS = ROOT / "cache" / "posts.en.json"
PRODUCTION_SETTINGS = ROOT / ".env.production"


def build_locales() -> tuple[str, ...]:
    """Languages the production site is built in, from the setting Vite reads.

    Vite accepts several spellings of a setting, lets a later line win, and lets a quoted value swallow the
    lines after it. Rather than copy that parser, require the whole file to be one plain line, so this check
    and the build cannot disagree about which languages ship. If the file ever needs a second setting, have
    this check ask Vite for the resolved list instead of loosening the pattern.
    """
    text = PRODUCTION_SETTINGS.read_text(encoding="utf-8")
    match = re.fullmatch(r"VITE_WEBSITE_LOCALES=([a-z]{2}(?:,[a-z]{2})+)\n?", text)
    locales = tuple(match.group(1).split(",")) if match else ()
    if "en" not in locales or len(set(locales)) != len(locales):
        raise RuntimeError(
            f"{PRODUCTION_SETTINGS} must contain only VITE_WEBSITE_LOCALES, as one plain comma-separated "
            "list of en and at least one other language, each listed once"
        )
    return locales


LOCALE_CACHES = {
    locale: ROOT / "cache" / f"posts.{locale}.json"
    for locale in build_locales()
    if locale != "en"
}
# Require full-body localization so non-English locales never fall back to English post content.
REQUIRED_FIELDS = ("title", "excerpt", "summary", "body")


def _read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise RuntimeError(f"Failed to parse JSON at {path}: {exc}") from exc


def _norm_text(value: str) -> str:
    return " ".join(str(value or "").split()).strip().lower()


def _looks_english(value: str) -> bool:
    tokens = set(_norm_text(value).split())
    if not tokens:
        return False
    english_markers = {"the", "and", "is", "to", "of", "in", "that", "with"}
    return bool(tokens.intersection(english_markers))


def main() -> int:
    posts = _read_json(CACHE_POSTS)
    if not isinstance(posts, list):
        raise RuntimeError(f"Expected list in {CACHE_POSTS}")
    en_posts = _read_json(EN_CACHE_POSTS)
    if not isinstance(en_posts, list):
        raise RuntimeError(f"Expected list in {EN_CACHE_POSTS}")
    en_by_slug = {
        p.get("slug"): p for p in en_posts if isinstance(p, dict) and p.get("slug")
    }

    published_slugs = sorted(
        {
            p.get("slug")
            for p in posts
            if isinstance(p, dict) and p.get("published") and p.get("slug")
        }
    )

    failures: list[str] = []
    for locale, path in LOCALE_CACHES.items():
        if not path.exists():
            failures.append(f"{locale}: locale cache missing at {path}")
            continue
        data = _read_json(path)
        if not isinstance(data, list):
            failures.append(f"{locale}: expected list in {path}")
            continue

        missing_entries: list[str] = []
        missing_fields: list[str] = []
        untranslated_fields: list[str] = []
        for slug in published_slugs:
            entry = next(
                (p for p in data if isinstance(p, dict) and p.get("canonicalSlug") == slug),
                None,
            )
            if not isinstance(entry, dict):
                missing_entries.append(slug)
                continue
            missing = [f for f in REQUIRED_FIELDS if not str(entry.get(f, "")).strip()]
            if missing:
                missing_fields.append(f"{slug} (missing: {', '.join(missing)})")
                continue

            # Guard against stale fallback where locale cache silently retains English source.
            source = en_by_slug.get(slug)
            if isinstance(source, dict):
                unchanged = [
                    f
                    for f in REQUIRED_FIELDS
                    if _norm_text(entry.get(f, "")) == _norm_text(source.get(f, ""))
                ]
                # Flag stale English fallback only when the full article body remains unchanged.
                # Titles may intentionally stay identical for names/terms (e.g., "Kanban").
                if "body" in unchanged and _looks_english(source.get("body", "")):
                    untranslated_fields.append(
                        f"{slug} (unchanged from en: {', '.join(unchanged)})"
                    )

        if missing_entries:
            failures.append(
                f"{locale}: missing entries for {len(missing_entries)} published post(s): "
                + ", ".join(missing_entries[:20])
                + (" ..." if len(missing_entries) > 20 else "")
            )
        if missing_fields:
            failures.append(
                f"{locale}: missing required fields on {len(missing_fields)} post(s): "
                + ", ".join(missing_fields[:20])
                + (" ..." if len(missing_fields) > 20 else "")
            )
        if untranslated_fields:
            failures.append(
                f"{locale}: untranslated fallback content on {len(untranslated_fields)} post(s): "
                + ", ".join(untranslated_fields[:20])
                + (" ..." if len(untranslated_fields) > 20 else "")
            )

    if failures:
        print("Translation validation failed:")
        for line in failures:
            print(f"- {line}")
        return 1

    print(
        "Translation validation passed for published posts "
        f"({len(published_slugs)} slugs, locales: {', '.join(LOCALE_CACHES.keys())})."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
