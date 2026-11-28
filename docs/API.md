# Roots API contract (backend: FastAPI on http://127.0.0.1:8000, same origin as the site)

All JSON. Auth = HttpOnly session cookie `roots_session` (set by login/register). Send `credentials: "same-origin"`.

## Auth
- `POST /api/auth/register` `{name, password, room_name}` → `{user:{id,name,is_mod}, room:{id,name}}` (creates the user's private family room; first user ever is a moderator). 409 if name taken. password ≥ 6 chars.
- `POST /api/auth/login` `{name, password}` → same shape. 401 on bad creds.
- `POST /api/auth/logout` → 204.
- `GET /api/me` → `{user, room}` or 401.

## Device (the physical dial)
- `GET /api/state` (no auth) → `{state, year, mode, sub, options:[{key,label,on}], fact:{text,source_title,url}|null, prompt, device_online, mic_ok, listening_s, max_talk_s, last_story_id, error, device_room}`
  - `state` ∈ `idle | year_selected | choose | choose_own | fact | listening | transcribing | structuring | leaf`
  - `options` is the menu the dial is currently on (choose: own/world; choose_own: prompt/free). `on:true` = highlighted.
- `POST /api/device/claim` (auth) → device now saves new stories into the caller's room. → `{device_room}`
- `POST /api/sim` `{ev:"turn",d:±1}|{ev:"press"}|{ev:"long"}|{ev:"talk",on:1}` — keyboard mirror of the dial (no auth).

## Stories
Story object: `{id, room_id, persona, year, title, theme, lesson, kind:"world"|"personal", transcript, prompt, safe, moderation_note, shared, status:"private"|"pending"|"approved"|"rejected", photo_url|null, funding_url|null, keep_audio, audio_url|null, created}`
- `moderation_note` is a general note only (e.g. "Held for review under our community guidelines"), never the specific reason.
- `GET /api/stories?scope=room&since=0` (auth) → stories in my room, ascending id.
- `GET /api/stories?scope=global&since=0` (no auth) → only `status=="approved"` shared stories.
- `POST /api/stories/{id}/share` (auth, own room) `{funding_url?: string|null, keep_audio?: bool}` → story with `status:"pending"` (or 422 if `safe==false`). funding_url must be https.
- `POST /api/stories/{id}/photo` (auth, own room) multipart `file` (jpg/png/webp ≤ 5 MB) → story with `photo_url`.
- `DELETE /api/stories/{id}` (auth, own room) → 204.
- `GET /api/mod/queue` (moderator) → pending stories. `POST /api/mod/{id}` `{approve: bool}` (moderator) → story.

## Growth
- `GET /api/growth?scope=room|global` → `{stories, people, years_covered, shared, stage:"seed"|"sprout"|"sapling"|"young_tree"|"tree"|"ancient"}` (stage from story count: 0,1–2,3–6,7–14,15–29,30+). Roots strength = `people` + `shared`.

## Static
- Built site served from `/` (web/dist). `/static/*` = uploads (`/static/uploads/…`), audio, video.
