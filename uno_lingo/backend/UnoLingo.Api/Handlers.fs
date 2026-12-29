/// HTTP endpoints. All JSON is shaped for the Svelte app.
module UnoLingo.Api.Handlers

open System
open Microsoft.AspNetCore.Http
open Giraffe
open UnoLingo.Core
open UnoLingo.Core.Users
open UnoLingo.Core.Dictionary
open UnoLingo.Core.Learning
open UnoLingo.Core.Exercises

let now () = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()

/// Everything we know about one user, loaded per request (small tables).
type UserState =
    { User: User
      Settings: Settings
      Progress: Map<string, Progress>
      Known: Set<string>
      /// Words to learn next, in order ("Als volgende leren").
      Queued: string list }

let loadState (user: User) =
    { User = user
      Settings = Db.settings user.Id
      Progress = Db.progress user.Id
      Known = Db.known user.Id
      Queued = Db.queued user.Id }

let badRequest (msg: string) =
    setStatusCode 400 >=> json {| error = msg |}

let notFound (msg: string) =
    setStatusCode 404 >=> json {| error = msg |}

// ---------------------------------------------------------------- word summaries

let statusCode =
    function
    | New -> "new"
    | Busy -> "busy"
    | Learned -> "learned"

let entryStatusOf (dict: Dictionary) (st: UserState) (e: Entry) =
    entryStatus (itemsOfEntry dict e.Id) st.Progress (st.Known.Contains e.Id)

/// "liep · gelopen", "meervoud: huizen", "groter · grootst".
let formsSummary (e: Entry) =
    let f key =
        e.Forms |> List.tryFind (fun x -> x.Key = key) |> Option.map _.Value

    match e.Type with
    | Ww -> [ f "ik-vt"; f "vd" ] |> List.choose id |> String.concat " · "
    | Zn -> e.Plural |> Option.map (fun p -> "meervoud: " + p) |> Option.defaultValue ""
    | Bn -> [ f "vergrotend"; f "overtreffend" ] |> List.choose id |> String.concat " · "
    | Bw -> ""
    | Fw -> ""

/// What is left before an entry counts as learned, in words.
let remaining (dict: Dictionary) (st: UserState) (e: Entry) =
    let items = itemsOfEntry dict e.Id |> List.filter _.Core
    let known = st.Known.Contains e.Id
    let open' = items |> List.filter (not << isItemLearned st.Progress known)

    match e.Type, open' with
    | _, [] -> "Geleerd"
    | Ww, xs ->
        let forms = xs |> List.filter (fun i -> i.Kind.IsFormItem) |> List.length

        if forms = 0 then "Nog: betekenis"
        elif forms = 1 then "Nog 1 vorm"
        else sprintf "Nog %d vormen" forms
    | Bn, xs when xs.Length > 1 -> sprintf "Nog %d vormen" xs.Length
    | Zn, xs ->
        xs
        |> List.map (fun i ->
            match i.Kind with
            | ArticleItem -> "lidwoord"
            | PluralItem -> "meervoud"
            | _ -> "betekenis")
        |> String.concat ", "
        |> sprintf "Nog: %s"
    | _, [ i ] ->
        let needed = Settings.repsFor st.Settings e.Type

        let left =
            needed - (Map.tryFind i.Id st.Progress |> Option.map _.Reps |> Option.defaultValue 0)

        // Mastery is in points (right first time counts double), not in times.
        if left = 1 then "Nog 1 punt" else sprintf "Nog %d punten" left
    | _, xs -> sprintf "Nog %d onderdelen" xs.Length

let entryRow (dict: Dictionary) (st: UserState) (e: Entry) =
    // Parts of learning the word itself; extra meanings come later, on their own.
    let items = itemsOfEntry dict e.Id |> List.filter _.Core
    let known = st.Known.Contains e.Id

    {| id = e.Id
       lemma = e.Lemma
       display = Entry.display e
       ``type`` = WordType.code e.Type
       english = Entry.english e
       forms = formsSummary e
       status = statusCode (entryStatusOf dict st e)
       learnedItems = items |> List.filter (isItemLearned st.Progress known) |> List.length
       totalItems = items.Length
       remaining = remaining dict st e |}

