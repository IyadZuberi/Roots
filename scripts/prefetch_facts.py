"""Pre-fetch one cited, positive 'the world in {year}' fact per year into static/facts.json.

Parallel Search finds sources; Mistral writes ONE sentence using only those excerpts and must pick its URL
from the returned results (validated here). Idempotent: years already in facts.json are skipped.
Usage: .venv\\Scripts\\python scripts\\prefetch_facts.py [first_year] [last_year]
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
OUT = ROOT / "static" / "facts.json"
EXCLUDE = "politics, elections, war, conflict, terrorism, disasters, accidents, crime, deaths, religion, royalty"


def search(y):
    r = requests.post("https://api.parallel.ai/v1/search",
                      headers={"x-api-key": os.environ["PARALLEL_API_KEY"]},
                      json={"objective": f"Positive, widely documented UK culture, music, sport, science or technology "
                                         f"events of the year {y} that older adults would remember. Avoid {EXCLUDE}.",
                            "search_queries": [f"{y} in British music", f"{y} UK culture sport events"],
                            "advanced_settings": {"max_results": 5}},
                      timeout=60)
    r.raise_for_status()
    return [{"title": x.get("title") or "", "url": x["url"], "text": " ".join(x.get("excerpts") or [])[:1500]}
            for x in r.json().get("results", []) if x.get("url", "").startswith("https://")]


def write_fact(y, results):
    src = "\n\n".join(f"[{i}] {x['title']} ({x['url']})\n{x['text']}" for i, x in enumerate(results))
    r = requests.post("https://api.mistral.ai/v1/chat/completions",
                      headers={"Authorization": "Bearer " + os.environ["MISTRAL_API_KEY"]},
                      json={"model": "mistral-small-latest", "temperature": 0.1,
                            "response_format": {"type": "json_object"},
                            "messages": [{"role": "system", "content":
                                          "Use ONLY the numbered sources. Return JSON {\"fact\": one sentence, max 25 "
                                          "words, plain English, a positive culture/music/sport/science/technology "
                                          f"event in {y}; \"source\": the number of the source that states it}}. "
                                          f"Never include {EXCLUDE}. If no source states such a fact, return "
                                          "{\"fact\": null}."},
                                         {"role": "user", "content": src}]},
                      timeout=60)
    r.raise_for_status()
    d = json.loads(r.json()["choices"][0]["message"]["content"])
    i = d.get("source")
    if not d.get("fact") or not isinstance(i, int) or not 0 <= i < len(results):
        return None
    return {"text": d["fact"].strip(), "source_title": results[i]["title"][:80], "url": results[i]["url"]}


def one(y):
    try:
        res = search(y)
        return y, (write_fact(y, res) if res else None)
    except Exception as e:
        print(y, "failed:", type(e).__name__, getattr(getattr(e, "response", None), "status_code", ""))
        return y, None


if __name__ == "__main__":
    a, b = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) == 3 else (1945, 2020)
    facts = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    todo = [y for y in range(a, b + 1) if str(y) not in facts]
    with ThreadPoolExecutor(2) as ex:  # Parallel allows a couple of concurrent requests
        for y, f in ex.map(one, todo):
            if f:
                facts[str(y)] = f
                print(y, "ok")
    OUT.write_text(json.dumps(dict(sorted(facts.items())), indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"{len(facts)} years cached in {OUT}")
