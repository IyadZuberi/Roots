# Roots — handover (2026-11-28)

Read README.md first. This file is the state of play for whoever continues.

## Goal and done-condition
A working live demo: dial → year → own story / world fact → record → leaf appears on the website; premium landing page with a tree that grows on scroll; moderated community; demo accounts for a no-login walkthrough.

## Verified working (this session)
- Dial firmware flashed (Axiometa CLI); ports P1 button, P2 encoder, P3 screen, P4 buzzer (found with firmware/portscan + firmware/enctest).
- Server ↔ dial over USB serial: turn/press/long/talk events received; state machine tested (TestClient).
- Fix: server now sends **compact JSON** (`separators=(",",":")`). Before, Python's `"scr": "..."` (space) never matched the firmware's `"scr":"` parser, so the screen went black and the LED never lit.
- ElevenLabs TTS + STT 200, Mistral 200, Parallel search 200, VEED key authenticates (404 on probe routes, not 401). No VEED video rendered (costs credit).
- 76 cited facts cached in static/facts.json (1945–2020).
- Accounts, rooms, sharing, photo upload, moderation queue, growth endpoint: tested via TestClient.
- Demo accounts: env-gated (`ENABLE_DEMO_ACCOUNTS=1` + passwords in .env). Room-id bug fixed (users now point at demo_mod / demo_family (guest account removed)).
- Old vanilla UI in web/ removed; the React build in web/dist is the only site.

## Open / not verified
- **Physical dial after the compact-JSON fix**: user needs to confirm screen text + LED on the real device.
- **Tree**: now `site/src/components/GrowthTree.tsx`, seven frames cut from the supplied illustration (`scripts/cut_growth_frames.py`). Scroll-driven on the landing page; stage-driven in Room and Community, with story words (year · theme) floating round the canopy. Old `Tree3D.tsx`, `GrowingPlant.tsx`, `trees.glb` are unused; delete them, and `npm uninstall three @react-three/fiber @react-three/drei` (the agent safety hook blocked the delete). Licence of the source image is unconfirmed.
- Room page signed-in flows (book flips, share, photo, delete) and moderation page not clicked through in a browser.
- VEED demo videos for scripted stories: not made (needs go-ahead to spend credit).
- Mobile layout and reduced-motion not checked.

## Gotchas
- Only one process can open COM10. Stop the server before flashing.
- A repo hook rewrites `git commit` from the agent and auto mode denies it; commit from the user's own terminal.
- ElevenLabs policy: products directed at under-18s need written approval, so adults operate the dial.
- `.env`, `Guide/`, `data/`, `site/node_modules`, `web/dist` are git-ignored.
