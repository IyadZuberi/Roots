"""Roots backend: one state machine fed by the dial (serial) and the keyboard (web), plus accounts, rooms,
a moderated community feed, and the story store.

Run:  .venv\\Scripts\\python -m uvicorn server.app:app --host 127.0.0.1 --port 8000
"""
import io
import json
import os
import secrets
import threading
import time
import wave
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastapi import Cookie, Depends, FastAPI, File, HTTPException, Response, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

from server import db, llm  # imported after load_dotenv so keys are in the environment

YMIN, YMAX, YDEFAULT = 1930, 2026, 1966
SR = 16000
MAX_TALK_S, MIN_TALK_S, IDLE_S = 60.0, 1.0, 120.0  # 60 s fits a full story (demo audio is 47 s)
BUSY = ("transcribing", "structuring")
STATIC = ROOT / "static"
AUDIO = STATIC / "audio"
UPLOADS = STATIC / "uploads"
DIST = ROOT / "web" / "dist"

FACTS = {}
if (STATIC / "facts.json").exists():
    FACTS = {int(k): v for k, v in json.loads((STATIC / "facts.json").read_text(encoding="utf-8")).items()}

# "Give me a prompt" options, rotated per year (fixed, warm, never trauma-first).
PROMPTS = ["A song you loved in {y}, and where you heard it",
           "A place from {y} you can still picture",
           "Someone who helped you in {y}, and how",
           "Something you learned in {y} that you'd pass on",
           "A small thing that made you happy in {y}"]

MENUS = {"choose": [("own", "My own story"), ("world", "The world in {y}")],
         "choose_own": [("prompt", "Give me a prompt"), ("free", "I'll tell my own")]}

lock = threading.RLock()
S = {"state": "idle", "year": YDEFAULT, "persona": "Guest", "device_online": False, "mic_ok": False,
     "error": "", "last_story_id": 0, "listen_started": 0.0, "last_input": time.time(),
     "mode": "own", "sub": "prompt", "prompt": "", "device_room": "demo"}
frames = []  # audio chunks while listening; memory only, never written to disk


def options():
    st = S["state"]
    if st not in MENUS:
        return []
    cur = S["mode"] if st == "choose" else S["sub"]
    return [{"key": k, "label": lab.format(y=S["year"]), "on": k == cur} for k, lab in MENUS[st]]


def current_prompt():
    y = S["year"]
    if S["mode"] == "world":
        return f"What do you remember of the world in {y}?"
    if S["sub"] == "prompt":
        return PROMPTS[y % len(PROMPTS)].format(y=y)
    return f"Tell us your own {y}, in your own words."


# ---------------------------------------------------------------- device link
class Device:
    def __init__(self):
        self.ser = None
        self.last_hb = 0.0
        self.wlock = threading.Lock()

    def send(self, obj):
        if "scr" in obj:
            obj["scr"] = obj["scr"].encode("ascii", "ignore").decode()[:120]
        # Compact JSON (no spaces): the firmware matches "scr":" and "led":1 exactly.
        line = (json.dumps(obj, separators=(",", ":")) + "\n").encode("ascii", "ignore")
        with self.wlock:
            if self.ser:
                try:
                    self.ser.write(line)
                except Exception:
                    pass

    def run(self):
        import serial
        port = os.getenv("ROOTS_COM", "")
        while True:
            try:
                s = serial.Serial()
                s.port, s.baudrate, s.timeout = port, 115200, 1
                s.dtr = False  # don't toggle DTR/RTS on open: that resets the ESP32-S3
                s.rts = False
                s.open()
                self.ser = s
                self.last_hb, hb_seen = time.time(), False
                refresh_screen()
                while True:
                    raw = self.ser.readline()
                    if raw:
                        try:
                            ev = json.loads(raw.decode("ascii", "ignore").strip())
                            if isinstance(ev, dict):
                                self.last_hb, hb_seen = time.time(), True
                                if ev.get("ev") != "hb":
                                    handle(ev)
                        except ValueError:
                            pass  # boot noise / malformed line
                    with lock:
                        S["device_online"] = hb_seen and time.time() - self.last_hb < 3
            except Exception:
                with lock:
                    S["device_online"] = False
                with self.wlock:
                    try:
                        self.ser and self.ser.close()
                    except Exception:
                        pass
                    self.ser = None
                time.sleep(2)


