# Uno Lingo

Nederlands leren, woord voor woord. A Dutch vocabulary trainer that runs as a
Home Assistant add-on. See [docs/PLAN.md](docs/PLAN.md) for the design and
milestones.

## Run it locally

```powershell
cd frontend; npm install; npm run build; cd ..
dotnet run --project backend/UnoLingo.Api --launch-profile dev
```

Open http://localhost:5213. The `dev` profile signs everyone in as a local test user
(`UNOLINGO_DEV_USER`).

For frontend work with hot reload, keep the API running and start
`npm run dev` in `frontend/`; Vite proxies `/api` to the API.

## Layout

* `backend/` – F# API (ASP.NET Core + Giraffe), `UnoLingo.Core` holds the domain
* `frontend/` – Svelte 5 + TypeScript (Vite), builds into the API's `wwwroot`
* `uno_lingo/` – Home Assistant add-on definition; `repository.yaml` makes
  this repo an add-on repository
* `Dockerfile` – one image with both parts
* Tips shown on loading screens: `frontend/src/lib/tips.txt`, one per line
* Sample words until the real import lands: `backend/UnoLingo.Api/seed/words.json`
* Local progress database: `backend/UnoLingo.Api/data/progress.db` (delete it to start over)