let entryDetail (dict: Dictionary) (st: UserState) (e: Entry) =
    let needed = Settings.repsFor st.Settings e.Type
    let known = st.Known.Contains e.Id

    {| row = entryRow dict st e
       known = known
       article = e.Article |> Option.toObj
       altArticle = e.AltArticle |> Option.toObj
       wordClass = e.WordClass |> Option.toObj
       queued = List.contains e.Id st.Queued
       plural = e.Plural |> Option.toObj
       pronunciation = e.Pronunciation |> Option.toObj
       etymology = e.Etymology |> Option.toObj
       synonyms = e.Synonyms
       antonyms = e.Antonyms
       related = e.Related
       meanings =
        e.Meanings
        |> List.map (fun m ->
            {| english = m.English
               exampleNl = m.ExampleNl
               exampleEn = m.ExampleEn
               region = m.Region |})
       // Every form, for the conjugation table on the word page.
       forms = e.Forms |> List.map (fun f -> {| key = f.Key; group = f.Group; person = f.Person; value = f.Value |})
       items =
        itemsOfEntry dict e.Id
        |> List.map (fun i ->
            let p = Map.tryFind i.Id st.Progress
            let form = match i.Kind with FormItem k -> e.Forms |> List.tryFind (fun f -> f.Key = k) | _ -> None

            {| id = i.Id
               extra = not i.Core
               kind =
                match i.Kind with
                | MeaningItem _ -> "meaning"
                | ArticleItem -> "article"
                | PluralItem -> "plural"
                | FormItem _ -> "form"
               group = form |> Option.map _.Group |> Option.toObj
               person = form |> Option.map _.Person |> Option.toObj
               value =
                match i.Kind with
                | FormItem _ -> form |> Option.map _.Value |> Option.defaultValue ""
                | ArticleItem ->
                    match e.Article, e.AltArticle with
                    | Some a, Some b -> a + " / " + b
                    | Some a, None -> a
                    | _ -> ""
                | PluralItem -> e.Plural |> Option.defaultValue ""
                | MeaningItem i -> e.Meanings |> List.tryItem i |> Option.map _.English |> Option.defaultValue (Entry.english e)
               prompt = form |> Option.map _.Prompt |> Option.toObj
               repsDone = p |> Option.map (fun p -> min p.Reps needed) |> Option.defaultValue 0
               repsTotal = needed
               learned = isItemLearned st.Progress known i |}) |}

// ---------------------------------------------------------------- overview & lists

let overview (dict: Dictionary) (user: User) : HttpHandler =
    let st = loadState user

    let byType =
        WordType.all
        |> List.map (fun t ->
            let entries = dict.Entries |> List.filter (fun e -> e.Type = t)

            let statuses = entries |> List.map (entryStatusOf dict st)
            let learned = statuses |> List.filter ((=) Learned) |> List.length
            let learning = statuses |> List.filter ((=) Busy) |> List.length

            {| ``type`` = WordType.code t
               learned = learned
               learning = learning
               total = entries.Length |})

    json
        // Only this course counts: having learned Dutch words is no start in German.
        {| started = (st.Progress.Keys |> Seq.exists dict.ItemById.ContainsKey) || (st.Known |> Seq.exists dict.ById.ContainsKey)
           learnedWords = byType |> List.sumBy _.learned
           learningWords = byType |> List.sumBy _.learning
           totalWords = dict.Entries.Length
           types = byType |}

let wordList (dict: Dictionary) (user: User) (typeCode: string) : HttpHandler =
    fun next ctx ->
        match WordType.tryParse typeCode with
        | None -> notFound "unknown word type" next ctx
        | Some t ->
            let st = loadState user
            let q (name: string) (def: string) = ctx.TryGetQueryStringValue name |> Option.defaultValue def
            let status = q "status" "learned"
            let sort = q "sort" "leer"
            let offset = q "offset" "0" |> int |> max 0
            let limit = q "limit" "50" |> int |> max 1 |> min 200

            // One status pass over this word type, used for the counts and the filter.
            let withStatus =
                dict.ByType.TryFind t
                |> Option.defaultValue [||]
                |> Array.map (fun e -> e, statusCode (entryStatusOf dict st e))

            let count code = withStatus |> Array.filter (fun (_, s) -> s = code) |> Array.length

            let entries =
                withStatus
                |> Array.filter (fun (_, s) -> s = status)
                |> Array.map fst
                |> fun xs ->
                    if sort = "az" then
                        xs |> Array.sortWith (fun a b -> String.Compare(a.Lemma, b.Lemma, StringComparison.CurrentCultureIgnoreCase))
                    else
                        xs

            json
                {| total = entries.Length
                   counts =
                    {| learned = count "learned"
                       busy = count "busy"
                       ``new`` = count "new" |}
                   rows = entries |> Array.skip (min offset entries.Length) |> Array.truncate limit |> Array.map (entryRow dict st) |}
                next
                ctx

