#!/usr/bin/env python3
"""Assemble a static GitHub Pages tree from the results page and runs/."""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
RUNS = ROOT / "runs"
OUT = ROOT / "_site"


def main() -> None:
    subprocess.check_call([sys.executable, str(ROOT / "scripts" / "build-runs.py")])
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    shutil.copytree(SITE, OUT / "site")
    if RUNS.is_dir():
        shutil.copytree(RUNS, OUT / "runs")
    else:
        (OUT / "runs").mkdir()
    shutil.copy2(ROOT / "index.html", OUT / "index.html")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    print(f"assembled {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
