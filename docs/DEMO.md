# Roots: 3-minute live demo

**Story:** "How I met your grandmother", 1971, a café on Station Road. This is an original script written for the demo. ElevenLabs reads it in an older voice (`static/demo/cafe-1971.mp3`, 47 s). Regenerate it with `.venv\Scripts\python scripts\make_demo_story.py`.

Tested end to end before the demo: speech-to-text returned all 125 words, and Mistral gave the title "Silent cups of tea", theme family, the lesson "Listen more than you speak", and safe.

## Setup (before judges arrive)
1. Plug the dial in over USB.
2. Start the server: `.venv\Scripts\python -m uvicorn server.app:app --host 127.0.0.1 --port 8000`.
3. Open http://127.0.0.1:8000. Confirm the dial shows **ROOTS**.
4. Open `static\demo\cafe-1971.mp3` in a player, ready to press play. Turn the laptop volume up.
   - The server records from `AUDIO_IN` in `.env` (1 = laptop mic, 2 = headset).
   - If you use the laptop speaker, keep `AUDIO_IN=1` so the mic hears it.
5. Register a fresh account (e.g. `judge-demo`). The new room starts as a **seed** with an empty book.
6. In **My room**, claim the dial.

## The 3 minutes
| Time | Do | Say |
|---|---|---|
| 0:00 | Landing page, scroll slowly | "1 in 14 older people in the UK are often lonely. Their stories go untold because nobody knows what to ask. Roots is one dial and one button." The tree grows from seed to fruit as you scroll. |
| 0:30 | Turn the dial to **1971**, click | "Grandad turns to a year." The screen rolls the years and ticks. |
| 0:45 | Turn to **The world in 1971**, show the fact, hold to go back | "If he's stuck, Roots gives a real, cited fact from that year. Parallel searched these ahead of time." |
| 1:00 | **My own story**, then **I'll tell my own**, press the **light button**, press play on the mp3 | "He presses the glowing button and talks." The LED is on while it listens. |
| 1:50 | Press the light again to stop | ElevenLabs transcribes, Mistral titles it and checks it's safe. |
| 2:05 | Room page: new page **"Silent cups of tea"**, tree words, growth stats tick up | "It's a page in the family book and a leaf on their tree. The roots grow as more people share." |
| 2:25 | Share it, then open **Community** and turn a page | "Families can share. A moderator reads it first, then it joins the community book." |
| 2:45 | Close | "The hardest part was the hardware-to-web loop: firmware, a serial protocol, and one state machine for dial, keyboard and web. What's mocked: facts are fetched ahead of time, and the laptop runs the server and mic." |

## If something breaks
- **Dial screen black:** unplug, replug, restart the server.
- **Speech fails:** the story is saved as "held for review" with a general note. Show the moderation queue instead.
- **No dial:** the website mirrors it. Arrows turn, Enter clicks, Space records.