dev = Device()
HINT = "Click: select  Hold: back"


def refresh_screen():
    st, y = S["state"], S["year"]
    if st in MENUS:
        rows = "|".join(("> " if o["on"] else "  ") + o["label"] for o in options())
        text = f"{y}|{rows}|{HINT}"
    else:
        text = {"idle": "ROOTS|Turn the dial to begin|Every year has a story",
                "year_selected": f"{y}|Click to choose this year|Hold: back",
                "fact": f"{y}|{current_prompt()}|Light button: talk",
                "listening": f"{y}|Recording...|Light button: stop",
                "transcribing": f"{y}|Writing it down...",
                "structuring": f"{y}|Growing a leaf...",
                "leaf": f"{y}|A new leaf grew!|Turn for another year"}.get(st, f"{y}")
    dev.send({"scr": text})
    dev.send({"led": 1 if st == "listening" else 0})


# ---------------------------------------------------------------- audio
def play(name):
    p = AUDIO / f"{name}.wav"
    if not p.exists():
        return
    try:
        import numpy as np
        import sounddevice as sd
        with wave.open(str(p)) as w:
            data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
            if w.getnchannels() > 1:
                data = data.reshape(-1, w.getnchannels())
            sd.play(data, w.getframerate(), device=int(os.getenv("AUDIO_OUT", "3")))
    except Exception as e:
        print("play failed:", name, type(e).__name__)


def start_mic():
    try:
        import sounddevice as sd

        def cb(indata, _n, _t, _status):
            if S["state"] == "listening":
                frames.append(bytes(indata))

        stream = sd.RawInputStream(samplerate=SR, channels=1, dtype="int16", blocksize=1600,
                                   device=int(os.getenv("AUDIO_IN", "1")), callback=cb)
        stream.start()
        S["mic_ok"] = True
        return stream
    except Exception as e:
        print("mic failed:", e)
        S["error"] = "Microphone not available"
        return None


def to_wav(pcm):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm)
    return buf.getvalue()


# ---------------------------------------------------------------- state machine
def set_state(st, **kw):
    S["state"] = st
    S.update(kw)
    refresh_screen()


def handle(ev):
    """Single entry point for dial and keyboard events."""
    kind = ev.get("ev")
    with lock:
        S["last_input"] = time.time()
        st = S["state"]
        if st in BUSY:
            return
        if kind == "long":  # hold the dial: back to the Roots home screen (drops a recording)
            frames.clear()
            set_state("idle", error="")
            return
        if kind == "turn":
            d = 1 if int(ev.get("d", 1)) > 0 else -1
            if st == "listening":
                return
            if st == "choose":
                S["mode"] = "world" if S["mode"] == "own" else "own"
                return refresh_screen()
            if st == "choose_own":
                S["sub"] = "free" if S["sub"] == "prompt" else "prompt"
                return refresh_screen()
            S["year"] = max(YMIN, min(YMAX, S["year"] + d))
            set_state("year_selected", error="")
        elif kind == "press":
            if st in ("idle", "leaf"):
                set_state("year_selected")
            elif st == "year_selected":
                set_state("choose")
            elif st == "choose":
                if S["mode"] == "own":
                    set_state("choose_own")
                else:
                    enter_fact()
            elif st == "choose_own":
                enter_fact()
            # fact / listening: the knob click does nothing. Only the light button records,
            # so an extra or bouncy click can never start (or cut off) a recording.
        elif kind == "talk":  # light button: each press toggles recording
            if st == "listening":
                stop_listening()
            elif ev.get("on") and st in ("fact", "choose", "choose_own", "year_selected"):
                if st != "fact":
                    S["prompt"] = current_prompt()
                start_listening()


def enter_fact():
    S["prompt"] = current_prompt()
    set_state("fact")
    play(f"fact_{S['year']}" if S["mode"] == "world" and S["year"] in FACTS else "chime")


def start_listening():
    frames.clear()
    set_state("listening", listen_started=time.time(), error="")
    dev.send({"tone": "tick"})


