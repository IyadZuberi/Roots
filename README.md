# Roots

> **Turn the dial to a year. Press the light. Tell the story. Watch your family's tree grow.**

<p align="center">
  <img src="docs/screenshots/landing-tree.png" width="100%" alt="Roots landing page: an illustrated fruit tree with roots spreading under the soil, story words floating round the canopy">
</p>

<p align="center"><b>A physical story dial and a living story tree.</b><br/>
Grandparents turn a real dial to a year, press a glowing button and talk. Each story is transcribed, titled,<br/>
safety-checked and grown as a leaf on the family's private tree; the best ones can be shared to a moderated community book.</p>

<p align="center">
  <a href="https://roots-smoky.vercel.app">Live site (landing)</a> ·
  <a href="#the-problem">The problem</a> ·
  <a href="#what-roots-does">What it does</a> ·
  <a href="#for-judges">For judges</a> ·
  <a href="#run-it-windows">Run it</a> ·
  <a href="#hardware">Hardware</a>
</p>

> **Live landing page:** https://roots-smoky.vercel.app. Rooms, the dial and the community book need the local server, see [Run it](#run-it-windows).
>
> Built solo at **Build Circuit** (Deen Developers, London, 28 Nov 2026), **hardware track**.

---

## The problem

- **1 in 14** people aged 65+ in the UK are often or always lonely, around 940,000 people (Age UK).
- **73%** of care homes in a study of 65 English homes had no training in intergenerational activity, yet where young people and residents shared activities, residents' loneliness fell (University of Chichester).

The people who remember 1966 rarely get asked about it, and the people who would love to hear rarely know what to ask. Apps and video calls put a screen and a login between them. Roots puts **one dial and one button** on the table instead.

## What Roots does

1. **Turn the dial** to a year. The dial's own screen rolls through years.
2. **Choose:** *My own story* (with an optional prompt, e.g. "Someone who helped you in 1967") or *The world in 1967*, a short **cited** fact to spark memory.
3. **Press the light and talk.** The button glows while it records.
4. **A leaf grows.** Speech becomes a page in the family's storybook and a word on their tree. The tree grows from seed to fruit tree as stories are added, and its roots strengthen as more people share.
5. **Share, safely.** A family can send a story to the community book. A moderator reads it first, and flagged stories are held with a general note only.

### Use cases

| Who | Room | What happens |
|---|---|---|
| **A family** | Private family room | Grandad turns to 1971 and tells how he met grandma in a café. Grandchildren read it in the family book, years later. |
| **A care home** | One room per home | Residents tell stories at a shared dial during activity time. Visiting school pupils read and ask questions. Staff moderate. |
| **A community or faith group** | Group room | Elders record the group's history: arriving in the UK, first jobs, the old mill. The best stories go to the community book. |
| **A student project** | Classroom room | Students interview older relatives with the dial's year prompts and build a class tree. |

Every room starts private. Only stories a family chooses to share, and a moderator approves, reach the public community book.

| Scroll to grow: seed | ...sprout, with sources | ...fruit tree, with story words |
|---|---|---|
| ![Landing, seed](docs/screenshots/landing-seed.png) | ![Landing, growing](docs/screenshots/landing-growing.png) | ![Landing, tree](docs/screenshots/landing-tree.png) |

**Community book:** shared, moderated stories, one per spread, with a real page-turn.

![Community book](docs/screenshots/community-book.png)

## For judges

**Depth of build: the hardest part.** It isn't one prompt. It's a hardware-to-web loop:
- ESP32-S3 firmware: rolling year wheel, debounce, long-press back, LED and tones.
- A JSON-lines serial protocol.
- One server state machine that the dial, the keyboard and the website all drive.
- Speech-to-text, then structured LLM output, validated and failing closed.
- Accounts, private rooms, moderation, and a growth model.

Hard bits solved on the day:
- A faulty board port, found with a pin-scan sketch.
- The screen went black because Python's `json.dumps` added spaces that the firmware's strict parser rejected.
- A device-claim race.

**Problem & impact.** For older people and the families, care homes and groups around them. Telling is as easy as turning a radio dial, and the stories outlive the teller.

**Originality.** Memory apps are screen-first and solo. Roots is a shared physical object, prompted by the year rather than by a blank page. Each room grows a living tree whose roots are its people, and only moderated stories reach the public book.

**Works live, and what's mocked.**
- **Live:** the dial, recording, ElevenLabs speech-to-text, Mistral titling and safety, ElevenLabs read-aloud of each story, the storybook, the tree, accounts and moderation.
- **Pre-fetched:** the "world in {year}" facts (1945–2020) come from Parallel web search ahead of time, so the demo doesn't wait on search. Each one is cited.
- **Seeded:** the sample stories in the demo rooms are scripted.
- **Laptop does the work:** the laptop's microphone records, and the laptop runs the server. The dial talks to it over USB.

