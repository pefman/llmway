#!/usr/bin/env python3
"""Rebuild site/runs.js from every folder in runs/."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNS_DIR = ROOT / "runs"
OUT = ROOT / "site" / "runs.js"


def load_run(folder: Path) -> dict | None:
    meta_path = folder / "meta.json"
    if not meta_path.is_file():
        return None
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    results = []
    for path in sorted(folder.glob("*.json")):
        if path.name == "meta.json":
            continue
        result = json.loads(path.read_text(encoding="utf-8"))
        artifact = result.get("artifact")
        if artifact:
            artifact_path = folder / artifact
            if artifact_path.is_file():
                result["artifact_bytes"] = artifact_path.stat().st_size
        results.append(result)
    return {"meta": meta, "results": results}


def sort_key(run: dict) -> str:
    meta = run.get("meta") or {}
    return str(meta.get("started_at") or meta.get("id") or "")


def collect_runs() -> list[dict]:
    runs: list[dict] = []
    if RUNS_DIR.is_dir():
        for folder in RUNS_DIR.iterdir():
            if folder.is_dir() and not folder.name.startswith("."):
                run = load_run(folder)
                if run:
                    runs.append(run)
    runs.sort(key=sort_key, reverse=True)
    return runs


def main() -> None:
    runs = collect_runs()
    payload = json.dumps(runs, indent=2, ensure_ascii=False)
    OUT.write_text("window.RUNS = " + payload + ";\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} with {len(runs)} run(s)")


if __name__ == "__main__":
    main()
