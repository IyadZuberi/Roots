"""Run the Axiometa CLI with AXIOMETA_KEY loaded from .env (never printed).

Usage:  .venv\\Scripts\\python scripts\\axi.py <axiometa args>   e.g.  provision | devices | board genesis-mini
"""
import runpy
import sys
from pathlib import Path

from dotenv import load_dotenv

import os

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
args = sys.argv[1:]
if not os.environ.get("AXIOMETA_KEY", "").startswith("axm_"):
    os.environ.pop("AXIOMETA_KEY", None)  # a non-headless value would override the saved login key
if args == ["login"]:  # fill the key so it is never typed or shown
    key = os.environ.get("AXIOMETA_KEY", "")
    if not key.startswith("axm_"):  # fall back to the setup text copied from Studio Headless
        import re
        setup = Path(__file__).resolve().parent.parent / "Guide" / "axiometa_setup.txt"
        m = re.search(r"axm_[A-Za-z0-9._-]+", setup.read_text(encoding="utf-8")) if setup.exists() else None
        key = m.group(0) if m else key
    args.append(key)
sys.argv = ["axiometa", *args]
runpy.run_module("axiometa_cli", run_name="__main__")