**Track craft (hardware).** Four Axiometa modules on a Genesis Mini: rotary encoder, ST7735 screen, LED button and buzzer. The interaction is one dial, one click and one light, and holding the button goes home. It's readable at arm's length: big white type on black, with sound cues.

## Hardware

<p align="center">
  <img src="docs/hardware/dial-screen.jpg" width="80%" alt="The Roots dial: Axiometa Genesis Mini with LED button, buzzer, rotary encoder and screen showing 2001 with 'My own story' highlighted">
</p>

| Home | Turn to a year | Rolling year wheel |
|---|---|---|
| ![Dial home screen: ROOTS, turn the dial to begin](docs/hardware/dial-1.jpg) | ![Dial showing 2000](docs/hardware/dial-2.jpg) | ![Dial showing 2001](docs/hardware/dial-3.jpg) |

| Port | Module | Role |
|---|---|---|
| P1 | AX22-0050 LED button | Record (LED on while listening) |
| P2 | AX22-0003 rotary encoder | Year / menu, click to choose, hold for home |
| P3 | AX22-0034 ST7735 160×80 screen | Year wheel and prompts |
| P4 | AX22-0018 passive buzzer | Tick / chime / error tones |

## How it fits together

```
Dial (Axiometa Genesis Mini, ESP32-S3) --USB serial, JSON lines--> FastAPI server (laptop)
   P1 light button   P2 rotary encoder                                 |-- ElevenLabs: speech-to-text
   P3 ST7735 screen  P4 buzzer                                          |-- Mistral: title, lesson, safety check
                                                                        |-- Parallel: cited "world in {year}" facts
Website (React + shadcn/ui + motion)         <--- /api ------------ |-- SQLite: users, rooms, stories
```

- The server owns the state machine; the dial only reports turns and presses, so the dial, keyboard and website all drive the same flow.
- The teller's recording is kept privately for 7 days, then deleted (checked hourly, and never served once expired) (or kept for good, if the family ticks "Keep my voice"). Each page offers their real voice or an AI read-aloud (ElevenLabs). Recordings and read-aloud files live in `data/`, are never publicly served, and are only returned to the story's own room (or to the public once a kept story is approved).
- Stories the safety check flags are held for a person to review, with a general note only.

## Run it (Windows)

```powershell
# 1. Python backend (once)
python -m venv .venv
.venv\Scripts\python -m pip install fastapi "uvicorn[standard]" pyserial sounddevice numpy requests python-dotenv python-multipart pillow

# 2. Website (once, and after any change in site/)
cd site; npm install; npm run build; cd ..

# 3. Keys: copy .env.example to .env and fill it in (never commit .env)

# 4. Start
.venv\Scripts\python -m uvicorn server.app:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000.

**Only one program can use the dial's COM port.** Stop the server before flashing the dial.

## Flash the dial

Uses the Axiometa CLI (`pip install axiometa-cli`, then `scripts\axi.py login` and `scripts\axi.py provision` once).

```powershell
.venv\Scripts\python scripts\axi.py upload -b genesis-mini --parts AX22-0034,AX22-0018,AX22-0050,AX22-0003 -p COM10 firmware\sketch
```

Port layout found by the pin test (`firmware/portscan`, `firmware/enctest`): P1 light button, P2 encoder, P3 screen, P4 buzzer.

## Dial controls

| Action | Result |
|---|---|
| Turn | Change year (rolling wheel) / switch menu option |
| Click | Choose the year, then the option |
| Light button | Start / stop recording (LED on while recording, 60 s max) |
| Hold (0.7 s) | Back to the Roots home screen |

The website mirrors this on the keyboard: arrows turn, Enter clicks; record with the light button or the mic button on My room.

## Demo accounts

Off by default. Set in `.env`: `ENABLE_DEMO_ACCOUNTS=1` and `DEMO_MOD_PASSWORD`, `DEMO_FAMILY_PASSWORD` (8+ characters each). Accounts: `demo_family` (the family room: every sample story lives here) and `demo_mod` (moderator: approves shared stories and photos). The server binds to 127.0.0.1 only.

## Prefetch the year facts

```powershell
.venv\Scripts\python scripts\prefetch_facts.py 1945 2020
```

Writes `static/facts.json` (one cited, positive culture/music/sport/science fact per year).

## Credits

Tree: growth-stage illustration supplied by the owner, cut into frames by `scripts/cut_growth_frames.py` (licence to confirm before going public). Fonts: Instrument Serif, Manrope (OFL). See `site/ASSETS.md`.
