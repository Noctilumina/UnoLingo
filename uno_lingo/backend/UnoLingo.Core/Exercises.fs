/// Turns an item into an exercise, and checks answers.
module UnoLingo.Core.Exercises

open System
open System.Text.RegularExpressions
open UnoLingo.Core.Dictionary
open UnoLingo.Core.Learning

type ExerciseKind =
    | Choice
    | Sentence // which meaning is meant in this sentence
    | Letters
    | Typing
    | Speaking
    /// A Dutch sentence with a gap: which word fits? For functiewoorden.
    | Gap
    /// A whole tense: a field per row of persons.
    | Table

module ExerciseKind =
    let code =
        function
        | Choice -> "choice"
        | Sentence -> "sentence"
        | Letters -> "letters"
        | Typing -> "typing"
        | Speaking -> "speaking"
        | Gap -> "gap"
        | Table -> "table"

/// What is asked: decides which answer is right.
type Direction =
    | EnToNl
    | NlToEn
    | AskArticle
    | AskPlural
    | AskForm
    | SpeakSentence
    | AskTense

module Direction =
    let code =
        function
        | EnToNl -> "en-nl"
        | NlToEn -> "nl-en"
        | AskArticle -> "article"
        | AskPlural -> "plural"
        | AskForm -> "form"
        | SpeakSentence -> "speak"
        | AskTense -> "tense"

    let tryParse =
        function
        | "en-nl" -> Some EnToNl
        | "nl-en" -> Some NlToEn
        | "article" -> Some AskArticle
        | "plural" -> Some AskPlural
        | "form" -> Some AskForm
        | "speak" -> Some SpeakSentence
        | "tense" -> Some AskTense
        | _ -> None

type Exercise =
    { Kind: ExerciseKind
      Direction: Direction
      Item: Item
      /// Chip above the question, e.g. "Werkwoord · verleden tijd".
      Chip: string
      Instruction: string
      Question: string
      /// Sentence with ___ for a blank or [[word]] for a highlighted word.
      Sentence: string option
      Translation: string option
      Options: string list
      LetterCount: int option
      /// Table: who each row is for ("wij · jullie · zij").
      Rows: string list
      Answer: string
      RepsDone: int
      RepsTotal: int }

