"""SQLite storage: users, sessions, rooms, stories. Every story query is scoped by room or by approved status."""
import hashlib
import hmac
import secrets
import sqlite3
from pathlib import Path

DB = Path(__file__).resolve().parent.parent / "data" / "roots.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS rooms (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pw_hash TEXT NOT NULL,
  salt    TEXT NOT NULL,
  room_id TEXT NOT NULL REFERENCES rooms(id),
  is_mod  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token   TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS stories (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id         TEXT    NOT NULL REFERENCES rooms(id),
  persona         TEXT    NOT NULL DEFAULT 'Guest',
  year            INTEGER NOT NULL CHECK (year BETWEEN 1930 AND 2025),
  title           TEXT    NOT NULL,
  theme           TEXT    NOT NULL,
  lesson          TEXT    NOT NULL DEFAULT '',
  kind            TEXT    NOT NULL CHECK (kind IN ('world','personal')),
  transcript      TEXT    NOT NULL,
  prompt          TEXT    NOT NULL DEFAULT '',
  safe            INTEGER NOT NULL CHECK (safe IN (0,1)),
  moderation_note TEXT    NOT NULL DEFAULT '',
  status          TEXT    NOT NULL DEFAULT 'private' CHECK (status IN ('private','pending','approved','rejected')),
  photo_url       TEXT,
  funding_url     TEXT,
  keep_audio      INTEGER NOT NULL DEFAULT 0,
  audio_url       TEXT,
  source          TEXT    NOT NULL DEFAULT 'live',
  created         TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_stories_room ON stories(room_id, id);
CREATE INDEX IF NOT EXISTS ix_stories_status ON stories(status, id);
"""

COLS = ("id", "room_id", "persona", "year", "title", "theme", "lesson", "kind", "transcript", "prompt", "safe",
        "moderation_note", "status", "photo_url", "funding_url", "keep_audio", "audio_url", "source", "created")
SEL = ",".join(COLS)
GENERAL_NOTE = "Held for review under our community guidelines"

# Seed text written for the demo; not real people's data. (persona, year, title, theme, lesson, kind, transcript, safe, status)
SEED = [
    ("Nan", 1948, "Ration books and sugar mice", "food", "Make the little things feel special", "personal",
     "We had ration books, so a sugar mouse at Christmas felt like treasure. My mum saved for weeks.", 1, "approved"),
    ("Grandad", 1957, "First day at the mill", "work", "Turn up early and learn names", "personal",
     "I started at the mill at fifteen. The foreman said learn everyone's name by Friday, and I did.", 1, "private"),
    ("Aunt", 1966, "Dancing in the street", "celebration", "Joy is better when it is shared", "world",
     "The whole street came out that summer. Someone dragged a radio onto the wall and we danced till dark.", 1, "approved"),
    ("Guest", 1973, "Arriving on a cold morning", "travel", "Kindness from strangers is never forgotten", "personal",
     "We landed in winter with one suitcase. A neighbour we had never met brought soup the first night.", 1, "approved"),
    ("Grandad", 1981, "The corner shop radio", "music", "Music makes a place feel like home", "personal",
     "Our shop always had the radio on. Customers stayed to hear the end of a song before paying.", 1, "private"),
    ("Nan", 1990, "Learning to drive at forty", "family", "It is never too late to start", "personal",
     "Everyone laughed when I booked lessons at forty. I passed first time and drove us all to the sea.", 1, "private"),
    ("Guest", 2004, "The community allotment", "community", "Grow things together and share the harvest", "personal",
     "We turned a rubbish patch into an allotment. By August there were tomatoes for half the street.", 1, "approved"),
    ("Aunt", 2012, "A hard year, and who helped", "hardship", "", "personal",
     "That year was difficult and I would rather a person read this one before it is shared.", 0, "private"),
]


def conn():
    DB.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DB, check_same_thread=False, timeout=5)
    c.execute("PRAGMA journal_mode=WAL")
    c.execute("PRAGMA foreign_keys=ON")
    return c


# Demo accounts are OFF unless ENABLE_DEMO_ACCOUNTS=1 is set in .env. Passwords come from .env, never from code.
# The server binds to 127.0.0.1 only, so these are reachable from this laptop alone.
DEMO_ACCOUNTS = [
    ("demo_mod", "DEMO_MOD_PASSWORD", "Moderator room", 1),
    ("demo_guest", "DEMO_GUEST_PASSWORD", "Guest room", 0),
    ("demo_family", "DEMO_FAMILY_PASSWORD", "Khan family", 0),
]


def _seed_demo_users(c):
    import os
    if os.environ.get("ENABLE_DEMO_ACCOUNTS") != "1":
        return
    for name, pw_var, room_name, is_mod in DEMO_ACCOUNTS:
        pw = os.environ.get(pw_var, "")
        if len(pw) < 8 or c.execute("SELECT 1 FROM users WHERE name=?", (name,)).fetchone():
            continue
        salt = secrets.token_hex(16)
        room_id = name  # demo_mod / demo_guest / demo_family: same ids the demo stories use
        c.execute("INSERT OR IGNORE INTO rooms (id,name) VALUES (?,?)", (room_id, room_name))
        c.execute("INSERT INTO users (name,pw_hash,salt,room_id,is_mod) VALUES (?,?,?,?,?)",
                  (name, _hash(pw, salt), salt, room_id, is_mod))
        print(f"demo account ready: {name} (password from {pw_var})")


# Scripted example stories for the demo. Fictional families, labelled as examples in the UI.
# (room, persona, year, title, theme, lesson, kind, transcript)
DEMO_STORIES = [
    ("demo_family", "Grandma", 1958, "How we met at the Saturday dance", "love", "Be brave enough to ask", "personal",
     "He asked me to dance three times before I said yes. My mother said he looked too serious. He was just shy."),
    ("demo_family", "Grandad", 1964, "The old transistor radio", "music", "Share the music you love", "personal",
     "We listened to the top forty on a radio we shared with the whole street. Every Friday someone brought a record."),
    ("demo_family", "Uncle", 1979, "Street games after school", "community", "Play outside together", "personal",
     "We played kick the tin and marbles until the streetlights came on. Nobody had much, but everybody played."),
    ("demo_family", "Grandad", 1972, "A hard winter at the mill", "hardship", "Keep going and ask for help", "personal",
     "The mill closed for three months. We got by with the allotment and neighbours sharing what they had."),
    ("demo_guest", "Student", 2014, "First year at college", "school", "Find your people early", "personal",
     "I did not know anyone on my first day. A flatmate asked me to help with a project and we are still friends."),
    ("demo_guest", "Student", 2019, "Volunteering on the Saturday shift", "community", "Give time, get more back", "personal",
     "Every Saturday we cooked for the food bank. I learned more about my city in that kitchen than in any lecture."),
    ("demo_mod", "Aunt", 1991, "My first job and first pay", "work", "Save a little from every pay", "personal",
     "I worked the till at the corner shop. Mum taught me to put a little aside every week, even when it felt small."),
]


def _seed_demo_stories(c):
    for room_id, room_name in [("demo_family", "Khan family"), ("demo_guest", "Guest room"),
                               ("demo_mod", "Moderator room")]:
        c.execute("INSERT OR IGNORE INTO rooms (id,name) VALUES (?,?)", (room_id, room_name))
    for room, persona, year, title, theme, lesson, kind, transcript in DEMO_STORIES:
        if c.execute("SELECT 1 FROM stories WHERE room_id=? AND title=?", (room, title)).fetchone():
            continue
        c.execute("INSERT INTO stories (room_id,persona,year,title,theme,lesson,kind,transcript,safe,"
                  "moderation_note,status,source) VALUES (?,?,?,?,?,?,?,?,1,'',?,'seed')",
                  (room, persona, year, title, theme, lesson, kind, transcript,
                   "approved" if room == "demo_family" else "private"))


def init():
    with conn() as c:
        c.executescript(SCHEMA)
        c.execute("INSERT OR IGNORE INTO rooms (id,name) VALUES ('demo','Demo family')")
        _seed_demo_users(c)
        _seed_demo_stories(c)
        if c.execute("SELECT COUNT(*) FROM stories").fetchone()[0] == 0:
            for p, y, t, th, l, k, tr, safe, st in SEED:
                c.execute("INSERT INTO stories (room_id,persona,year,title,theme,lesson,kind,transcript,safe,"
                          "moderation_note,status,source) VALUES ('demo',?,?,?,?,?,?,?,?,?,?,'seed')",
                          (p, y, t, th, l, k, tr, safe, "" if safe else GENERAL_NOTE, st))


def _row(r):
    d: dict = dict(zip(COLS, r))
    d["safe"], d["keep_audio"] = bool(d["safe"]), bool(d["keep_audio"])
    d["shared"] = d["status"] in ("pending", "approved")
    return d


# ---------------------------------------------------------------- auth
def _hash(pw, salt):
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex()


def register(name, pw, room_name):
    salt = secrets.token_hex(16)
    room_id = "r_" + secrets.token_hex(6)
    with conn() as c:
        first = c.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0
        try:
            c.execute("INSERT INTO rooms (id,name) VALUES (?,?)", (room_id, room_name))
            uid = c.execute("INSERT INTO users (name,pw_hash,salt,room_id,is_mod) VALUES (?,?,?,?,?)",
                            (name, _hash(pw, salt), salt, room_id, int(first))).lastrowid
        except sqlite3.IntegrityError:
            return None
    return uid


def login(name, pw):
    with conn() as c:
        r = c.execute("SELECT id,pw_hash,salt FROM users WHERE name=?", (name,)).fetchone()
    if not r or not hmac.compare_digest(r[1], _hash(pw, r[2])):
        return None
    return r[0]


def new_session(uid):
    tok = secrets.token_urlsafe(32)
    with conn() as c:
        c.execute("INSERT INTO sessions (token,user_id) VALUES (?,?)", (tok, uid))
    return tok


def end_session(tok):
    with conn() as c:
        c.execute("DELETE FROM sessions WHERE token=?", (tok,))


def user_by_token(tok):
    if not tok:
        return None
    with conn() as c:
        r = c.execute("SELECT u.id,u.name,u.is_mod,r.id,r.name FROM sessions s JOIN users u ON u.id=s.user_id "
                      "JOIN rooms r ON r.id=u.room_id WHERE s.token=? AND s.created > datetime('now','-30 days')",
                      (tok,)).fetchone()
    if not r:
        return None
    return {"user": {"id": r[0], "name": r[1], "is_mod": bool(r[2])}, "room": {"id": r[3], "name": r[4]}}


def room_name(room_id):
    with conn() as c:
        r = c.execute("SELECT name FROM rooms WHERE id=?", (room_id,)).fetchone()
    return r[0] if r else room_id


# ---------------------------------------------------------------- stories
def add(room, persona, year, s, transcript, prompt="", source="live"):
    with conn() as c:
        cur = c.execute(
            "INSERT INTO stories (room_id,persona,year,title,theme,lesson,kind,transcript,prompt,safe,moderation_note,source)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (room, persona, year, s["title"], s["theme"], s["lesson"], s["kind"], transcript, prompt,
             int(s["safe"]), "" if s["safe"] else GENERAL_NOTE, source))
        return cur.lastrowid


def in_room(room, since):
    with conn() as c:
        rows = c.execute(f"SELECT {SEL} FROM stories WHERE room_id=? AND id>? ORDER BY id", (room, since)).fetchall()
    return [_row(r) for r in rows]


def approved(since):
    with conn() as c:
        rows = c.execute(f"SELECT {SEL} FROM stories WHERE status='approved' AND id>? ORDER BY id", (since,)).fetchall()
    return [_row(r) for r in rows]


def get(sid):
    with conn() as c:
        r = c.execute(f"SELECT {SEL} FROM stories WHERE id=?", (sid,)).fetchone()
    return _row(r) if r else None


def update(sid, **fields):
    keys = [k for k in fields if k in ("status", "photo_url", "funding_url", "keep_audio")]
    if keys:
        with conn() as c:
            c.execute(f"UPDATE stories SET {','.join(k + '=?' for k in keys)} WHERE id=?",
                      [fields[k] for k in keys] + [sid])
    return get(sid)


def delete(room, sid):
    with conn() as c:
        return c.execute("DELETE FROM stories WHERE room_id=? AND id=?", (room, sid)).rowcount > 0


def queue():
    with conn() as c:
        rows = c.execute(f"SELECT {SEL} FROM stories WHERE status='pending' ORDER BY id").fetchall()
    return [_row(r) for r in rows]


def growth(room=None):
    with conn() as c:
        if room:
            n, yrs = c.execute("SELECT COUNT(*), COUNT(DISTINCT year) FROM stories WHERE room_id=?", (room,)).fetchone()
            people = c.execute("SELECT COUNT(DISTINCT persona) FROM stories WHERE room_id=?", (room,)).fetchone()[0]
            shared = c.execute("SELECT COUNT(*) FROM stories WHERE room_id=? AND status IN ('pending','approved')",
                               (room,)).fetchone()[0]
        else:
            n, yrs = c.execute("SELECT COUNT(*), COUNT(DISTINCT year) FROM stories WHERE status='approved'").fetchone()
            people = c.execute("SELECT COUNT(DISTINCT room_id) FROM stories WHERE status='approved'").fetchone()[0]
            shared = n
    stage = next(s for lim, s in [(0, "seed"), (2, "sprout"), (6, "sapling"), (14, "young_tree"), (29, "tree"),
                                  (10**9, "ancient")] if n <= lim)
    return {"stories": n, "people": people, "years_covered": yrs, "shared": shared, "stage": stage}