def stop_listening():
    pcm = b"".join(frames)
    frames.clear()
    if len(pcm) / (SR * 2) < MIN_TALK_S:
        dev.send({"tone": "err"})
        set_state("fact", error="Press the light button, talk for a few seconds, then press it again")
        return
    set_state("transcribing")
    play("filler")
    threading.Thread(target=work, args=(to_wav(pcm), S["year"], S["persona"], S["mode"], S["prompt"],
                                        S["device_room"]), daemon=True).start()


def work(wav_bytes, year, persona, mode, prompt, room):
    text = llm.stt(wav_bytes)
    if not text:
        with lock:
            dev.send({"tone": "err"})
            set_state("fact", error="Didn't catch that. Press the light button and try again.")
        return
    with lock:
        set_state("structuring")
    s = llm.structure(year, persona, text)
    s["kind"] = "world" if mode == "world" else "personal"  # the teller chose it on the dial
    sid = db.add(room, persona, year, s, text, prompt)
    save_voice(sid, wav_bytes)
    with lock:
        S["last_story_id"] = sid
        set_state("leaf")
        dev.send({"scr": f"{year}|{s['title']}|{s['lesson']}"})
        dev.send({"tone": "chime"})
    play("chime")


# The teller's own voice: kept privately for VOICE_DAYS, or for good if the family ticks "Keep my voice".
VOICE_DIR = ROOT / "data" / "voice"  # never publicly mounted; served only by /voice, which checks access
VOICE_DAYS = 7


def save_voice(sid, wav_bytes):
    try:
        VOICE_DIR.mkdir(parents=True, exist_ok=True)
        (VOICE_DIR / f"{sid}.wav").write_bytes(wav_bytes)
        db.update(sid, audio_url=f"/api/stories/{sid}/voice")
    except OSError as e:
        print("voice not saved:", type(e).__name__)


def voice_expired(path, s):
    return not s["keep_audio"] and path.stat().st_mtime < time.time() - VOICE_DAYS * 86400


def purge_voices_hourly():
    while True:
        try:
            purge_voices()
        except Exception as e:  # never let a bad file stop retention
            print("voice purge failed:", type(e).__name__)
        time.sleep(3600)


def purge_voices():
    """Delete recordings older than VOICE_DAYS unless the family chose to keep them."""
    if not VOICE_DIR.exists():
        return
    for f in VOICE_DIR.glob("*.wav"):
        sid = int(f.stem) if f.stem.isdigit() else None
        s = db.get(sid) if sid else None
        if s is None or voice_expired(f, s):
            f.unlink(missing_ok=True)
            if s:
                db.update(sid, audio_url=None)


def ticker():
    while True:
        time.sleep(0.2)
        with lock:
            now = time.time()
            if S["state"] == "listening" and now - S["listen_started"] >= MAX_TALK_S:
                stop_listening()
            elif S["state"] not in BUSY + ("listening", "idle") and now - S["last_input"] > IDLE_S:
                set_state("idle")


# ---------------------------------------------------------------- web API
app = FastAPI(title="Roots")


@app.on_event("startup")
def startup():
    db.init()
    UPLOADS.mkdir(parents=True, exist_ok=True)
    with lock:
        S["last_story_id"] = max([s["id"] for s in db.in_room(S["device_room"], 0)] or [0])
    app.state.mic = start_mic()
    if os.getenv("ROOTS_COM"):
        threading.Thread(target=dev.run, daemon=True).start()
    threading.Thread(target=ticker, daemon=True).start()
    threading.Thread(target=purge_voices_hourly, daemon=True).start()  # 7-day retention, checked hourly


