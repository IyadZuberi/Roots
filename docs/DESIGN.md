# Time Dial — design + checkup (2026-11-28)

Pain: Older people's stories go unrecorded; generations rarely swap them. Recording apps need a confident user one-to-one; group reminiscence needs a facilitator + props.
Users: care-home / community-centre activity coordinators (buyer); faith centres, libraries, scouts next. Tellers = adults/elders; kids ask & listen (no kid voice recording in MVP — ElevenLabs under-18 policy).

## Core loop (~60s)
1. Pass-the-parcel decade music stops → holder spins dial (buzzer ticks) → screen shows year.
2. Push to lock → whoosh → screen scrolls 1 cached, cited Parallel fact; narrator reads it.
3. Warm prompt ("a song, a street or a lesson from 1966").
4. Tap persona card (RFID) → hold LED button → talk 20–25s (auto-stop at 25s, LED blink at 20s).
5. ElevenLabs STT → Mistral {title, theme, place, lesson, safe}.
6. Leaf grows on tree (decade trunk) on monitor; decade sting plays; lesson shown on device.
7. "Pass the dial."

## Parts
Genesis ports: encoder(+push) year | screen year/fact/prompt/lesson | LED button hold-to-talk | buzzer ticks. Cut: light, temp, IR, matrix (stretch).
Genesis → laptop USB serial JSON lines: {"ev":"year","y":1966} {"ev":"lock"} {"ev":"talk","on":1}; laptop → {"scr":"..."}.
Laptop: Python backend, mic (headset/lapel), speaker, ElevenLabs/Parallel/Mistral, cache, serves tree page.
Pi 4 + monitor: kiosk browser on tree page; RC522 SPI → POST UID to laptop. Pico W: spare / RC522 fallback.

## Sponsors
ElevenLabs: STT, narrator TTS, SFX, decade music (pre-generated). Parallel: cited year facts (source shown). Mistral: story structuring + safety. VEED: 1 pre-rendered archive clip. Axiometa: device. Modal: skip.

## Why hardware
1. One shared object, no logins — dial + button known to 8 and 85 year olds; phones split groups.
2. Passing the dial = physical turn-taking.
3. Appliance in the lounge; no per-user setup.

## Top risks → fixes
Noise→close-talk mic, push-to-talk, transcript keep tap. Latency→pre-generate stings/facts, filler SFX. Wi-Fi→USB serial + localhost + hotspot + backup video. Under-18→adults only, no cloning. Consent→spoken consent, persona cards, delete raw audio, local only. Sad content→bias facts to culture/music/sport, Mistral flag hides leaf, skip button. Facts→cited only, hand-check demo years. Encoder bounce→debounce, steps-per-year const, clamp 1930–2025. Timing→25s cap, rehearse x3. Cost→1 VEED render, ~6 stings once. Serial flakiness→pinned COM port, reconnect, keyboard fallback (arrows/space).

## Demo (2 min)
Pain (0:15) → spin to 1969, fact read with source (0:35) → "Nan" card, 20s story (1:05) → leaf grows, sting, lesson (1:25) → VEED clip (1:40) → grow + close "Turn the dial. Pass it on." Pre-seed tree with 8 leaves.

## Build (4 people)
A firmware: T+1 encoder+screen year (no skips x3) · T+2 button/buzzer JSON · T+3 screen text from laptop.
B backend: T+1 mic→STT (3 noisy clips) · T+2 Mistral JSON + safety (5 stories, 1 flagged) · T+3 full loop.
C tree UI: T+1.5 static SVG tree 10 leaves · T+3 live leaf add <1s on Pi kiosk.
D content/RFID: T+1 cache facts 6 years + 6 stings · T+2.5 RC522 10/10 · T+3 script, seed tree, backup clips · T+3.5 VEED 1 clip.
T+4 freeze, 3 rehearsals incl Wi-Fi off.
Cut order: VEED, camera, live Parallel, RFID, live music, story chain, pass-the-parcel music. Never cut spin→fact→tell→leaf.

