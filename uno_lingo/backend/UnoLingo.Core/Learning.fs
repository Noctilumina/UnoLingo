/// Spaced repetition: when an item comes back, when it counts as learned.
module UnoLingo.Core.Learning

open UnoLingo.Core.Dictionary

type Settings =
    { RepsWw: int
      RepsZn: int
      RepsBn: int
      RepsBw: int
      RepsFw: int
      BothDirections: bool
      SkipArticles: bool
      Speaking: bool
      /// Also practise meanings used only outside the Netherlands (Belgium, Suriname).
      Regional: bool
      /// The app's background colour: blauw, mint, room or wit.
      Background: string
      /// Leave out the outlined shapes on the background.
      HideShapes: bool }

module Settings =
    let defaults =
        { RepsWw = 8
          RepsZn = 4
          RepsBn = 5
          RepsBw = 4
          RepsFw = 4
          BothDirections = true
          SkipArticles = true
          Speaking = true
          Regional = false
          Background = "blauw"
          HideShapes = false }

    /// Correct answers an item of this word type needs before it is learned.
    let repsFor (s: Settings) =
        function
        | Ww -> s.RepsWw
        | Zn -> s.RepsZn
        | Bn -> s.RepsBn
        | Bw -> s.RepsBw
        | Fw -> s.RepsFw

    let clamp (s: Settings) =
        let c v = max 1 (min 20 v)

        { s with
            RepsWw = c s.RepsWw
            RepsZn = c s.RepsZn
            RepsBn = c s.RepsBn
            RepsBw = c s.RepsBw
            RepsFw = c s.RepsFw
            Background = (if List.contains s.Background [ "blauw"; "mint"; "room"; "wit" ] then s.Background else "blauw") }

/// Per user, per item.
type Progress =
    { ItemId: string
      Reps: int
      /// Unix milliseconds.
      Due: int64
      Mastered: bool
      Seen: int }

let private minute = 60_000L
let private day = 24L * 60L * minute

/// Wait after the n-th correct answer. Short steps first, so an item returns
/// within the same practice session, then days and weeks.
let interval (reps: int) =
    match reps with
    | 1 -> 2L * minute
    | 2 -> 10L * minute
    | 3 -> day
    | 4 -> 3L * day
    | 5 -> 7L * day
    | 6 -> 14L * day
    | 7 -> 30L * day
    | _ -> 45L * day

/// How long a learned item rests before it pops up once more.
let reviewAfter = 60L * day

let fresh itemId =
    { ItemId = itemId
      Reps = 0
      Due = 0L
      Mastered = false
      Seen = 0 }

// Mastery is earned in points, like a mastery score: Reps holds the points so far and
// the repetitions setting is the number needed. Knowing it straight away counts double;
// a wrong answer costs two, so one lucky hit after many misses is not mastery.

/// Points for a right answer on the very first try.
let firstTryPoints = 2

/// Points a wrong answer costs.
let wrongPenalty = 2

let correct (needed: int) (now: int64) (p: Progress) =
    let reps = p.Reps + (if p.Seen = 0 then firstTryPoints else 1)

    if reps >= needed then
        { p with
            Reps = max reps needed
            Mastered = true
            Due = now + reviewAfter
            Seen = p.Seen + 1 }
    else
        { p with
            Reps = reps
            Due = now + interval reps
            Seen = p.Seen + 1 }

/// A wrong answer costs points (and so steps back to easier exercises and shorter
/// waits) and brings the item back soon.
let wrong (needed: int) (now: int64) (p: Progress) =
    let reps = if p.Mastered then needed else p.Reps

    { p with
        Reps = max 0 (reps - wrongPenalty)
        Mastered = false
        Due = now + 45_000L
        Seen = p.Seen + 1 }

/// "Later": come back after a while, no judgement.
let later (now: int64) (p: Progress) = { p with Due = now + 10L * minute }

/// "Al bekend": counts as learned straight away and rests like a learned item.
let known (needed: int) (now: int64) (p: Progress) =
    { p with
        Reps = max p.Reps needed
        Mastered = true
        Due = now + reviewAfter
        Seen = p.Seen + 1 }

/// "Toon antwoord": not wrong, but the item returns soon.
let shown (now: int64) (p: Progress) =
    { p with
        Due = now + 45_000L
        Seen = p.Seen + 1 }

type WordStatus =
    | New
    | Busy
    | Learned

/// Status of an entry given the user's progress and "al bekend" marks.
let entryStatus (items: Item list) (progress: Map<string, Progress>) (known: bool) =
    if known then
        Learned
    else
        // Only the core counts: extra meanings do not hold a learned word back.
        let core = match items |> List.filter _.Core with [] -> items | xs -> xs
        let states = core |> List.map (fun i -> Map.tryFind i.Id progress)

        if states |> List.forall Option.isNone then New
        elif states |> List.forall (Option.exists _.Mastered) then Learned
        else Busy