@app.middleware("http")
async def no_cache(request, call_next):
    resp = await call_next(request)
    if request.url.path.startswith("/api/") or request.url.path in ("/", "/index.html"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


def me(roots_session: str | None = Cookie(default=None)):
    u = db.user_by_token(roots_session)
    if not u:
        raise HTTPException(401, "Please log in")
    return u


def maybe_me(roots_session: str | None = Cookie(default=None)):
    return db.user_by_token(roots_session)


class Creds(BaseModel):
    name: str
    password: str
    room_name: str = ""


def _set_cookie(resp: Response, uid):
    tok = db.new_session(uid)
    resp.set_cookie("roots_session", tok, httponly=True, samesite="lax", max_age=30 * 86400)
    return db.user_by_token(tok)


@app.post("/api/auth/register")
def register(c: Creds, resp: Response):
    name, room = c.name.strip()[:40], (c.room_name.strip() or f"{c.name.strip()}'s family")[:60]
    if len(name) < 2 or len(c.password) < 6:
        raise HTTPException(422, "Name needs 2+ characters and password 6+")
    uid = db.register(name, c.password, room)
    if not uid:
        raise HTTPException(409, "That name is taken")
    return _set_cookie(resp, uid)


@app.post("/api/auth/login")
def login(c: Creds, resp: Response):
    uid = db.login(c.name.strip(), c.password)
    if not uid:
        raise HTTPException(401, "Wrong name or password")
    return _set_cookie(resp, uid)


@app.post("/api/auth/logout", status_code=204)
def logout(resp: Response, roots_session: str | None = Cookie(default=None)):
    if roots_session:
        db.end_session(roots_session)
    resp.delete_cookie("roots_session")
    return Response(status_code=204)


@app.get("/api/me")
def get_me(u=Depends(me)):
    return u


@app.get("/api/state")
def get_state():
    with lock:
        y = S["year"]
        fact = FACTS.get(y) if S["mode"] == "world" and S["state"] in ("fact", "listening", "transcribing",
                                                                        "structuring") else None
        return {"state": S["state"], "year": y, "mode": S["mode"], "sub": S["sub"], "options": options(),
                "fact": fact, "prompt": S["prompt"] if S["state"] != "idle" else "",
                "device_online": S["device_online"], "mic_ok": S["mic_ok"], "error": S["error"],
                "listening_s": round(time.time() - S["listen_started"], 1) if S["state"] == "listening" else 0,
                "max_talk_s": MAX_TALK_S, "last_story_id": S["last_story_id"],
                "device_room": S["device_room"], "device_room_name": db.room_name(S["device_room"])}


@app.post("/api/device/claim")
def claim(u=Depends(me)):
    # A device can be claimed when it is free (still on the demo room), by its current room, or by a moderator.
    with lock:  # check and set under one lock, so two rooms cannot both claim a free dial
        if S["device_room"] not in ("demo", u["room"]["id"]) and not u["user"]["is_mod"]:
            raise HTTPException(403, "This dial belongs to another room")
        S["device_room"] = u["room"]["id"]
        S["last_story_id"] = max([s["id"] for s in db.in_room(S["device_room"], 0)] or [0])
    return {"device_room": S["device_room"]}


class Sim(BaseModel):
    ev: str
    d: int = 0
    on: int = 0


@app.post("/api/sim")
def sim(body: Sim, u=Depends(maybe_me)):
    # Keyboard control: open only while the dial is on the shared demo room; otherwise only its owner room.
    if S["device_room"] != "demo" and (not u or u["room"]["id"] != S["device_room"]):
        raise HTTPException(403, "Only this dial's room can control it")
    if body.ev in ("turn", "press", "long", "talk"):
        handle({"ev": body.ev, "d": body.d, "on": body.on})
    return get_state()


@app.get("/api/stories")
def stories(scope: str = "room", since: int = 0, u=Depends(maybe_me)):
    if scope == "global":
        return db.approved(max(0, since))
    if not u:
        raise HTTPException(401, "Please log in")
    return db.in_room(u["room"]["id"], max(0, since))


TTS_DIR = ROOT / "data" / "tts"  # NOT under /static: only /listen (which checks access) serves these


@app.get("/api/stories/{sid}/listen")
def listen(sid: int, u=Depends(maybe_me)):
    """ElevenLabs reads the story aloud. Approved stories are public; others only for their own room.
    Generated once, cached in data/tts/<id>.mp3 (never publicly mounted)."""
    s = db.get(sid)
    if not s or (s["status"] != "approved" and not (u and s["room_id"] == u["room"]["id"])):
        raise HTTPException(404)
    path = TTS_DIR / f"{sid}.mp3"
    if not path.exists():
        text = f"{s['title']}. {s['year']}. {s['transcript']}" + (f" The lesson: {s['lesson']}." if s.get("lesson") else "")
        audio = llm.tts(text)
        if not audio:
            raise HTTPException(503, "Reading aloud is unavailable right now")
        TTS_DIR.mkdir(parents=True, exist_ok=True)
        path.write_bytes(audio)
    return FileResponse(path, media_type="audio/mpeg")


@app.get("/api/stories/{sid}/voice")
def voice(sid: int, u=Depends(maybe_me)):
    """The teller's real recording. Own room always; the public only if shared, approved and kept."""
    s = db.get(sid)
    path = VOICE_DIR / f"{sid}.wav"
    own = u and s and s["room_id"] == u["room"]["id"]
    public = s and s["status"] == "approved" and s["keep_audio"]
    if not s or not path.exists() or not (own or public) or voice_expired(path, s):
        raise HTTPException(404)
    return FileResponse(path, media_type="audio/wav")


class KeepVoice(BaseModel):
    keep: bool


@app.post("/api/stories/{sid}/voice")
def keep_voice(sid: int, body: KeepVoice, u=Depends(me)):
    _own(sid, u)
    return db.update(sid, keep_audio=int(body.keep))


def _own(sid, u):
    s = db.get(sid)
    if not s or s["room_id"] != u["room"]["id"]:
        raise HTTPException(404)
    return s


class Share(BaseModel):
    funding_url: str | None = None
    keep_audio: bool = False


@app.post("/api/stories/{sid}/share")
def share(sid: int, body: Share, u=Depends(me)):
    s = _own(sid, u)
    if not s["safe"]:
        raise HTTPException(422, "This story is held for review and can't be shared yet")
    url = (body.funding_url or "").strip() or None
    if url and (urlparse(url).scheme != "https" or not urlparse(url).netloc):
        raise HTTPException(422, "Funding link must be an https:// address")
    return db.update(sid, status="pending", funding_url=url, keep_audio=int(body.keep_audio))


@app.post("/api/stories/{sid}/photo")
async def photo(sid: int, file: UploadFile = File(...), u=Depends(me)):
    _own(sid, u)
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}.get(file.content_type or "")
    if not ext:
        raise HTTPException(422, "Use a JPG, PNG or WebP photo")
    data = await file.read(5 * 1024 * 1024 + 1)
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "Photo must be under 5 MB")
    name = f"{sid}_{secrets.token_hex(6)}{ext}"  # server-chosen name: no path tricks
    (UPLOADS / name).write_bytes(data)
    return db.update(sid, photo_url=f"/static/uploads/{name}")