let entry (dict: Dictionary) (user: User) (id: string) : HttpHandler =
    match dict.ById.TryFind id with
    | Some e -> json (entryDetail dict (loadState user) e)
    | None -> notFound "unknown word"

let lemma (dict: Dictionary) (user: User) (word: string) : HttpHandler =
    match entriesOfLemma dict word with
    | [] -> notFound "unknown word"
    | entries ->
        Db.addRecent user.Id entries.Head.Lemma (now ())
        let st = loadState user

        json
            {| lemma = entries.Head.Lemma
               pronunciation = entries |> List.tryPick _.Pronunciation |> Option.toObj
               etymology = entries |> List.tryPick _.Etymology |> Option.toObj
               officialUrl =
                 if dict.Lang = "de" then "https://www.duden.de/suchen/dudenonline/" + Uri.EscapeDataString entries.Head.Lemma
                 else "https://woordenlijst.org/zoeken/?q=" + Uri.EscapeDataString entries.Head.Lemma
               // Recordings of the word and every form on this page, by lowercase word.
               audio =
                entries
                |> List.collect (fun e -> e.Lemma :: (Option.toList e.Plural @ (e.Forms |> List.map _.Value)))
                |> List.distinct
                |> List.choose (fun w -> audioOf dict w |> Option.map (fun a -> w.ToLowerInvariant(), a))
                |> Map.ofList
               entries = entries |> List.map (entryDetail dict st) |}

let private lemmaRow (dict: Dictionary) (entries: Entry list) =
    let first = entries |> List.minBy _.Rank

    {| lemma = first.Lemma
       ``type`` = WordType.code first.Type
       english = entries |> List.map Entry.english |> String.concat " · "
       meanings = entries |> List.sumBy _.Meanings.Length |}