---

# v2 changes requested by user (2026-11-28)

1. Two modes on the dial:
   - **History mode (community/world):** set year → Parallel auto-generates prompts: "something good that happened", "something hard", "a lesson / value to keep". Neutral, non-controversial framing (values, not politics). Facts cited.
   - **My Story mode (family/personal):** you tell your own story for that year; no fact-checking.
2. **Rooms:** each household / community / organisation has its own private room (story tree). Device belongs to one room. No cross-room reads, no data leaks.
3. **Moderation:** consent + "share to community" checkbox; community/fundraising stories go through moderation (Mistral flag + human approve). Private family stories not moderated beyond safety flag.
4. **Fact-check only** for stories shared publicly (community / fundraising), not private family stories.
5. **Fundraising / shelters / charities:** a room can publish selected stories (in the teller's own recorded voice + VEED visual) to a public page for a fundraiser.
6. **Mic:** no physical mic → laptop mic or wired earbuds; push-to-talk on Genesis LED button.
7. **UI states:** idle → listening → transcribing → leaf grows → story written → video generating → video ready.
8. Open questions: hosting (local vs Vercel), auth for rooms, data storage, what "project ID" means.

## Proposed architecture (draft for review)
- Device (Genesis) ↔ laptop over USB serial (JSON lines). Pi 4 = kiosk display + RC522.
- Backend: FastAPI + SQLite on laptop (demo), every row scoped by room_id; device token → room_id; room join code for family members' phones.
- Web: single page app served by FastAPI (tree view per room, public fundraiser page for published stories).
- Optional later: Vercel (web) + Supabase Postgres with row-level security per room.
- APIs: ElevenLabs STT/TTS/SFX/music; Parallel facts (history mode + public-story check); Mistral story structuring + safety; VEED Fabric for published stories (async).

---

# /checkup plan v2 verdict — CHANGE FIRST (fresh Opus reviewer)
Must change before code:
1. Freeze at T+3 (~15:20); v2 extras → roadmap slide or UI mock.
2. Drop Pi from live path: laptop HDMI → monitor, Chrome --kiosk, FastAPI bound to 127.0.0.1 (venue Wi-Fi client isolation risk; unauth API).
3. Wording: not "local only" (ElevenLabs/Mistral process data) → "stored on device, processed by ElevenLabs/Mistral, raw audio deleted after transcription unless teller opts in to publish". Not "no data leaks".
4. Flagged story → grey "needs review" leaf (coordinator), never auto-hidden (safeguarding).
5. No auto fact-check of memories; context for moderator only (roadmap).
6. Prompts = fixed templates: "A song from {y}", "Something hard then, and what helped you through" (opt-in), "A lesson worth keeping". Parallel fact query restricted to culture/music/sport/science/tech; exclude politics/war/conflict/disasters/crime/religion; pre-cached + hand-checked.
7. Serial: {"ev":"lock","y":1966}; backend 25s hard stop; ignore talk while busy; debounce year; ASCII + truncate scr; COM reconnect; keyboard fallback.
8. Audio: open input stream at startup, explicit sounddevice in/out devices (earbuds would hijack speaker output), <1s press = discard.
9. RFID = persona only (UID clonable), keys 1–4 fallback; cut if not 10/10 by T+2.
10. One flow (no mode switch): after fact, "tell us about the world, or your own {y}" — Mistral infers tag.
11. VEED = pre-rendered clip; no lip-synced likeness of a real elder (roadmap: after publish consent, archive photo/illustration).
MVP data: stories(id, room_id='demo', persona, year, title, theme, lesson, transcript, safe, shared, created); all queries via current_room dependency.
Roadmap slide: rooms + join codes (≥10 chars, expiring, rate-limited), Postgres RLS, moderator queue, publish consent + coordinator sign-off + name redaction, fundraiser pages linking to verified charity's own donation page, expiry/withdrawal.
