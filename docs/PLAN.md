# Uno Lingo – technical plan

Dutch vocabulary trainer. Requirements come from the "Dutch learning app
requirements" meeting (2026-12-21); screens are the **Huisstijl** page of the
"Uno Lingo mockups" canvas.

## Shape of the system

```
Phone / desktop browser
        │  (Home Assistant login, remote access via HA)
        ▼
Home Assistant ── Ingress proxy ──► Uno Lingo add-on (one Docker container)
                                     ├─ F# API (ASP.NET Core + Giraffe)
                                     ├─ Svelte + TypeScript SPA (static files)
                                     └─ SQLite in /data (persistent)
```

* **Hosting**: a Home Assistant add-on with Ingress. HA does the login; the
  add-on reads the user from the ingress headers (`X-Remote-User-Id`,
  `X-Remote-User-Name`, `X-Remote-User-Display-Name`). Every row in the
  database is keyed by that user id, so several users work from day one.
  Outside HA (`UNOLINGO_DEV_USER` set) a fixed dev user is used.
* **Security**: in add-on mode the API only accepts requests that come through
  the ingress proxy (`172.30.32.2`).
* **Persistence**: everything server side in SQLite (`/data/unolingo.db`). The
  frontend may cache, never owns state.
* **Updates**: bump the add-on version, HA offers the update. No app store.

## Repository layout

```
uno_lingo/        the add-on (same layout as life_app/ in the Life add-on)
  config.yaml, Dockerfile, CHANGELOG.md, icon.png, DOCS.md
  backend/        F# solution (.NET 10)
    UnoLingo.Api/        HTTP API, auth, static file hosting
    UnoLingo.Core/       domain: words, exercises, scheduler (pure functions)
    UnoLingo.Import/     data pipeline (Wiktionary + frequency)
  frontend/       Svelte 5 + TypeScript + Vite SPA (hash routing, works under ingress)
deploy/           Build-Addon.ps1: builds dist/uno_lingo to copy to /addons/uno_lingo
docs/             this plan
```

## Data

| Source | Used for | Licence |
|---|---|---|
| Wiktionary Dutch, via the kaikki.org Wiktextract dump | lemmas, word types, all meanings, de/het, plurals, conjugation tables, etymology | CC BY-SA |
| FrequencyWords nl_50k (OpenSubtitles 2018) | learning order: most common first | CC BY-SA 4.0 |

Example sentences come from Wiktionary itself. Imported by `UnoLingo.Import` into
`seed/dictionary.json.gz` (shipped with the add-on); user progress lives in a
separate `progress.db` so the dictionary can be re-imported without touching
anyone's progress. See DATA-LICENSE.md.

## Learning model

* **Items**: what gets repeated is not a word but an *item*: one meaning
  (NL→EN and EN→NL), one de/het, one plural, one verb form. A word is
  *geleerd* when all its items are.
* **Repetitions per word type** (Profiel): defaults werkwoord 8 per form,
  bijvoeglijk naamwoord 5, zelfstandig naamwoord 4, bijwoord 4.
* **Scheduler**: spaced repetition (FSRS-style intervals). The stream always
  picks the next due item; new items enter in frequency order (= the
  *leervolgorde*). Categories only filter the same stream.
* **Exercise ladder per item**: meerkeuze → letters invullen (letter count
  only) → vrij typen → spreken (optional, skippable). Wrong answers keep the
  user's answer visible.
* **Distractors**: same word type, similar frequency, never guessable from
  context.
* **Overrides**: "Al bekend" marks a word geleerd; "Later" postpones;
  "Toon antwoord" does not count as wrong.

## Milestones

1. **Skeleton** – repo, API with `/api/health` and `/api/me`, Svelte shell in
   the house style, add-on packaging, local dev loop.
2. **Data pipeline** – import Wiktionary, frequency and sentences; dictionary
   API; Woordenboek screens.
3. **Practice stream** – items, scheduler, exercise generation, answer
   checking; all Oefenen screens.
4. **Progress** – Home, Voortgang, word-type lists (infinite, virtualised,
   leervolgorde / A–Z), word detail, Profiel settings.
5. **Speaking** – speech-to-text through Home Assistant's Assist pipeline.
6. **Polish** – splash, loading tips (editable `tips.txt`), install on HA,
   feedback session with the first learner.

## Status (2026-12-21)

* Built: every screen of the Huisstijl page, working end to end against the
  API — practice stream with all exercise types, feedback, Al bekend / Later /
  Toon antwoord, session overview, Home, Voortgang, word-type lists (virtualised,
  leervolgorde / A–Z), word detail with per-form practice, Woordenboek with
  search, Profiel with repetition settings, splash and loading tips.
* Content: 61,466 words from the English and Dutch Wiktionary in learning order (the 60-word sample
  in `seed/words.json` is only a fallback when the dictionary file is missing).
* Speaking: self-check for now (say it, see the answer, mark it). Recognition
  through Home Assistant Assist comes in milestone 5.
* Hosting: a Home Assistant add-on installed like Life: `deploy/Build-Addon.ps1`
  then copy to `/addons/uno_lingo`. Not yet: Life's optional own address with
  Home Assistant sign-in (`public_url` / `ha_url`).

## Open points

* Confirm the ingress user headers on the real HA install.
* Pick the exact frequency list and check its licence.
* Final tip list (draft in `frontend/src/lib/tips.txt`).