/// Without accents: überhaupt -> uberhaupt, café -> cafe. Accents narrow a search, never block
/// it. A fixed table: the server runs without full Unicode support, where Normalize does nothing.
let private plain =
    dict [ for (from, to') in [ "àáâãäåā", 'a'; "çćč", 'c'; "èéêëēėę", 'e'; "ìíîïīį", 'i'; "ñń", 'n'; "òóôõöøō", 'o'; "ùúûüū", 'u'; "ýÿ", 'y' ] do
               for c in from -> c, to' ]

let private fold (s: string) =
    String(s.ToCharArray() |> Array.map (fun c -> match plain.TryGetValue c with | true, p -> p | _ -> c))

/// Edit distance (insert, delete, change, swap of neighbours), stopping early past the limit.
let private distance (a: string) (b: string) (limit: int) =
    if abs (a.Length - b.Length) > limit then
        limit + 1
    else
        let d = Array2D.zeroCreate (a.Length + 1) (b.Length + 1)
        for i in 0 .. a.Length do d.[i, 0] <- i
        for j in 0 .. b.Length do d.[0, j] <- j

        for i in 1 .. a.Length do
            for j in 1 .. b.Length do
                let cost = if a.[i - 1] = b.[j - 1] then 0 else 1
                let v = min (min (d.[i - 1, j] + 1) (d.[i, j - 1] + 1)) (d.[i - 1, j - 1] + cost)
                d.[i, j] <-
                    if i > 1 && j > 1 && a.[i - 1] = b.[j - 2] && a.[i - 2] = b.[j - 1] then min v (d.[i - 2, j - 2] + 1) else v

        d.[a.Length, b.Length]

/// Every entry with its lemma lowercased and without accents, and its English in lowercase:
/// made once, so a search only compares strings.
let private folded = Collections.Concurrent.ConcurrentDictionary<string, (Entry * string * string * string) array>()

let private foldedEntries (dict: Dictionary) =
    match folded.TryGetValue dict.Lang with
    | true, xs -> xs
    | _ ->
        let xs =
            dict.Entries
            |> List.map (fun e -> let l = e.Lemma.ToLowerInvariant() in e, l, fold l, (Entry.english e).ToLowerInvariant())
            |> Array.ofList
        folded.[dict.Lang] <- xs
        xs

let warmSearch (dict: Dictionary) = foldedEntries dict |> ignore

let search (dict: Dictionary) : HttpHandler =
    fun next ctx ->
        let q = ctx.TryGetQueryStringValue "q" |> Option.defaultValue "" |> normalize
        let fq = fold q

        if q = "" then
            json [] next ctx
        else
            let score (e: Entry, exact: string, l: string, english: string) =
                if exact = q then Some 0
                elif l = fq then Some 1
                elif l.StartsWith fq then Some 2
                elif l.Contains fq then Some 5
                elif english.Contains q then Some 6
                else None

            let found =
                foldedEntries dict
                |> Array.choose (fun ((e, _, _, _) as x) -> score x |> Option.map (fun s -> s, e))
                |> List.ofArray

            // Typos: when little was found, also words one or two letters off (fietz -> fiets).
            let fuzzy =
                if found.Length >= 8 || fq.Length < 4 then
                    []
                else
                    let limit = if fq.Length >= 7 then 2 else 1

                    foldedEntries dict
                    // Typos rarely touch the first letter: compare only words that start like the query.
                    |> Array.choose (fun (e, _, l, _) ->
                        if l.Length = 0 || l.[0] <> fq.[0] then None
                        else
                            let d = distance fq l limit
                            if d <= limit then Some(2 + d, e) else None)
                    |> List.ofArray

            let rows =
                found @ fuzzy
                |> List.groupBy (fun (_, e) -> e.Lemma)
                |> List.map (fun (_, xs) -> (xs |> List.map fst |> List.min), (xs |> List.map snd |> List.distinct))
                |> List.sortBy (fun (s, es) -> s, (es |> List.map _.Rank |> List.min))
                |> List.truncate 30
                |> List.map (fun (_, es) -> lemmaRow dict es)

            json rows next ctx

let recent (dict: Dictionary) (user: User) : HttpHandler =
    Db.recent user.Id
    |> List.choose (fun l ->
        match entriesOfLemma dict l with
        | [] -> None
        | es -> Some(lemmaRow dict es))
    |> json

// ---------------------------------------------------------------- settings

let getSettings (user: User) : HttpHandler = json (Db.toDto (Db.settings user.Id))

let putSettings (user: User) : HttpHandler =
    fun next ctx ->
        task {
            let! dto = ctx.BindJsonAsync<Db.SettingsDto>()
            let s = Db.fromDto dto
            Db.saveSettings user.Id s
            return! json (Db.toDto s) next ctx
        }

// ---------------------------------------------------------------- practice

[<CLIMutable>]
type NextRequest =
    { Focus: string
      LastItem: string
      /// "Ik kan nu niet praten": no speaking exercises for now.
      Quiet: bool }

[<CLIMutable>]
type AnswerRequest =
    { SessionId: string
      ItemId: string
      Direction: string
      Answer: string }

[<CLIMutable>]
type SkipRequest =
    { SessionId: string
      ItemId: string
      Action: string }

[<CLIMutable>]
type FlagRequest =
    { SessionId: string
      ItemId: string
      EntryId: string
      /// What the learner saw, as JSON from the app.
      Exercise: string
      Reason: string }

[<CLIMutable>]
type KnownRequest = { Known: bool; SessionId: string }

[<CLIMutable>]
type NextUpRequest = { On: bool }

let private parseFocus (focus: string) =
    match (if isNull focus then "" else focus).Split(':', 2) with
    | [| "type"; t |] -> WordType.tryParse t |> Option.map OfType |> Option.defaultValue Everything
    | [| "entry"; id |] -> OfEntry id
    | [| "item"; id |] -> OfItem id
    | _ -> Everything

let exerciseJson (dict: Dictionary) (ex: Exercise) =
    let bare (w: string) =
        [ "de "; "het " ] |> List.fold (fun (x: string) p -> if x.StartsWith p then x.Substring p.Length else x) w
    // Pronunciation (variant B): the Dutch question word can be heard before answering;
    // Dutch options only after, so listening gives nothing away.
    let spoken =
        match ex.Direction, ex.Kind with
        | (EnToNl | SpeakSentence), _ -> None
        | _, Sentence -> None
        | AskArticle, _ -> Some ex.Item.Entry.Lemma
        | _ -> Some ex.Question
    let dutchOptions = ex.Direction = EnToNl && ex.Kind = Choice
    {| kind = ExerciseKind.code ex.Kind
       direction = Direction.code ex.Direction
       itemId = ex.Item.Id
       entryId = ex.Item.Entry.Id
       lemma = ex.Item.Entry.Lemma
       ``type`` = WordType.code ex.Item.Entry.Type
       chip = ex.Chip
       instruction = ex.Instruction
       question = ex.Question
       sentence = ex.Sentence |> Option.toObj
       translation = ex.Translation |> Option.toObj
       options = ex.Options
       letterCount = ex.LetterCount |> Option.toNullable
       rows = ex.Rows
       answer = ex.Answer
       repsDone = ex.RepsDone
       repsTotal = ex.RepsTotal
       spoken = spoken |> Option.toObj
       audio = spoken |> Option.bind (bare >> audioOf dict) |> Option.toObj
       // Recordings of the Dutch options, shown once answered; null where there are none.
       optionAudio =
        if dutchOptions then ex.Options |> List.map (bare >> audioOf dict >> Option.toObj) else [] |}

let nextExercise (dict: Dictionary) (user: User) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<NextRequest>()
            let st = loadState user
            let t = now ()
            let last = if String.IsNullOrEmpty req.LastItem then None else Some req.LastItem

            let settings = { st.Settings with Speaking = st.Settings.Speaking && not req.Quiet }

            match Learning.next dict settings st.Progress st.Known st.Queued (parseFocus req.Focus) last t with
            | None -> return! json {| ``done`` = true |} next ctx
            | Some item ->
                let reps = Map.tryFind item.Id st.Progress |> Option.map _.Reps |> Option.defaultValue 0
                let ex = Exercises.create dict settings reps t item
                // A flag the learner set earlier shows again, so it can be taken back.
                let flag =
                    Db.flagOfItem user.Id item.Id
                    |> Option.map (fun (id, reason) -> {| id = id; reason = reason |})
                    |> Option.toObj

                return! json {| ``done`` = false; exercise = exerciseJson dict ex; flag = flag |} next ctx
        }

/// Display form of the right answer (nouns with their article).
let private shownAnswer (item: Item) (direction: Direction) =
    match direction with
    | EnToNl -> Entry.display item.Entry
    | AskPlural -> "de " + expected item direction
    | AskArticle -> expected item direction + " " + item.Entry.Lemma
    | _ -> expected item direction

let private record (dict: Dictionary) (st: UserState) (sessionId: string) (item: Item) outcome (update: Progress -> Progress) =
    let t = now ()
    let entryItems = itemsOfEntry dict item.Entry.Id
    let before = entryStatus entryItems st.Progress (st.Known.Contains item.Entry.Id)
    let p = Map.tryFind item.Id st.Progress |> Option.defaultValue (fresh item.Id) |> update
    Db.saveProgress st.User.Id p
    let after = entryStatus entryItems (st.Progress.Add(p.ItemId, p)) (st.Known.Contains item.Entry.Id)
    let newlyLearned = before <> Learned && after = Learned
    Db.logAnswer st.User.Id sessionId item.Id item.Entry.Id outcome (before = New) newlyLearned t
    p, after, newlyLearned

/// The Dutch word an exercise is about: the form or plural asked for, else the word itself.
let private spokenWord (item: Item) =
    match item.Kind with
    | FormItem k -> item.Entry.Forms |> List.tryFind (fun f -> f.Key = k) |> Option.map _.Value |> Option.defaultValue item.Entry.Lemma
    | PluralItem -> item.Entry.Plural |> Option.defaultValue item.Entry.Lemma
    | _ -> item.Entry.Lemma

/// The answer panel's own example for the meaning practised, if the review wrote one.
let private panelSentence (item: Item) =
    let m =
        match item.Kind with
        | MeaningItem n -> List.tryItem n item.Entry.Meanings
        | _ -> List.tryItem (mainMeaning item.Entry) item.Entry.Meanings

    match m with
    | Some m when m.PanelNl <> "" -> box {| nl = m.PanelNl; en = m.PanelEn |}
    | _ -> null

/// Round numbers of learned words get a celebration of their own.
let private milestones = set [ 10; 25; 50; 100; 250; 500; 1000; 2500; 5000; 10000; 25000; 50000 ]

let private milestoneOf (dict: Dictionary) (user: User) =
    let st = loadState user

    let entries =
        (st.Progress |> Seq.choose (fun kv -> dict.ItemById.TryFind kv.Key |> Option.map (fun i -> i.Entry.Id)))
        |> Seq.append st.Known
        |> Seq.distinct
        |> Seq.choose dict.ById.TryFind

    let learned = entries |> Seq.filter (fun e -> entryStatusOf dict st e = Learned) |> Seq.length

    if milestones.Contains learned then
        let days =
            Db.firstAnswerAt user.Id
            |> Option.map (fun first -> int ((now () - first) / 86_400_000L) + 1)
            |> Option.defaultValue 1

        let hardest = Db.hardestEntry user.Id |> Option.bind dict.ById.TryFind |> Option.map Entry.display
        box {| count = learned; days = days; hardest = hardest |> Option.toObj |}
    else
        null

let answer (dict: Dictionary) (user: User) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<AnswerRequest>()

            match dict.ItemById.TryFind req.ItemId, Direction.tryParse req.Direction with
            | Some item, Some direction ->
                let st = loadState user
                let needed = Settings.repsFor st.Settings item.Entry.Type
                let t = now ()

                // Speaking is checked by the learner: the app sends their verdict.
                let isRight =
                    match direction, req.Answer with
                    | SpeakSentence, "__goed__" -> true
                    | SpeakSentence, _ -> false
                    | _ -> isCorrect item direction req.Answer

                // A tense card: every other row is scored on its own, right or wrong; the row
                // this card was picked for is recorded below like any answer.
                let tenseRowsOf =
                    match direction, item.Kind with
                    | AskTense, FormItem k when (tenseOfKey k).IsSome ->
                        List.zip (tenseRows item.Entry (tenseOfKey k).Value) (tableResults item req.Answer)
                    | _ -> []

                for row, ok in tenseRowsOf do
                    let id = item.Entry.Id + ":f-" + row.Keys.Head

                    if id <> item.Id then
                        let p = Map.tryFind id st.Progress |> Option.defaultValue (fresh id)
                        Db.saveProgress user.Id (if ok then correct needed t p else wrong needed t p)

                let st = if tenseRowsOf.IsEmpty then st else loadState user

                let ownRight =
                    match tenseRowsOf |> List.tryFind (fun (row, _) -> item.Entry.Id + ":f-" + row.Keys.Head = item.Id) with
                    | Some(_, ok) -> ok
                    | None -> isRight

                let p, _, newlyLearned =
                    if ownRight then
                        record dict st req.SessionId item Db.Correct (correct needed t)
                    else
                        record dict st req.SessionId item Db.Wrong (wrong needed t)

                // A tense card: each row with its right form and whether it was right.
                let rows =
                    match tenseRowsOf with
                    | [] -> []
                    | pairs ->
                        let given = (if isNull req.Answer then "" else req.Answer).Split('\n')

                        pairs
                        |> List.mapi (fun i (r, ok) ->
                            {| persons = r.Persons
                               expected = r.Value
                               given = (if i < given.Length then given.[i].Trim() else "")
                               correct = ok |})

                // Right, but for another meaning of the word: say which one this sentence means.
                let other = if isRight && direction = NlToEn then otherMeaning item req.Answer else None

                return!
                    json
                        {| correct = isRight
                           userAnswer = (if direction = AskTense then req.Answer.Replace("\n", " · ") else req.Answer)
                           correctAnswer = (if direction = AskTense then (rows |> List.map _.expected |> String.concat " · ") else shownAnswer item direction)
                           rows = rows
                           note =
                            match other with
                            | Some _ -> "Ook goed. Hier betekent het: " + expected item NlToEn + " · " + note item
                            | None -> note item
                           entryId = item.Entry.Id
                           lemma = item.Entry.Lemma
                           display = Entry.display item.Entry
                           // The Dutch word to hear in the answer panel, and its recording if there is one.
                           spoken = spokenWord item
                           audio = audioOf dict (spokenWord item) |> Option.toObj
                           // A second sentence with the word, not the one the exercise used.
                           example = panelSentence item
                           repsDone = min p.Reps needed
                           repsTotal = needed
                           // Only the moment it becomes learned, not every review afterwards.
                           wordLearned = newlyLearned
                           milestone = (if newlyLearned then milestoneOf dict user else null) |}
                        next
                        ctx
            | _ -> return! badRequest "unknown item or direction" next ctx
        }