@app.delete("/api/stories/{sid}", status_code=204)
def delete(sid: int, u=Depends(me)):
    if not db.delete(u["room"]["id"], sid):
        raise HTTPException(404)
    (TTS_DIR / f"{sid}.mp3").unlink(missing_ok=True)  # drop the read-aloud cache with the story
    (VOICE_DIR / f"{sid}.wav").unlink(missing_ok=True)  # and the teller's recording
    return Response(status_code=204)


def mod(u=Depends(me)):
    if not u["user"]["is_mod"]:
        raise HTTPException(403, "Moderators only")
    return u


@app.get("/api/mod/queue")
def mod_queue(_u=Depends(mod)):
    return db.queue()


class Decision(BaseModel):
    approve: bool


@app.post("/api/mod/{sid}")
def mod_decide(sid: int, body: Decision, _u=Depends(mod)):
    s = db.get(sid)
    if not s or s["status"] != "pending":
        raise HTTPException(404)
    return db.update(sid, status="approved" if body.approve else "rejected")


@app.get("/api/growth")
def growth(scope: str = "room", u=Depends(maybe_me)):
    if scope == "global":
        return db.growth()
    # Signed out: only the public demo room, never whichever private room holds the dial.
    return db.growth(u["room"]["id"] if u else "demo")


app.mount("/static", StaticFiles(directory=STATIC), name="static")
(DIST / "assets").mkdir(parents=True, exist_ok=True)  # built by `npm run build` in site/
app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/")
def index():
    page = DIST / "index.html"
    if not page.exists():
        raise HTTPException(503, "Site not built yet: run `npm run build` in site/")
    return FileResponse(page)
