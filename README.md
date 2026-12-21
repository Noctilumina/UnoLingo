# Uno Lingo

Nederlands leren, woord voor woord. A Dutch vocabulary trainer that runs as a
Home Assistant add-on, set up the same way as the Life add-on. See
[docs/PLAN.md](docs/PLAN.md) for the design.

## Install in Home Assistant

Build on this PC and copy the result to Home Assistant (quick on the device):

```powershell
.\deploy\Build-Addon.ps1
```

Copy `dist\uno_lingo` to `/addons/uno_lingo` on Home Assistant (Samba or SSH),
then Settings → Add-ons → Add-on Store → ⋮ → Check for updates, and install
**Uno Lingo** under *Local add-ons*. For an update, bump `version` in
`uno_lingo/config.yaml`, add a line to `uno_lingo/CHANGELOG.md`, build and copy again.

Alternatively, add this repository as an add-on repository; Home Assistant then
builds `uno_lingo/Dockerfile` from source on the device (slower).

## Run it locally

```powershell
cd uno_lingo\frontend; npm install; npm run build; cd ..\..
dotnet run --project uno_lingo/backend/UnoLingo.Api --launch-profile dev
```

Open http://localhost:5213. The `dev` profile signs everyone in as a local test
user (`UNOLINGO_DEV_USER`). For frontend work with hot reload, keep the API
running and start `npm run dev` in `uno_lingo/frontend`; Vite proxies `/api`.

## Layout

* `uno_lingo/` – the add-on: `config.yaml`, `Dockerfile`, `CHANGELOG.md`, `icon.png`
  * `backend/` – F# API (ASP.NET Core + Giraffe, .NET 10); `UnoLingo.Core` holds the
    domain, `UnoLingo.Import` builds the dictionary from Wiktionary
  * `frontend/` – Svelte 5 + TypeScript (Vite), builds into the API's `wwwroot`
* `deploy/Build-Addon.ps1` – builds the add-on into `dist/uno_lingo`
* Tips shown on loading screens: `uno_lingo/frontend/src/lib/tips.txt`, one per line
* Dictionary: `uno_lingo/backend/UnoLingo.Api/seed/dictionary.json.gz` (see [DATA-LICENSE.md](DATA-LICENSE.md))
* Local progress database: `uno_lingo/backend/UnoLingo.Api/data/progress.db` (delete it to start over)
* Settings: `LISTEN_URLS`, `DATA_DIR` (default `/data` in Home Assistant), `TZ`