let skip (dict: Dictionary) (user: User) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<SkipRequest>()

            match dict.ItemById.TryFind req.ItemId with
            | None -> return! badRequest "unknown item" next ctx
            | Some item ->
                let st = loadState user
                let t = now ()

                match req.Action with
                | "later" ->
                    record dict st req.SessionId item Db.Later (later t) |> ignore
                    return! json {| ok = true |} next ctx
                | "show" ->
                    record dict st req.SessionId item Db.Shown (shown t) |> ignore
                    return! json {| ok = true; note = note item; example = panelSentence item |} next ctx
                | _ -> return! badRequest "unknown action" next ctx
        }

let setKnown (dict: Dictionary) (user: User) (entryId: string) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<KnownRequest>()

            match dict.ById.TryFind entryId with
            | None -> return! notFound "unknown word" next ctx
            | Some e ->
                let st = loadState user
                let before = entryStatusOf dict st e
                Db.setKnown user.Id entryId req.Known

                if req.Known && not (String.IsNullOrEmpty req.SessionId) then
                    let first = (itemsOfEntry dict entryId).Head
                    Db.logAnswer user.Id req.SessionId first.Id entryId Db.Known (before = New) (before <> Learned) (now ())

                return! json (entryDetail dict (loadState user) e) next ctx
        }

