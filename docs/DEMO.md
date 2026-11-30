# Roots: demo script (aim for 2:00, which leaves a minute for questions)

**Emotional thread:** a story that dies with the teller is lost for good. Roots catches it while it can still be told, and makes the family *see* it grow.
**Lines in quotes are yours to say.** Swap in a true memory of your own if you have one; a real one lands harder than any script.

## Setup (before the judges arrive)
- Dial plugged in, showing **ROOTS**. Server running. Volume up.
- Browser tab 1: http://127.0.0.1:8000, signed in as **demo_family** → **My room** (a **Sapling**: 2 stories, "1 more story to grow into Young tree").
- Browser tab 2: **Community** page.
- `static\demo\cafe-1971.mp3` open in a player, paused.
- The dial says "The dial now saves to this room" (auto-claimed).

## 0:00 – 0:20 · The hook (no screen; hold the dial up)
> "When my grandparents' generation goes, their stories go with them. Not because nobody cares, but because nobody knew what to ask, and an app with a login was never going to be the thing they reached for.
> In the UK, 1 in 14 people over 65 are often or always lonely (Age UK). So we built something they *would* reach for: one dial, one button."

## 0:20 – 0:45 · The dial (show the hardware)
- Turn the dial: the years roll on the screen with a tick.
> "Grandad turns to a year, like tuning an old radio."
- Stop on **1971**, click. Turn to **The world in 1971**, click: a cited fact appears.
> "If he's stuck, Roots offers a real fact from that year. It's sourced with Parallel web search, so it's a memory trigger, not made up."
- **Hold** to go back, then click **My own story** → **I'll tell my own**.

## 0:45 – 1:20 · The story (the emotional peak; let it play)
- **Press the light button** (LED on), then press play on the café mp3. Let at least 15–20 s play.
> (over the audio, quietly) "He met my grandmother in a café in 1971…"
- When it says *"you actually listened"*, press the light again to stop.

## 1:20 – 1:45 · The tree grows (point at the screen)
- About 10 s later: the new page **"Silent cups of tea"** appears, the toast **"Your tree grew: Sapling → Young tree"** pops, and the tree animates up.
> "ElevenLabs turned his voice into words, and Mistral gave it a title and a lesson and checked it's safe. Now it's a page in the family's book, and the tree just grew. Every story grows it; every person who joins strengthens the roots."
- Press **Listen** on the page: ElevenLabs reads it back.
> "And the grandkids can hear it read back, years from now."

## 1:45 – 2:00 · Community and impact (tab 2)
- Turn a page in the community book to **"Children out of school in Gaza"** (UN OCHA source), and point at **Support this**.
> "Families can share a story with everyone. A moderator reads it first. Stories can carry a cause, like this Gaza appeal, so remembering turns into helping."
> "Roots: turn the dial, pass it on."

## If they ask (one line each)
- **Hardest part?** The hardware-to-web loop: ESP32 firmware, a serial protocol, and one state machine for dial, keyboard and web. A port turned out faulty, and a JSON spacing bug blanked the screen until I found it.
- **What's mocked?** The year facts are fetched ahead of time with Parallel (cited). The sample stories are scripted. The laptop runs the server and mic. Everything you just saw happened live.
- **Different from what's out there?** Memory apps are screen-first and solo. This is a shared physical object, prompted by the year, with private family rooms, a growing tree, and moderated sharing.
- **Who is it for?** Grandparents and families, care homes during activity time, and faith or community groups recording their history.

## If something breaks
- **Screen black:** replug the dial and restart the server. Keep talking through the website: arrows turn, Enter clicks, the mic button records.
- **Speech fails:** the story is held "for review". Show the Listen button and the community book instead.

---

# Version B: the judge tells a story (word for word, about 2:15)

The judge becomes the storyteller. They pick a year, Roots shows a real fact from it, they tell a 15-second memory, and they watch it become a page and grow the tree.

**Before:** signed in as **demo_family** → **My room** shows a **Sapling** (2 stories, "1 more story to grow into Young tree"). The laptop mic is the one recording, so the judge speaks **towards the laptop**. Facts cover **1945–2020**.

### 0:00 · Hook (hold the dial up)
> **You:** "Everyone has a story nobody has asked them about yet. When our grandparents' generation goes, those stories go too. Roots is one dial and one button that makes telling one as easy as tuning a radio. Can I borrow you for thirty seconds?"

### 0:15 · Pick a year
> **You:** "Pick any year from your life, between 1945 and 2020. The year you finished school, moved house, met someone."
> **Judge:** "…2005."

- Turn the dial to their year (it ticks), **click**.

### 0:30 · The fact jogs the memory
- Turn to **"The world in {year}"**, **click**. Read the fact off the screen aloud.
> **You:** "That's a real, sourced fact from {year}, found with Parallel web search. It's there to jog the memory, because a blank page is hard and a year with a hook is easy."
> **You:** "Where were you then? What do you remember?"

- **Hold** to go back. **Click** "My own story", then **click** "I'll tell my own".

### 0:50 · The judge tells it
> **You:** "When I press this light, just talk to the laptop for fifteen or twenty seconds, like you're telling a grandchild. Press it again when you're done, or I will."

- **Press the light button** (LED on). Let them talk. **Press again** to stop.
> **You (while it processes, about 10 s):** "ElevenLabs is turning your voice into words. Mistral is giving it a title and a one-line lesson, and checking it's safe before anything is shown."

### 1:15 · It becomes a page
- Point at **My room**: their story appears as a new book page with **their year**, a **title**, and a **lesson in quotes**.
> **You:** "That's yours now: a page in this family's book. Titled, with the lesson in your own story pulled out."
- Press **Listen** on their page.
> **You:** "And this is how a grandchild would hear it back, read aloud by ElevenLabs."

### 1:35 · The tree grows
- The toast **"Your tree grew: Sapling → Young tree"** pops, the tree animates up, and their year and theme appear as a word on it.
> **You:** "And the tree just grew. It started as a sapling with two stories; yours made it a young tree. Every story grows it. Every new person who joins a room strengthens the roots underneath."

### 1:50 · Close (community, one page turn)
- Open **Community** and turn one page with the corner arrow, onto the Gaza page.
> **You:** "Families keep stories private, or share them. A moderator reads anything shared first. Stories can carry a cause, like this one about Gaza, so remembering turns into helping."
> **You:** "Your story stays private in this room; I'll delete it after. Roots: turn the dial, pass it on."

### After they leave
- Delete their story: open their page → **Delete** → **Yes, delete**.

### If the judge freezes
- Offer a prompt: back out, choose **"Give me a prompt"**, and read it out, e.g. "Someone who helped you in {year}, and how".
- Or play `static\demo\cafe-1971.mp3` and run Version A instead.