let isItemLearned (progress: Map<string, Progress>) (known: bool) (item: Item) =
    known || (Map.tryFind item.Id progress |> Option.exists _.Mastered)

/// Filter for the practice stream.
type Focus =
    | Everything
    | OfType of WordType
    | OfEntry of string
    | OfItem of string

/// Picks the next item: due items first (oldest first), then new items in the
/// leervolgorde, then the item that is due soonest. Avoids repeating `lastItem`.
let rec next
    (dict: Dictionary)
    (settings: Settings)
    (progress: Map<string, Progress>)
    (known: Set<string>)
    (queued: string list)
    (focus: Focus)
    (lastItem: string option)
    (now: int64)
    : Item option =
    let inFocus (i: Item) =
        match focus with
        | Everything -> true
        | OfType t -> i.Entry.Type = t
        | OfEntry id -> i.Entry.Id = id
        | OfItem id -> i.Id = id

    /// A meaning used outside the Netherlands, or any part of a word that only has such meanings.
    let regional (i: Item) =
        match i.Kind with
        | MeaningItem n -> i.Entry.Meanings |> List.tryItem n |> Option.exists (fun m -> m.Region <> "" && m.Region <> "OLD")
        | _ -> not i.Entry.Meanings.IsEmpty && i.Entry.Meanings |> List.forall (fun m -> m.Region <> "" && m.Region <> "OLD")

    /// An archaic or rare meaning that is not the word's main one: only on request.
    let old (i: Item) =
        match i.Kind with
        | MeaningItem n when not i.Core -> i.Entry.Meanings |> List.tryItem n |> Option.exists (fun m -> m.Region = "OLD")
        | _ -> false

    let practisable (i: Item) =
        inFocus i
        && (not (known.Contains i.Entry.Id) || (match focus with
                                                | OfEntry _
                                                | OfItem _ -> true
                                                | _ -> false))
        && not (settings.SkipArticles && i.Entry.Lemma |> fun l -> l = "de" || l = "het" || l = "een" || l = "der" || l = "die" || l = "das" || l = "ein" || l = "eine")
        // Belgian or Surinamese meanings only when asked for, or when this very word is practised.
        && (settings.Regional
            || (match focus with
                | OfEntry _
                | OfItem _ -> true
                | _ -> false)
            || not (regional i))
        && (not (old i)
            || (match focus with
                | OfEntry _
                | OfItem _ -> true
                | _ -> false))

    let candidates = dict.Items |> List.filter practisable
    let notLast (i: Item) = Some i.Id <> lastItem

    let pick (items: Item list) =
        match items |> List.filter notLast with
        | first :: _ -> Some first
        | [] -> List.tryHead items

    let seen, unseen =
        candidates |> List.partition (fun i -> progress.ContainsKey i.Id)

    let due =
        seen
        |> List.filter (fun i -> progress.[i.Id].Due <= now)
        |> List.sortBy (fun i -> progress.[i.Id].Due)

    // Practising one word on request: its open items that are new or due,
    // then back to the normal stream (the word returns when it is due).
    let entryOpen =
        match focus with
        | OfEntry _ ->
            candidates
            |> List.filter (fun i ->
                match Map.tryFind i.Id progress with
                | None -> true
                | Some p -> not p.Mastered && p.Due <= now)
        | _ -> []

    match focus with
    | OfItem _ when not candidates.IsEmpty ->
        // One form or part on request: offer it once, due or not.
        pick candidates
    | OfEntry _ when not entryOpen.IsEmpty -> pick entryOpen
    | OfEntry _
    | OfItem _ -> next dict settings progress known queued Everything lastItem now
    | _ ->
        match pick due with
        | Some i -> Some i
        | None ->
            // An extra meaning starts only once the word itself is learned.
            let ready (i: Item) =
                i.Core
                || entryStatus (dict.ItemsByEntry.TryFind i.Entry.Id |> Option.defaultValue []) progress (known.Contains i.Entry.Id) = Learned

            // Words the user asked to learn next come first, in the order asked.
            let queuedFirst =
                queued
                |> List.tryPick (fun id -> unseen |> List.filter (fun i -> i.Entry.Id = id && i.Core) |> List.filter notLast |> List.tryHead)

            match queuedFirst |> Option.orElse (unseen |> Seq.filter ready |> Seq.filter notLast |> Seq.tryHead) |> Option.orElse (unseen |> Seq.filter ready |> Seq.tryHead) with
            | Some i -> Some i
            | None ->
                seen
                |> List.filter (fun i -> not progress.[i.Id].Mastered)
                |> List.sortBy (fun i -> progress.[i.Id].Due)
                |> pick