// ---------------------------------------------------------------- topography

/// Correct answers (in points: right first time counts double) before a place is learned.
let private topoNeeded = 3

let private topoJson (p: Progress) =
    {| itemId = p.ItemId; reps = p.Reps; due = p.Due; mastered = p.Mastered; seen = p.Seen |}

let topoProgress (user: User) (area: string) : HttpHandler =
    fun next ctx -> json (Db.topoProgress user.Id area |> List.map topoJson) next ctx

[<CLIMutable>]
type TopoAnswer = { ItemId: string; Outcome: string }

/// One answer on a topography, Cultuur or Geschiedenis question: right, wrong, shown, known or later. The questions themselves are
/// made in the app from the map files; the server keeps the repetition schedule.
let topoAnswer (user: User) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<TopoAnswer>()

            if String.IsNullOrWhiteSpace req.ItemId || req.ItemId.Length > 160 then
                return! badRequest "unknown place" next ctx
            else
                let t = now ()
                let p = Db.topoOne user.Id req.ItemId |> Option.defaultValue (fresh req.ItemId)
                let p' =
                    match req.Outcome with
                    | "correct" -> Learning.correct topoNeeded t p
                    | "shown" -> Learning.shown t p
                    | "known" -> Learning.known topoNeeded t p
                    | "later" -> Learning.later t p
                    | _ -> Learning.wrong topoNeeded t p
                Db.saveTopo user.Id p'
                return! json (topoJson p') next ctx
        }

