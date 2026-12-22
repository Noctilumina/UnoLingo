/// User progress in SQLite. The dictionary itself is read-only and lives in memory.
module UnoLingo.Api.Db

open System
open System.IO
open System.Text.Json
open Microsoft.Data.Sqlite
open UnoLingo.Core.Learning
open UnoLingo.Core.Users

let mutable private connectionString = ""

let private schema =
    """
    CREATE TABLE IF NOT EXISTS progress (
        user_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        reps INTEGER NOT NULL,
        due INTEGER NOT NULL,
        mastered INTEGER NOT NULL,
        seen INTEGER NOT NULL,
        PRIMARY KEY (user_id, item_id));
    CREATE TABLE IF NOT EXISTS topo_progress (
        user_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        reps INTEGER NOT NULL,
        due INTEGER NOT NULL,
        mastered INTEGER NOT NULL,
        seen INTEGER NOT NULL,
        PRIMARY KEY (user_id, item_id));
    CREATE TABLE IF NOT EXISTS queue (
        user_id TEXT NOT NULL,
        entry_id TEXT NOT NULL,
        added INTEGER NOT NULL,
        PRIMARY KEY (user_id, entry_id));
    CREATE TABLE IF NOT EXISTS known (
        user_id TEXT NOT NULL,
        entry_id TEXT NOT NULL,
        PRIMARY KEY (user_id, entry_id));
    CREATE TABLE IF NOT EXISTS settings (
        user_id TEXT PRIMARY KEY,
        json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS recent (
        user_id TEXT NOT NULL,
        lemma TEXT NOT NULL,
        at INTEGER NOT NULL,
        PRIMARY KEY (user_id, lemma));
    CREATE TABLE IF NOT EXISTS answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        entry_id TEXT NOT NULL,
        outcome TEXT NOT NULL,
        new_word INTEGER NOT NULL,
        word_learned INTEGER NOT NULL,
        at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS answers_session ON answers (user_id, session_id);
    CREATE TABLE IF NOT EXISTS auth_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        display_name TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        last_checked INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS flags (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        entry_id TEXT NOT NULL,
        exercise TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL);
    """

let init (dataDir: string) =
    Directory.CreateDirectory dataDir |> ignore
    connectionString <- SqliteConnectionStringBuilder(DataSource = Path.Combine(dataDir, "progress.db")).ToString()
    use conn = new SqliteConnection(connectionString)
    conn.Open()
    use cmd = conn.CreateCommand()
    cmd.CommandText <- "PRAGMA journal_mode=WAL;" + schema
    cmd.ExecuteNonQuery() |> ignore

let private open' () =
    let conn = new SqliteConnection(connectionString)
    conn.Open()
    conn

let private command (conn: SqliteConnection) (sql: string) (args: (string * obj) list) =
    let cmd = conn.CreateCommand()
    cmd.CommandText <- sql

    for name, value in args do
        cmd.Parameters.AddWithValue(name, (if isNull value then box DBNull.Value else value)) |> ignore

    cmd

let private exec sql args =
    use conn = open' ()
    use cmd = command conn sql args
    cmd.ExecuteNonQuery() |> ignore

