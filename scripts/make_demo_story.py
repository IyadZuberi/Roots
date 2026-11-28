r"""Demo story: "How I met your grandmother" (1971, a cafe). Original text written for the Roots demo.

1. ElevenLabs text-to-speech reads it in an older voice -> static/demo/cafe-1971.mp3
2. The same audio goes through the real pipeline (ElevenLabs STT -> Mistral structure) to prove it
   becomes a titled, safety-checked story. Nothing is written to the database: in the live demo the
   audio is played aloud into the mic while the dial records, so the leaf grows for real.
Run: .venv\Scripts\python scripts\make_demo_story.py
"""
import os
import pathlib
import sys

import requests
from dotenv import load_dotenv

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
load_dotenv(ROOT / ".env")
from server import llm  # noqa: E402

YEAR = 1971
STORY = (
    "It was the spring of 1971. I had just started at the mill, and every Saturday I went to the little cafe "
    "on Station Road for a cup of tea I could barely afford. One morning it was packed, and the only empty seat "
    "was opposite a young woman reading a library book. I asked if I could sit down. She said, only if you don't "
    "talk while I'm reading. So I didn't. For forty minutes I didn't say a single word. When she finally closed "
    "the book, she laughed and said, you actually listened. That was your grandmother. We went back to that cafe "
    "every Saturday for fifty years. So my advice? Sometimes the best thing you can do is be quiet, and wait."
)
# ElevenLabs premade voice "Bill" (older, warm male). Override with DEMO_VOICE_ID in .env.
VOICE = os.getenv("DEMO_VOICE_ID") or "pqHfZKP75CvOlQylNhV4"
OUT = ROOT / "static" / "demo" / "cafe-1971.mp3"


def main():
    key = os.environ["ELEVENLABS_API_KEY"]
    r = requests.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128",
        headers={"xi-api-key": key},
        json={"text": STORY, "model_id": "eleven_multilingual_v2",
              "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.25}},
        timeout=60,
    )
    print("TTS", r.status_code)
    r.raise_for_status()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(r.content)
    print("saved", OUT.relative_to(ROOT), len(r.content) // 1024, "KB")

    transcript = llm.stt(r.content, timeout=60)
    print("STT words:", len(transcript.split()), "|", transcript[:90], "...")
    s = llm.structure(YEAR, "Grandad", transcript, timeout=30)
    print("Mistral:", {k: s.get(k) for k in ("title", "theme", "lesson", "kind", "safe")})


if __name__ == "__main__":
    main()