/// "Als volgende leren": puts a word first in line for the next new word, or takes it off.
let setNextUp (dict: Dictionary) (user: User) (entryId: string) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<NextUpRequest>()

            match dict.ById.TryFind entryId with
            | None -> return! notFound "unknown word" next ctx
            | Some e ->
                Db.setQueued user.Id entryId req.On (now ())
                return! json (entryDetail dict (loadState user) e) next ctx
        }

let sessionSummary (dict: Dictionary) (user: User) (sessionId: string) : HttpHandler =
    let rows = Db.session user.Id sessionId
    let st = loadState user
    let count o = rows |> List.filter (fun r -> r.Outcome = o) |> List.length

    let practised =
        rows
        |> List.map _.EntryId
        |> List.distinct
        |> List.choose dict.ById.TryFind
        |> List.map (fun e ->
            let isNew = rows |> List.exists (fun r -> r.EntryId = e.Id && r.NewWord)
            let status = entryStatusOf dict st e

            {| id = e.Id
               display = Entry.display e
               ``type`` = WordType.code e.Type
               english = Entry.english e
               status = statusCode status
               learnedNow = rows |> List.exists (fun r -> r.EntryId = e.Id && r.WordLearned)
               text =
                match status with
                | Learned -> "Geleerd"
                | _ when isNew -> "Voor het eerst"
                | _ -> remaining dict st e |})

    json
        {| exercises = count "correct" + count "wrong" + count "shown"
           correct = count "correct"
           learnedWords = rows |> List.filter _.WordLearned |> List.map _.EntryId |> List.distinct |> List.length
           newWords = rows |> List.filter _.NewWord |> List.map _.EntryId |> List.distinct |> List.length
           skipped = count "later"
           minutes =
            match rows with
            | [] -> 0
            | _ -> int ((rows |> List.map _.At |> List.max) - (rows |> List.map _.At |> List.min)) / 60_000
           words = practised |}