let private query sql args (read: SqliteDataReader -> 'a) =
    use conn = open' ()
    use cmd = command conn sql args
    use reader = cmd.ExecuteReader()

    [ while reader.Read() do
          yield read reader ]

// ---------------------------------------------------------------- progress

let progress (userId: string) : Map<string, Progress> =
    query
        "SELECT item_id, reps, due, mastered, seen FROM progress WHERE user_id = $u"
        [ "$u", box userId ]
        (fun r ->
            { ItemId = r.GetString 0
              Reps = r.GetInt32 1
              Due = r.GetInt64 2
              Mastered = r.GetInt32 3 = 1
              Seen = r.GetInt32 4 })
    |> List.map (fun p -> p.ItemId, p)
    |> Map.ofList

let saveProgress (userId: string) (p: Progress) =
    exec
        """INSERT INTO progress (user_id, item_id, reps, due, mastered, seen)
           VALUES ($u, $i, $r, $d, $m, $s)
           ON CONFLICT (user_id, item_id) DO UPDATE SET
             reps = excluded.reps, due = excluded.due, mastered = excluded.mastered, seen = excluded.seen"""
        [ "$u", box userId
          "$i", box p.ItemId
          "$r", box p.Reps
          "$d", box p.Due
          "$m", box (if p.Mastered then 1 else 0)
          "$s", box p.Seen ]

// ---------------------------------------------------------------- topography

/// Progress on the places of one topography area (item ids start with the area: "eu-country-POL").
let topoProgress (userId: string) (area: string) : Progress list =
    query
        "SELECT item_id, reps, due, mastered, seen FROM topo_progress WHERE user_id = $u AND item_id LIKE $a"
        [ "$u", box userId; "$a", box (area + "-%") ]
        (fun r ->
            { ItemId = r.GetString 0
              Reps = r.GetInt32 1
              Due = r.GetInt64 2
              Mastered = r.GetInt32 3 = 1
              Seen = r.GetInt32 4 })

let topoOne (userId: string) (itemId: string) : Progress option =
    query
        "SELECT item_id, reps, due, mastered, seen FROM topo_progress WHERE user_id = $u AND item_id = $i"
        [ "$u", box userId; "$i", box itemId ]
        (fun r ->
            { ItemId = r.GetString 0
              Reps = r.GetInt32 1
              Due = r.GetInt64 2
              Mastered = r.GetInt32 3 = 1
              Seen = r.GetInt32 4 })
    |> List.tryHead

let saveTopo (userId: string) (p: Progress) =
    exec
        """INSERT INTO topo_progress (user_id, item_id, reps, due, mastered, seen)
           VALUES ($u, $i, $r, $d, $m, $s)
           ON CONFLICT (user_id, item_id) DO UPDATE SET
             reps = excluded.reps, due = excluded.due, mastered = excluded.mastered, seen = excluded.seen"""
        [ "$u", box userId
          "$i", box p.ItemId
          "$r", box p.Reps
          "$d", box p.Due
          "$m", box (if p.Mastered then 1 else 0)
          "$s", box p.Seen ]

// ---------------------------------------------------------------- known

let known (userId: string) : Set<string> =
    query "SELECT entry_id FROM known WHERE user_id = $u" [ "$u", box userId ] (fun r -> r.GetString 0)
    |> Set.ofList

let setKnown (userId: string) (entryId: string) (isKnown: bool) =
    if isKnown then
        exec "INSERT OR IGNORE INTO known (user_id, entry_id) VALUES ($u, $e)" [ "$u", box userId; "$e", box entryId ]
    else
        exec "DELETE FROM known WHERE user_id = $u AND entry_id = $e" [ "$u", box userId; "$e", box entryId ]

// ---------------------------------------------------------------- learn next

/// Words the user asked to learn next, in the order they asked.
let queued (userId: string) : string list =
    query "SELECT entry_id FROM queue WHERE user_id = $u ORDER BY added" [ "$u", box userId ] (fun r -> r.GetString 0)

let setQueued (userId: string) (entryId: string) (on: bool) (now: int64) =
    if on then
        exec "INSERT OR IGNORE INTO queue (user_id, entry_id, added) VALUES ($u, $e, $t)" [ "$u", box userId; "$e", box entryId; "$t", box now ]
    else
        exec "DELETE FROM queue WHERE user_id = $u AND entry_id = $e" [ "$u", box userId; "$e", box entryId ]

// ---------------------------------------------------------------- settings

[<CLIMutable>]
type SettingsDto =
    { RepsWw: int
      RepsZn: int
      RepsBn: int
      RepsBw: int
      RepsFw: int
      BothDirections: bool
      SkipArticles: bool
      Speaking: bool
      Regional: bool
      Background: string
      HideShapes: bool }

let toDto (s: Settings) : SettingsDto =
    { RepsWw = s.RepsWw
      RepsZn = s.RepsZn
      RepsBn = s.RepsBn
      RepsBw = s.RepsBw
      RepsFw = s.RepsFw
      BothDirections = s.BothDirections
      SkipArticles = s.SkipArticles
      Speaking = s.Speaking
      Regional = s.Regional
      Background = s.Background
      HideShapes = s.HideShapes }

let fromDto (d: SettingsDto) : Settings =
    Settings.clamp
        { RepsWw = d.RepsWw
          RepsZn = d.RepsZn
          RepsBn = d.RepsBn
          RepsBw = d.RepsBw
          // Saved before functiewoorden existed: the default.
          RepsFw = (if d.RepsFw = 0 then 4 else d.RepsFw)
          BothDirections = d.BothDirections
          SkipArticles = d.SkipArticles
          Speaking = d.Speaking
          Regional = d.Regional
          // Saved before backgrounds existed: blue.
          Background = (if isNull d.Background then "blauw" else d.Background)
          HideShapes = d.HideShapes }

let settings (userId: string) : Settings =
    query "SELECT json FROM settings WHERE user_id = $u" [ "$u", box userId ] (fun r -> r.GetString 0)
    |> List.tryHead
    |> Option.map (fun json -> JsonSerializer.Deserialize<SettingsDto> json |> fromDto)
    |> Option.defaultValue Settings.defaults

let saveSettings (userId: string) (s: Settings) =
    exec
        "INSERT INTO settings (user_id, json) VALUES ($u, $j) ON CONFLICT (user_id) DO UPDATE SET json = excluded.json"
        [ "$u", box userId; "$j", box (JsonSerializer.Serialize(toDto s)) ]

// ---------------------------------------------------------------- recent lookups

let addRecent (userId: string) (lemma: string) (now: int64) =
    exec
        "INSERT INTO recent (user_id, lemma, at) VALUES ($u, $l, $a) ON CONFLICT (user_id, lemma) DO UPDATE SET at = excluded.at"
        [ "$u", box userId; "$l", box lemma; "$a", box now ]

let recent (userId: string) =
    query
        "SELECT lemma FROM recent WHERE user_id = $u ORDER BY at DESC LIMIT 8"
        [ "$u", box userId ]
        (fun r -> r.GetString 0)

// ---------------------------------------------------------------- answers and sessions

type Outcome =
    | Correct
    | Wrong
    | Later
    | Shown
    | Known

let private outcomeCode =
    function
    | Correct -> "correct"
    | Wrong -> "wrong"
    | Later -> "later"
    | Shown -> "shown"
    | Known -> "known"

let logAnswer userId sessionId itemId entryId outcome (newWord: bool) (wordLearned: bool) (now: int64) =
    exec
        """INSERT INTO answers (user_id, session_id, item_id, entry_id, outcome, new_word, word_learned, at)
           VALUES ($u, $s, $i, $e, $o, $n, $w, $a)"""
        [ "$u", box userId
          "$s", box sessionId
          "$i", box itemId
          "$e", box entryId
          "$o", box (outcomeCode outcome)
          "$n", box (if newWord then 1 else 0)
          "$w", box (if wordLearned then 1 else 0)
          "$a", box now ]

/// A learner flagged an exercise as wrong: what was on screen, and why (may be empty).
let saveFlag (id: string) userId sessionId itemId entryId (exercise: string) (reason: string) (now: int64) =
    exec
        """INSERT INTO flags (id, user_id, session_id, item_id, entry_id, exercise, reason, created_at, updated_at)
           VALUES ($id, $u, $s, $i, $e, $x, $r, $t, $t)
           ON CONFLICT(id) DO UPDATE SET reason = excluded.reason, updated_at = excluded.updated_at
           WHERE flags.user_id = excluded.user_id"""
        [ "$id", box id
          "$u", box userId
          "$s", box sessionId
          "$i", box itemId
          "$e", box entryId
          "$x", box exercise
          "$r", box reason
          "$t", box now ]

/// Takes a flag back; only its own author can.
let deleteFlag (id: string) (userId: string) =
    // Every flag of this learner on the same question goes, so it is not red the next time.
    exec
        """DELETE FROM flags WHERE user_id = $u
           AND (id = $id OR item_id = (SELECT item_id FROM flags WHERE id = $id AND user_id = $u))"""
        [ "$id", box id; "$u", box userId ]

/// The learner's open flag on an item, if any: id and reason.
let flagOfItem (userId: string) (itemId: string) =
    query
        "SELECT id, reason FROM flags WHERE user_id = $u AND item_id = $i ORDER BY created_at DESC LIMIT 1"
        [ "$u", box userId; "$i", box itemId ]
        (fun r -> r.GetString 0, r.GetString 1)
    |> List.tryHead

type FlagRow =
    { Id: string
      UserId: string
      ItemId: string
      Exercise: string
      Reason: string
      CreatedAt: int64
      /// Display name of who flagged it, from their last sign-in.
      Who: string }

let flags () =
    query
        """SELECT f.id, f.user_id, f.item_id, f.exercise, f.reason, f.created_at,
                  (SELECT display_name FROM auth_sessions a WHERE a.user_id = f.user_id ORDER BY a.created_at DESC LIMIT 1)
           FROM flags f ORDER BY f.created_at DESC"""
        []
        (fun r ->
            { Id = r.GetString 0
              UserId = r.GetString 1
              ItemId = r.GetString 2
              Exercise = r.GetString 3
              Reason = r.GetString 4
              CreatedAt = r.GetInt64 5
              Who = if r.IsDBNull 6 then "" else r.GetString 6 })

type SessionRow =
    { EntryId: string
      Outcome: string
      NewWord: bool
      WordLearned: bool
      At: int64 }

let session (userId: string) (sessionId: string) =
    query
        "SELECT entry_id, outcome, new_word, word_learned, at FROM answers WHERE user_id = $u AND session_id = $s ORDER BY id"
        [ "$u", box userId; "$s", box sessionId ]
        (fun r ->
            { EntryId = r.GetString 0
              Outcome = r.GetString 1
              NewWord = r.GetInt32 2 = 1
              WordLearned = r.GetInt32 3 = 1
              At = r.GetInt64 4 })

// ---------------------------------------------------------------- sign-in sessions (own address)

/// A browser signed in on the app's own address. Stored under a hash of the cookie value.
type AuthSession =
    { User: User
      RefreshToken: string
      CreatedAt: DateTimeOffset
      LastChecked: DateTimeOffset }

let authSession (id: string) : AuthSession option =
    query
        "SELECT user_id, user_name, display_name, refresh_token, created_at, last_checked FROM auth_sessions WHERE id = $i"
        [ "$i", box id ]
        (fun r ->
            { User =
                { Id = r.GetString 0
                  Name = r.GetString 1
                  DisplayName = r.GetString 2 }
              RefreshToken = r.GetString 3
              CreatedAt = DateTimeOffset.FromUnixTimeMilliseconds(r.GetInt64 4)
              LastChecked = DateTimeOffset.FromUnixTimeMilliseconds(r.GetInt64 5) })
    |> List.tryHead

let addAuthSession (id: string) (s: AuthSession) =
    exec
        """INSERT INTO auth_sessions (id, user_id, user_name, display_name, refresh_token, created_at, last_checked)
           VALUES ($i, $u, $n, $d, $r, $c, $l)"""
        [ "$i", box id
          "$u", box s.User.Id
          "$n", box s.User.Name
          "$d", box s.User.DisplayName
          "$r", box s.RefreshToken
          "$c", box (s.CreatedAt.ToUnixTimeMilliseconds())
          "$l", box (s.LastChecked.ToUnixTimeMilliseconds()) ]

let touchAuthSession (id: string) (at: DateTimeOffset) =
    exec "UPDATE auth_sessions SET last_checked = $l WHERE id = $i" [ "$i", box id; "$l", box (at.ToUnixTimeMilliseconds()) ]

let deleteAuthSession (id: string) =
    exec "DELETE FROM auth_sessions WHERE id = $i" [ "$i", box id ]

/// When the learner started, and the entry they got wrong most often: for milestones.
let firstAnswerAt (userId: string) =
    query "SELECT MIN(at) FROM answers WHERE user_id = $u" [ "$u", box userId ] (fun r -> if r.IsDBNull 0 then None else Some(r.GetInt64 0))
    |> List.tryHead
    |> Option.flatten

let hardestEntry (userId: string) =
    query
        "SELECT entry_id FROM answers WHERE user_id = $u AND outcome = 'wrong' GROUP BY entry_id ORDER BY COUNT(*) DESC LIMIT 1"
        [ "$u", box userId ]
        (fun r -> r.GetString 0)
    |> List.tryHead