let private shuffle (seed: int) (xs: 'a list) =
    let rnd = Random seed
    xs |> List.map (fun x -> rnd.Next(), x) |> List.sortBy fst |> List.map snd

let private seedOf (item: Item) (reps: int) (now: int64) =
    hash (item.Id, reps, now / 60_000L)

let private wordPattern (word: string) =
    Regex(@"(?<![\p{L}'])" + Regex.Escape word + @"(?![\p{L}'])", RegexOptions.IgnoreCase)

/// Replaces the word in the sentence with ___ (None if it doesn't occur).
let private blankOut (sentence: string) (word: string) =
    let re = wordPattern word

    if String.IsNullOrWhiteSpace sentence || not (re.IsMatch sentence) then
        None
    else
        Some(re.Replace(sentence, "___", 1))

let private highlight (sentence: string) (word: string) =
    let re = wordPattern word

    if re.IsMatch sentence then
        Some(re.Replace(sentence, (fun (m: Match) -> "[[" + m.Value + "]]"), 1))
    else
        None

/// The first, most common translation: "car, automobile" -> "car".
let private shortGloss (gloss: string) =
    gloss.Split([| ','; ';' |]).[0].Trim()

/// The English example with the translated word marked: "The [[car]] broke down."
let private markEnglish (sentence: string) (gloss: string) =
    if String.IsNullOrWhiteSpace sentence then
        None
    else
        let key = if gloss.StartsWith "to " then gloss.Substring 3 else gloss
        // The whole gloss, else its words, longest first: "domestic cat" finds "cat".
        let words = key.Split(' ', StringSplitOptions.RemoveEmptyEntries) |> Array.filter (fun w -> w.Length > 2) |> Array.sortByDescending _.Length

        Seq.append [ key ] words
        |> Seq.tryPick (highlight sentence)
        |> Option.orElse (Some sentence)

/// What is asked and checked of a meaning: its short answer, else the gloss.
let private ans (m: Meaning) = if m.Short <> "" then m.Short else m.English

let private meaningOf (item: Item) =
    match item.Kind with
    | MeaningItem i -> item.Entry.Meanings |> List.tryItem i
    // Forms, article and plural: the word's main meaning.
    | _ -> item.Entry.Meanings |> List.tryItem (mainMeaning item.Entry)
    |> Option.defaultValue
        { English = ""
          ExampleNl = ""
          ExampleEn = ""
          Region = ""
          Rank = 1
          PanelNl = ""
          PanelEn = ""
          Short = "" }

let private formOf (item: Item) =
    match item.Kind with
    | FormItem key -> item.Entry.Forms |> List.tryFind (fun f -> f.Key = key)
    | _ -> None

/// Neighbours in the leervolgorde of the same word type, for wrong options.
let private neighbours (dict: Dictionary) (entry: Entry) =
    let all = dict.ByType.TryFind entry.Type |> Option.defaultValue [||]
    let at = all |> Array.tryFindIndex (fun e -> e.Id = entry.Id) |> Option.defaultValue 0
    let window = all.[max 0 (at - 40) .. min (all.Length - 1) (at + 40)]

    window
    |> Array.filter (fun e -> e.Lemma <> entry.Lemma && Entry.english e <> Entry.english entry)
    |> Array.sortBy (fun e -> abs (e.Rank - entry.Rank))
    |> List.ofArray

let private choices (seed: int) (correct: string) (wrong: string list) =
    let distinct = wrong |> List.distinct |> List.filter (fun w -> w <> correct) |> List.truncate 3
    shuffle seed (correct :: distinct)

/// The parts of a gloss ("to have, to possess" -> to have, to possess), lower case.
let private glossParts (g: string) =
    g.Split([| ','; ';' |], StringSplitOptions.RemoveEmptyEntries)
    |> Array.map (fun p -> p.Trim().ToLowerInvariant())
    |> Set.ofArray

/// Wrong options that look like the right one: of the candidates, the ones closest in
/// length, with a little variety so the same three don't always come back.
let private alike (seed: int) (correct: string) (candidates: string list) =
    let parts = glossParts correct

    candidates
    |> List.distinct
    |> List.filter (fun c -> c <> correct && Set.intersect (glossParts c) parts |> Set.isEmpty)
    |> List.sortBy (fun c -> abs (c.Length - correct.Length))
    |> List.truncate 6
    |> shuffle seed

/// Of a word's meanings, the one closest in length to the target.
let private nearestMeaning (target: string) (e: Entry) =
    e.Meanings |> List.map ans |> List.minBy (fun g -> abs (g.Length - target.Length))

/// German: das Haus, the article and the plural article "die".
let private german (e: Entry) = e.Id.StartsWith "de:"

/// "die" for German plurals, "de" for Dutch ones.
let private pluralArticle (e: Entry) = if german e then "die" else "de"

/// Haus -> Häuser: a, o, u and au get their umlaut.
let private umlaut (w: string) =
    let i = w.LastIndexOfAny [| 'a'; 'o'; 'u' |]
    if i < 0 then w
    elif i > 0 && w.[i] = 'u' && w.[i - 1] = 'a' then w.Substring(0, i - 1) + "äu" + w.Substring(i + 1)
    else w.Substring(0, i) + string (match w.[i] with 'a' -> 'ä' | 'o' -> 'ö' | _ -> 'ü') + w.Substring(i + 1)

let private pluralGuesses (e: Entry) =
    let lemma = e.Lemma
    if german e then
        [ lemma + "e"; lemma + "en"; lemma + "n"; lemma + "s"; lemma + "er"; umlaut lemma + "e"; umlaut lemma + "er" ]
    else
        [ lemma + "en"; lemma + "s"; lemma + "'s"; lemma + "e"; lemma + "eren" ]

/// A meaning that describes a use instead of translating it ("used to form the passive voice"):
/// nobody can type that, so it is only asked as a choice.
let descriptive (english: string) =
    Regex.IsMatch(english, @"^(used |\(|indicates|denotes|expresses|introduces|forms |marks |modal particle)", RegexOptions.IgnoreCase)
    || english.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length > 7

/// What a form question asks, in words: the word itself is the big question below it.
/// **…** is shown bold.
let formInstruction (form: Form) =
    match form.Key with
    | "ik" | "jij" | "hij" | "wij" | "jullie" | "zij" | "ik-vt" | "wij-vt"
    | "ich" | "du" | "er" | "wir" | "ihr" | "sie-mv" | "ich-vt" | "du-vt" | "wir-vt" | "ihr-vt" ->
        let person =
            match form.Key with
            | "hij" -> "hij/zij-vorm"
            | "zij" -> "zij-vorm (meervoud)"
            | "er" -> "er/sie/es-vorm"
            | "sie-mv" -> "sie-vorm (meervoud)"
            | k -> k.Replace("-vt", "") + "-vorm"

        let tense = if form.Key.EndsWith "-vt" then "verleden tijd" else "tegenwoordige tijd"
        "Vervoeg dit woord in de **" + person + "** in de **" + tense + "**."
    // German: with its auxiliary, "er ist ___" (gehen) or "er hat ___" (machen).
    | "vd" when form.Prompt.Contains "___" -> "Geef het **voltooid deelwoord**: **" + form.Prompt.Replace("voltooid deelwoord: ", "") + "**."
    | "vd" -> "Geef het **voltooid deelwoord** van dit woord."
    | "gb" -> "Geef de **gebiedende wijs** van dit woord."
    | "verbogen" -> "Welke vorm van dit woord past in **het ___ huis**?"
    | "vergrotend" -> "Geef de **vergrotende trap** van dit woord."
    | "overtreffend" -> "Geef de **overtreffende trap** van dit woord."
    | _ -> "Vervoeg dit woord: **" + form.Prompt + "**."

/// The expected answer for an item asked in a direction.
let expected (item: Item) (direction: Direction) =
    let e = item.Entry
    let m = meaningOf item

    match direction with
    | EnToNl -> Entry.display e
    | NlToEn -> (ans m)
    | AskArticle -> e.Article |> Option.defaultValue ""
    | AskPlural -> e.Plural |> Option.defaultValue ""
    | AskForm -> formOf item |> Option.map _.Value |> Option.defaultValue ""
    | SpeakSentence -> if m.ExampleNl <> "" then m.ExampleNl else Entry.display e
    // One form per row, a line each.
    | AskTense ->
        match item.Kind with
        | FormItem k when (tenseOfKey k).IsSome -> tenseRows e (tenseOfKey k).Value |> List.map _.Value |> String.concat "\n"
        | _ -> ""

/// Builds the exercise for an item at the user's current repetition count.
let create (dict: Dictionary) (settings: Settings) (reps: int) (now: int64) (item: Item) : Exercise =
    let e = item.Entry
    let langWord = if german e then "Duitse" else "Nederlandse"
    let m = meaningOf item
    let seed = seedOf item reps now
    let total = Settings.repsFor settings e.Type
    let typeLabel =
        match e.Type, e.WordClass with
        // "Functiewoord · voegwoord"
        | Fw, Some c -> WordType.label e.Type + " · " + c
        | _ -> WordType.label e.Type
    let ambiguous = (entriesOfLemma dict e.Lemma).Length > 1

    let blank =
        { Kind = Choice
          Direction = EnToNl
          Item = item
          Chip = typeLabel
          Instruction = ""
          Question = ""
          Sentence = None
          Translation = None
          Options = []
          LetterCount = None
          Rows = []
          Answer = ""
          RepsDone = min reps total
          RepsTotal = total }

    let withAnswer ex =
        { ex with Answer = expected item ex.Direction }

    match item.Kind with
    | ArticleItem ->
        withAnswer
            { blank with
                Direction = AskArticle
                Chip = typeLabel + " · lidwoord"
                Instruction = "Kies het juiste lidwoord."
                Question = "___ " + e.Lemma
                Options = (if german e then [ "der"; "die"; "das" ] else [ "de"; "het" ]) }

    | PluralItem ->
        let pl = e.Plural |> Option.defaultValue ""

        if reps = 0 then
            withAnswer
                { blank with
                    Direction = AskPlural
                    Chip = typeLabel + " · meervoud"
                    Instruction = "Wat is het meervoud?"
                    Question = Entry.display e
                    Options = choices seed pl (pluralGuesses e |> shuffle seed) }
        else
            withAnswer
                { blank with
                    Kind = Typing
                    Direction = AskPlural
                    Chip = typeLabel + " · meervoud"
                    Instruction = "Wat is het meervoud?"
                    Question = Entry.display e
                    Sentence = Some(if german e then "zwei ___" else "twee ___")
                    Translation = Some (ans m) }

    | FormItem k when (tenseOfKey k).IsSome ->
        let t = (tenseOfKey k).Value
        let rows = tenseRows e t

        withAnswer
            { blank with
                Kind = Table
                Direction = AskTense
                Chip = typeLabel + " · " + tenseName t
                Instruction = "Vul de **" + tenseName t + "** in. Personen met dezelfde vorm staan samen."
                Question = e.Lemma
                Translation = Some (ans m)
                Rows = rows |> List.map _.Persons }

    | FormItem _ ->
        let form = (formOf item).Value
        let chip =
            typeLabel + " · "
            + (match form.Key with
               | "vd" -> "voltooid deelwoord"
               | "gb" -> "gebiedende wijs"
               | _ -> form.Group.ToLowerInvariant())
        let instruction = formInstruction form

        let others =
            e.Forms |> List.map _.Value |> List.filter (fun v -> v <> form.Value)

        let typed kind =
            withAnswer
                { blank with
                    Kind = kind
                    Direction = AskForm
                    Chip = chip
                    Instruction = instruction
                    Question = e.Lemma
                    Translation = Some (ans m)
                    LetterCount = (if kind = Letters then Some form.Value.Length else None) }

        if reps = 0 then
            withAnswer
                { blank with
                    Direction = AskForm
                    Chip = chip
                    Instruction = instruction
                    Question = e.Lemma
                    Translation = Some (ans m)
                    Options = choices seed form.Value (shuffle seed others) }
        elif reps = 1 && not (form.Value.Contains ' ') then
            typed Letters
        else
            typed Typing

    | MeaningItem _ ->
        let nb = neighbours dict e
        let nlOptions = nb |> List.map Entry.display |> alike seed (Entry.display e)
        // One meaning per word, never all of them joined: they must look like the answer.
        let ownMeanings = e.Meanings |> List.map ans

        let enOptions =
            nb
            |> List.map (nearestMeaning (ans m))
            |> List.filter (fun g -> not (List.contains g ownMeanings))
            |> alike seed (ans m)

        let choiceEnNl () =
            withAnswer
                { blank with
                    Direction = EnToNl
                    Instruction = "Wat is het " + langWord + " woord voor"
                    // Only the first, most common translation; the sentence shows which meaning.
                    Question = shortGloss (ans m)
                    Sentence = markEnglish m.ExampleEn (shortGloss (ans m))
                    Options = choices seed (Entry.display e) nlOptions }

        let choiceNlEn () =
            withAnswer
                { blank with
                    Direction = NlToEn
                    Instruction = "Wat betekent dit?"
                    Question = Entry.display e
                    Options = choices seed (ans m) enOptions }

        let letters () =
            withAnswer
                { blank with
                    Kind = Letters
                    Direction = EnToNl
                    Instruction = "Vul het " + langWord + " woord in."
                    Question = (ans m)
                    Sentence = blankOut m.ExampleNl e.Lemma
                    LetterCount = Some e.Lemma.Length }
            |> fun ex -> { ex with Answer = e.Lemma }

        let typingEnNl () =
            withAnswer
                { blank with
                    Kind = Typing
                    Direction = EnToNl
                    Instruction = "Typ het " + langWord + " woord."
                    Question = (ans m)
                    Sentence = blankOut m.ExampleNl e.Lemma }

        let typingNlEn () =
            // A description ("used to form the passive") can't be typed: choose it instead.
            if descriptive (ans m) then
                choiceNlEn ()
            elif m.ExampleNl <> "" then
                // The word marked in its sentence, in whatever form it has there.
                let marked =
                    (e.Lemma :: (e.Forms |> List.map _.Value))
                    |> List.tryPick (highlight m.ExampleNl)
                    |> Option.defaultValue m.ExampleNl

                withAnswer
                    { blank with
                        Kind = Typing
                        Direction = NlToEn
                        Instruction = "Wat betekent **" + e.Lemma + "** in deze zin? Typ de Engelse betekenis van dit woord."
                        Question = Entry.display e
                        Sentence = Some marked }
            else
                withAnswer
                    { blank with
                        Kind = Typing
                        Direction = NlToEn
                        Instruction = "Typ de Engelse betekenis."
                        Question = Entry.display e }

        let sentence () =
            let others =
                // The word's other meanings are the real question here.
                (ownMeanings |> List.filter (fun g -> g <> (ans m)))
                @ (entriesOfLemma dict e.Lemma
                   |> List.filter (fun x -> x.Id <> e.Id)
                   |> List.map (nearestMeaning (ans m)))

            withAnswer
                { blank with
                    Kind = Sentence
                    Direction = NlToEn
                    Chip = "Woord met meerdere betekenissen"
                    Instruction = "Wat betekent " + e.Lemma + " in deze zin?"
                    Question = e.Lemma
                    Sentence = highlight m.ExampleNl e.Lemma
                    Options = choices seed (ans m) (others @ enOptions) }

        let speaking () =
            withAnswer
                { blank with
                    Kind = Speaking
                    Direction = SpeakSentence
                    Chip = typeLabel + " · spreken"
                    Instruction = (if german e then "Zeg dit in het Duits." else "Zeg dit in het Nederlands.")
                    Question = (if m.ExampleEn <> "" then m.ExampleEn else (ans m)) }

        // Functiewoorden live in sentences: which one fits the gap? The other options are
        // words of the same kind (voegwoorden for omdat), so the sentence decides.
        let gap () =
            let sameClass =
                dict.ByType.TryFind Fw
                |> Option.defaultValue [||]
                |> Array.filter (fun x -> x.Lemma <> e.Lemma && x.WordClass = e.WordClass)
                |> List.ofArray
                |> shuffle seed
                |> List.map Entry.display

            withAnswer
                { blank with
                    Kind = Gap
                    Direction = EnToNl
                    Instruction = "Welk woord past in de zin?"
                    Question = e.Lemma
                    Sentence = blankOut m.ExampleNl e.Lemma
                    Translation = (if m.ExampleEn <> "" then Some m.ExampleEn else None)
                    Options = choices seed (Entry.display e) (sameClass @ nlOptions) }

        let canHighlight = ambiguous && (highlight m.ExampleNl e.Lemma).IsSome
        let canGap = e.Type = Fw && (blankOut m.ExampleNl e.Lemma).IsSome

        match reps with
        | 0 -> choiceEnNl ()
        | r when canGap && (r % 2 = 1 || not settings.BothDirections) -> gap ()
        | r when canGap && r % 4 = 2 -> choiceNlEn ()
        | _ when canGap -> typingEnNl ()
        | 1 when canHighlight -> sentence ()
        | 1 when settings.BothDirections -> choiceNlEn ()
        | 1
        | 2 -> letters ()
        | r when settings.Speaking && r % 3 = 0 -> speaking ()
        | r when settings.BothDirections && r % 2 = 1 -> typingNlEn ()
        | _ -> typingEnNl ()

// ---------------------------------------------------------------- checking

let normalize (s: string) =
    let s = (if isNull s then "" else s).Trim().ToLowerInvariant().Replace('’', '\'').Replace('‘', '\'')
    let s = Regex.Replace(s, @"\s+", " ")
    s.TrimEnd('.', '!', '?', ',', ';').Trim()

let private alternatives (english: string) =
    // "to leave or depart (on a trip)": to leave, depart, and the whole.
    let plain = Regex.Replace(english, @"\([^)]*\)", " ")

    plain.Split([| ','; ';' |], StringSplitOptions.RemoveEmptyEntries)
    |> Array.collect (fun a ->
        let parts = a.Split([| " or " |], StringSplitOptions.RemoveEmptyEntries)
        // "to leave or depart": "depart" means "to depart".
        let lead = if a.Trim().StartsWith "to " then "to " else ""
        Array.append [| a |] (parts |> Array.mapi (fun i p -> if i > 0 && not (p.Trim().StartsWith "to ") then lead + p.Trim() else p)))
    |> Array.map normalize
    |> Array.filter (fun a -> a <> "")
    |> Array.collect (fun a ->
        let stripped =
            [ "to "; "the "; "a "; "an " ]
            |> List.fold (fun (x: string) p -> if x.StartsWith p then x.Substring p.Length else x) a

        [| a; stripped |])
    |> Array.distinct
    |> List.ofArray

/// Every answer that counts as right.
let accepted (item: Item) (direction: Direction) : string list =
    let e = item.Entry
    let exp = expected item direction
    let alt key = e.AltForms |> List.filter (fun (k, _) -> k = key) |> List.map snd

    match direction with
    | EnToNl ->
        [ e.Lemma; Entry.display e ]
        // Both articles are real Dutch: "de raam" is right too.
        @ (e.AltArticle |> Option.map (fun alt -> alt + " " + e.Lemma) |> Option.toList)
        // Recalling the word is what counts, not its form: in "Morgen ___ ze weer"
        // both gaan and gaat fit, so every form of the word is right.
        @ (e.Forms |> List.map _.Value)
        @ (e.Plural |> Option.toList)
        @ (e.AltForms |> List.map snd)
    // The whole meaning as shown, each part of it, and any other meaning of the word:
    // recalling what the word means is what counts.
    | NlToEn -> exp :: alternatives exp @ (e.Meanings |> List.collect (fun x -> alternatives x.English @ alternatives (ans x)))
    | AskArticle -> exp :: (e.AltArticle |> Option.toList)
    // Both plurals of a word on -e are right: ordes and orden.
    | AskPlural ->
        let a = pluralArticle e
        [ exp; a + " " + exp ] @ (alt "pl" |> List.collect (fun p -> [ p; a + " " + p ]))
    | AskForm ->
        let key = match item.Kind with | FormItem k -> k | _ -> ""
        // A second correct form (vraagde next to vroeg) counts too.
        let values = normalize exp :: (alt key |> List.map normalize)

        match item.Kind with
        | FormItem "vd" ->
            // A participle may come with its auxiliary: "gelopen", "heb gelopen", "ik ben gegaan".
            values
            |> List.collect (fun value -> value :: ([ "heb"; "ben"; "ik heb"; "ik ben"; "hebben"; "zijn"; "hat"; "ist"; "er hat"; "er ist"; "habe"; "bin"; "ich habe"; "ich bin" ] |> List.map (fun aux -> aux + " " + value)))
        | _ -> values
    | SpeakSentence -> [ exp ]
    | AskTense -> [ exp ]
    |> List.map normalize
    |> List.distinct

/// Edit distance, for a typo in a typed English answer.
let private distance (a: string) (b: string) =
    let d = Array2D.init (a.Length + 1) (b.Length + 1) (fun i j -> if i = 0 then j elif j = 0 then i else 0)

    for i in 1 .. a.Length do
        for j in 1 .. b.Length do
            let cost = if a.[i - 1] = b.[j - 1] then 0 else 1
            d.[i, j] <- min (min (d.[i - 1, j] + 1) (d.[i, j - 1] + 1)) (d.[i - 1, j - 1] + cost)

    d.[a.Length, b.Length]

/// Per row of a tense card: right or not. The answer has a line per row.
let tableResults (item: Item) (answer: string) : bool list =
    match item.Kind with
    | FormItem k when (tenseOfKey k).IsSome ->
        let t = (tenseOfKey k).Value
        let given = (if isNull answer then "" else answer).Split('\n')
        let alt key = item.Entry.AltForms |> List.filter (fun (k, _) -> k = key) |> List.map snd

        tenseRows item.Entry t
        |> List.mapi (fun i row ->
            let g = if i < given.Length then normalize given.[i] else ""
            let ok = row.Value :: (row.Keys |> List.collect alt) |> List.map normalize
            g <> "" && List.contains g ok)
    | _ -> []

let isCorrect (item: Item) (direction: Direction) (answer: string) =
    let given = normalize answer

    match direction with
    | AskTense ->
        let rows = tableResults item answer
        not rows.IsEmpty && List.forall id rows
    // English: one typo in a longer word is fine ("necesary").
    | NlToEn ->
        given <> ""
        && (accepted item direction
            |> List.exists (fun a -> a = given || (given.Length >= 5 && a.Length >= 5 && distance a given <= 1)))
    | _ -> given <> "" && (accepted item direction |> List.contains given)

/// A right English answer that belongs to another meaning of the word: that meaning.
let otherMeaning (item: Item) (answer: string) =
    let given = normalize answer
    let m = meaningOf item

    if given = "" || (alternatives (ans m) @ alternatives m.English) |> List.contains given || normalize (ans m) = given then
        None
    else
        item.Entry.Meanings
        |> List.tryFind (fun x -> x.English <> m.English && ans x <> ans m && (alternatives x.English @ alternatives (ans x)) |> List.contains given)
        |> Option.map ans

/// One line of context shown under the right answer.
let note (item: Item) =
    let e = item.Entry
    // The short answers, each once: "to be" rather than three long glosses.
    let english =
        e.Meanings |> List.filter (fun m -> m.Region <> "OLD") |> List.map ans |> List.distinct
        |> fun xs -> if xs.IsEmpty then Entry.english e else String.concat "; " xs

    match e.Type with
    | Zn ->
        [ Some(Entry.displayBoth e)
          e.Plural |> Option.map (fun p -> pluralArticle e + " " + p)
          Some english ]
        |> List.choose id
        |> String.concat " · "
    | Ww ->
        let f key =
            e.Forms |> List.tryFind (fun x -> x.Key = key) |> Option.map _.Value

        let summary =
            if german e then
                [ f "ich-vt" |> Option.map (fun v -> "ich " + v)
                  f "vd" |> Option.map (fun v -> (match e.Forms |> List.tryFind (fun x -> x.Key = "vd") with Some x -> x.Person + " " | None -> "") + v) ]
            else
                [ f "ik-vt" |> Option.map (fun v -> "ik " + v)
                  f "wij-vt" |> Option.map (fun v -> "wij " + v)
                  f "vd" ]
            |> List.choose id
            |> String.concat ", "

        if summary = "" then
            e.Lemma + " · " + english
        else
            e.Lemma + " · " + english + " · " + summary
    | Bn -> (e.Lemma :: (e.Forms |> List.map _.Value)) @ [ english ] |> String.concat " · "
    | Bw -> e.Lemma + " · " + english
    | Fw -> [ Some e.Lemma; e.WordClass; Some english ] |> List.choose id |> String.concat " · "