/// Flags an exercise (or updates the reason of a flag); the id comes from the app.
let saveFlag (user: User) (id: string) : HttpHandler =
    fun next ctx ->
        task {
            let! req = ctx.BindJsonAsync<FlagRequest>()
            let clip (s: string) (n: int) = if isNull s then "" elif s.Length > n then s.Substring(0, n) else s

            if String.IsNullOrWhiteSpace id || id.Length > 64 then
                return! badRequest "bad id" next ctx
            else
                Db.saveFlag id user.Id (clip req.SessionId 64) (clip req.ItemId 200) (clip req.EntryId 200) (clip req.Exercise 8000) (clip req.Reason 2000) (now ())
                return! json {| ok = true |} next ctx
        }

/// Takes a flag back.
let deleteFlag (user: User) (id: string) : HttpHandler =
    fun next ctx ->
        Db.deleteFlag id user.Id
        json {| ok = true |} next ctx

/// Every flag, newest first, to review the feedback.
let listFlags : HttpHandler =
    fun next ctx ->
        json
            (Db.flags ()
             |> List.map (fun f ->
                 {| id = f.Id
                    userId = f.UserId
                    itemId = f.ItemId
                    exercise = Text.Json.JsonDocument.Parse(f.Exercise).RootElement
                    reason = f.Reason
                    who = f.Who
                    createdAt = DateTimeOffset.FromUnixTimeMilliseconds(f.CreatedAt).ToString("yyyy-MM-dd HH:mm") |}))
            next
            ctx

/// Every form of every word, to find the dictionary word behind a word in a sentence:
/// gekocht -> kopen (voltooid deelwoord), huizen -> huis (meervoud). Built once.
let mutable private formIndex: Collections.Generic.Dictionary<string, Entry * string> option = None

let private formsOf (dict: Dictionary) =
    match formIndex with
    | Some index -> index
    | None ->
        let index = Collections.Generic.Dictionary<string, Entry * string>()

        // Entries come in leervolgorde, so the most common word wins a shared form.
        let add (form: string) (e: Entry) (what: string) =
            let k = form.ToLowerInvariant()
            if not (k.Contains ' ') && not (index.ContainsKey k) then index.[k] <- (e, what)

        for e in dict.Entries do
            e.Plural |> Option.iter (fun p -> add p e "het meervoud")

            for f in e.Forms do
                let what =
                    match f.Key with
                    | "ik" | "jij" | "hij" | "wij" | "jullie" | "zij" -> "de tegenwoordige tijd"
                    | "ik-vt" | "wij-vt" -> "de verleden tijd"
                    | "vd" -> "het voltooid deelwoord"
                    | "gb" -> "de gebiedende wijs"
                    | "vergrotend" -> "de vergrotende trap"
                    | "overtreffend" -> "de overtreffende trap"
                    | _ -> "een verbogen vorm"

                add f.Value e what

        formIndex <- Some index
        index

/// The dictionary word behind a word as it appears in a sentence.
let lookup (dict: Dictionary) : HttpHandler =
    fun next ctx ->
        let w = (ctx.TryGetQueryStringValue "w" |> Option.defaultValue "").Trim().ToLowerInvariant()
        let first (e: Entry) = e.Meanings |> List.tryHead |> Option.map _.English |> Option.defaultValue ""

        let answer (e: Entry) (form: string option) =
            {| lemma = e.Lemma
               ``type`` = WordType.code e.Type
               english = first e
               form = form |> Option.toObj |}

        // A word of its own, or a form of another word: the more common one wins
        // (huizen is a rare verb, but almost always the plural of huis).
        let own = entriesOfLemma dict w |> List.sortBy _.Rank |> List.tryHead

        let asForm =
            match (formsOf dict).TryGetValue w with
            | true, found -> Some found
            | _ -> None

        match own, asForm with
        | Some e, Some(f, what) when f.Rank < e.Rank -> json (answer f (Some(what + " van " + f.Lemma))) next ctx
        | Some e, _ -> json (answer e None) next ctx
        | None, Some(f, what) -> json (answer f (Some(what + " van " + f.Lemma))) next ctx
        | None, None -> notFound "unknown word" next ctx
