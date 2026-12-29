/// Words, their meanings and forms, and the items that get practised.
module UnoLingo.Core.Dictionary

open System
open System.Text.Json

type WordType =
    | Ww // werkwoord
    | Zn // zelfstandig naamwoord
    | Bn // bijvoeglijk naamwoord
    | Bw // bijwoord
    | Fw // functiewoord: voornaamwoord, voorzetsel, voegwoord, telwoord, tussenwerpsel

module WordType =
    let code =
        function
        | Ww -> "ww"
        | Zn -> "zn"
        | Bn -> "bn"
        | Bw -> "bw"
        | Fw -> "fw"

    let tryParse =
        function
        | "ww" -> Some Ww
        | "zn" -> Some Zn
        | "bn" -> Some Bn
        | "bw" -> Some Bw
        | "fw" -> Some Fw
        | _ -> None

    /// Singular Dutch name, as shown on labels.
    let label =
        function
        | Ww -> "Werkwoord"
        | Zn -> "Zelfstandig naamwoord"
        | Bn -> "Bijvoeglijk naamwoord"
        | Bw -> "Bijwoord"
        | Fw -> "Functiewoord"

    let all = [ Ww; Zn; Bn; Bw; Fw ]

type Meaning =
    { English: string
      ExampleNl: string
      ExampleEn: string
      /// Country where this meaning is used, when not the Netherlands: "BE", "SR"; "OLD" for
      /// archaic or rare meanings; empty otherwise.
      Region: string
      /// How common this meaning is among the word's meanings: 1 = most common.
      Rank: int
      /// A second sentence, shown after answering so it does not give the exercise away.
      PanelNl: string
      PanelEn: string
      /// The answer asked and checked: one or two plain words ("to work"). Empty: the gloss is
      /// short enough itself. The gloss stays as the explanation on the word page.
      Short: string }

/// One inflected form, e.g. "wij · Verleden tijd → liepen".
type Form =
    { Key: string
      Group: string
      Person: string
      Value: string
      /// Question shown when this form is practised.
      Prompt: string }

/// A dictionary entry: one lemma in one word type.
type Entry =
    { Id: string
      Lemma: string
      Type: WordType
      Article: string option
      /// A second article that is also correct (regional): de raam next to het raam.
      AltArticle: string option
      Plural: string option
      Meanings: Meaning list
      Forms: Form list
      Pronunciation: string option
      Etymology: string option
      /// Position in the leervolgorde (0 = most common).
      Rank: int
      /// Other words in the dictionary: same meaning, opposite, related.
      Synonyms: string list
      Antonyms: string list
      Related: string list
      /// Other correct forms by form key ("pl", "ik-vt", "vd"): orden next to ordes.
      AltForms: (string * string) list
      /// For a functiewoord its class: voornaamwoord, voorzetsel, voegwoord, telwoord,
      /// tussenwerpsel or voornaamwoordelijk bijwoord.
      WordClass: string option }

module Entry =
    /// "het huis" for nouns, the lemma otherwise.
    let display (e: Entry) =
        match e.Article with
        | Some a -> a + " " + e.Lemma
        | None -> e.Lemma

    /// "het raam (ook: de raam)" when both articles are correct.
    let displayBoth (e: Entry) =
        match e.AltArticle with
        | Some alt -> display e + " (ook: " + alt + " " + e.Lemma + ")"
        | None -> display e

    let english (e: Entry) =
        e.Meanings |> List.map _.English |> String.concat "; "

/// The tense a person form belongs to: "tt" or "vt"; None for the participle, imperative and adjective forms.
let tenseOfKey (key: string) =
    match key with
    | "ik" | "jij" | "hij" | "wij" | "jullie" | "zij" | "ich" | "du" | "er" | "wir" | "ihr" -> Some "tt"
    | "ik-vt" | "wij-vt" | "ich-vt" | "du-vt" | "wir-vt" | "ihr-vt" -> Some "vt"
    | _ -> None

let tenseName =
    function
    | "vt" -> "verleden tijd"
    | _ -> "tegenwoordige tijd"

/// The persons a form is said with. Dutch has one past form for ik, jij and hij, and one for
/// wij, jullie and zij; German sie (plural) and Sie go with wir, and ich with er in the past.
let private personsOf (key: string) =
    match key with
    | "hij" -> [ "hij/zij" ]
    | "ik-vt" -> [ "ik"; "jij"; "hij/zij" ]
    | "wij-vt" -> [ "wij"; "jullie"; "zij" ]
    | "er" -> [ "er/sie/es" ]
    | "wir" | "wir-vt" -> [ "wir"; "sie"; "Sie" ]
    | "ich-vt" -> [ "ich"; "er/sie/es" ]
    | k -> [ k.Replace("-vt", "") ]

/// A row of a tense card: who says it, which form keys it stands for, and the form.
type TenseRow =
    { Persons: string
      Keys: string list
      Value: string }

/// The rows of a tense, in the usual order; persons with the same form share one row.
let tenseRows (e: Entry) (tense: string) : TenseRow list =
    e.Forms
    |> List.filter (fun f -> tenseOfKey f.Key = Some tense)
    |> List.groupBy _.Value
    |> List.map (fun (value, fs) ->
        { Persons = fs |> List.collect (fun f -> personsOf f.Key) |> List.distinct |> String.concat " · "
          Keys = fs |> List.map _.Key
          Value = value })

/// What exactly gets repeated.
type ItemKind =
    | MeaningItem of index: int
    | ArticleItem
    | PluralItem
    /// A form; for a verb's persons, a row of its tense card (the row's first key), asked as
    /// the whole tense but scored on its own.
    | FormItem of key: string

type Item =
    { Id: string
      Entry: Entry
      Kind: ItemKind
      /// Short Dutch name shown in lists ("lidwoord", "wij liepen").
      Label: string
      /// Leervolgorde of new items: a word's later items are spread out
      /// between other words instead of all coming at once.
      Order: int
      /// Part of learning the word: its main meaning, article, plural and forms.
      /// Other meanings are taught later, as exercises of their own.
      Core: bool }

let private item (e: Entry) kind label =
    let suffix =
        match kind with
        | MeaningItem i -> sprintf "m%d" i
        | ArticleItem -> "lidwoord"
        | PluralItem -> "meervoud"
        | FormItem key -> "f-" + key

    { Id = e.Id + ":" + suffix
      Entry = e
      Kind = kind
      Label = label
      Order = 0
      Core = true }

/// The meaning a word is taught with: the first one used in the Netherlands.
let mainMeaning (e: Entry) =
    let byRank = e.Meanings |> List.indexed |> List.sortBy (fun (i, m) -> m.Rank, i)

    byRank
    |> List.tryFind (fun (_, m) -> m.Region = "")
    |> Option.orElse (byRank |> List.tryFind (fun (_, m) -> m.Region <> "OLD"))
    |> Option.orElse (List.tryHead byRank)
    |> Option.map fst
    |> Option.defaultValue 0

/// New items of a later meaning wait this long, in Order units (10 per word):
/// the second meaning about 1,500 words after the word itself, the third 3,000.
let extraMeaningGap = 15_000

/// All practisable items of an entry, in the order they are introduced.
let itemsOf (e: Entry) : Item list =
    let main = mainMeaning e

    let extras =
        e.Meanings
        |> List.indexed
        |> List.filter (fun (i, _) -> i <> main)
        // Later meanings in order of how common they are.
        |> List.sortBy (fun (i, m) -> m.Rank, i)
        |> List.mapi (fun k (i, m) ->
            { item e (MeaningItem i) ("betekenis: " + m.English) with
                Core = false
                Order = e.Rank * 10 + (k + 1) * extraMeaningGap })

    [ yield! e.Meanings |> List.tryItem main |> Option.map (fun m -> item e (MeaningItem main) ("betekenis: " + m.English)) |> Option.toList
      if e.Type = Zn && e.Article.IsSome then
          yield item e ArticleItem "lidwoord"
      if e.Type = Zn && e.Plural.IsSome then
          yield item e PluralItem "meervoud"
      // Verbs: one card per tense for the persons, the other forms (participle, imperative) apart.
      for t in [ "tt"; "vt" ] do
          for row in tenseRows e t do
              yield item e (FormItem row.Keys.Head) (row.Persons + " " + row.Value)
      yield! e.Forms |> List.filter (fun f -> tenseOfKey f.Key |> Option.isNone) |> List.map (fun f -> item e (FormItem f.Key) ((f.Person + " " + f.Value).Trim())) ]
    |> List.mapi (fun idx i -> { i with Order = e.Rank * 10 + idx * 40 })
    |> fun core -> core @ extras

type Dictionary =
    { /// The language taught: "nl" or "de".
      Lang: string
      Entries: Entry list
      ById: Map<string, Entry>
      Items: Item list
      ItemById: Map<string, Item>
      ItemsByEntry: Map<string, Item list>
      ByLemma: Map<string, Entry list>
      /// Entries per word type, in leervolgorde.
      ByType: Map<WordType, Entry array>
      /// A recording per word or form (lowercase): its path on Wikimedia Commons.
      Audio: Map<string, string> }

let private verbForms (f: string array) =
    let present = "Tegenwoordige tijd"
    let past = "Verleden tijd"
    let other = "Overig"

    let mk key group person value prompt =
        { Key = key
          Group = group
          Person = person
          Value = value
          Prompt = prompt }

    [ mk "ik" present "ik" f.[0] "ik · tegenwoordige tijd"
      mk "jij" present "jij" f.[1] "jij · tegenwoordige tijd"
      mk "hij" present "hij/zij" f.[2] "hij/zij · tegenwoordige tijd"
      mk "wij" present "wij" f.[3] "wij · tegenwoordige tijd"
      mk "jullie" present "jullie" f.[3] "jullie · tegenwoordige tijd"
      mk "zij" present "zij" f.[3] "zij (meervoud) · tegenwoordige tijd"
      mk "ik-vt" past "ik" f.[4] "ik · verleden tijd"
      mk "wij-vt" past "wij" f.[5] "wij · verleden tijd"
      mk "vd" other "voltooid" f.[6] "voltooid deelwoord"
      mk "gb" other "gebiedend" f.[7] "gebiedende wijs" ]
    // Wiktionary does not list every form for every verb.
    |> List.filter (fun form -> not (String.IsNullOrWhiteSpace form.Value))

/// German: ich, du, er/sie/es, wir, ihr; Präteritum ich, du, wir, ihr; Partizip II (with its
/// auxiliary, sein or haben); imperative. sie (plural) is the wir form and is not asked apart.
let private germanVerbForms (f: string array) =
    let present = "Tegenwoordige tijd"
    let past = "Verleden tijd"
    let other = "Overig"
    let aux = if f.[11] = "sein" then "ist" else "hat"

    let mk key group person value prompt =
        { Key = key
          Group = group
          Person = person
          Value = value
          Prompt = prompt }

    [ mk "ich" present "ich" f.[0] "ich · tegenwoordige tijd"
      mk "du" present "du" f.[1] "du · tegenwoordige tijd"
      mk "er" present "er/sie/es" f.[2] "er/sie/es · tegenwoordige tijd"
      mk "wir" present "wir" f.[3] "wir · tegenwoordige tijd"
      mk "ihr" present "ihr" f.[4] "ihr · tegenwoordige tijd"
      mk "ich-vt" past "ich" f.[5] "ich · verleden tijd"
      mk "du-vt" past "du" f.[6] "du · verleden tijd"
      mk "wir-vt" past "wir" f.[7] "wir · verleden tijd"
      mk "ihr-vt" past "ihr" f.[8] "ihr · verleden tijd"
      mk "vd" other ("er " + aux) f.[9] ("voltooid deelwoord: er " + aux + " ___")
      mk "gb" other "gebiedend" f.[10] "gebiedende wijs" ]
    |> List.filter (fun form -> not (String.IsNullOrWhiteSpace form.Value) && not (form.Value.Contains ' ' && form.Key <> "gb"))

let private germanAdjectiveForms (lemma: string) (f: string array) =
    [ { Key = "vergrotend"
        Group = "Vormen"
        Person = "vergrotend"
        Value = f.[0]
        Prompt = "vergrotende trap van " + lemma }
      { Key = "overtreffend"
        Group = "Vormen"
        Person = "overtreffend"
        Value = f.[1]
        Prompt = "overtreffende trap van " + lemma } ]
    |> List.filter (fun form -> not (String.IsNullOrWhiteSpace form.Value) && form.Value <> lemma)

let private adjectiveForms (lemma: string) (f: string array) =
    [ { Key = "verbogen"
        Group = "Vormen"
        Person = "verbogen"
        Value = f.[0]
        Prompt = "het ___ huis" }
      { Key = "vergrotend"
        Group = "Vormen"
        Person = "vergrotend"
        Value = f.[1]
        Prompt = "vergrotende trap van " + lemma }
      { Key = "overtreffend"
        Group = "Vormen"
        Person = "het"
        Value = f.[2]
        Prompt = "overtreffende trap van " + lemma } ]
    |> List.filter (fun form -> not (String.IsNullOrWhiteSpace form.Value) && form.Value <> lemma)

let private str (el: JsonElement) (name: string) =
    match el.TryGetProperty name with
    | true, v when v.ValueKind = JsonValueKind.String -> Some(v.GetString())
    | _ -> None

let private strings (el: JsonElement) (name: string) =
    match el.TryGetProperty name with
    | true, v when v.ValueKind = JsonValueKind.Array -> [| for x in v.EnumerateArray() -> x.GetString() |]
    | _ -> [||]

/// Builds the dictionary from the seed JSON (see seed/words.json for the format).
let parseSeed (json: string) : Dictionary =
    use doc = JsonDocument.Parse json
    let lang = str doc.RootElement "lang" |> Option.defaultValue "nl"
    // German ids carry the language, so its progress never mixes with Dutch (das Hand, de hand).
    let prefix = if lang = "nl" then "" else lang + ":"

    let entries =
        [ for rank, el in doc.RootElement.GetProperty("words").EnumerateArray() |> Seq.indexed do
              let t =
                  str el "t"
                  |> Option.bind WordType.tryParse
                  |> Option.defaultWith (fun () -> failwithf "bad word type at %d" rank)

              let lemma = (str el "w").Value

              let meanings =
                  match el.TryGetProperty "m" with
                  | true, m ->
                      [ for x in m.EnumerateArray() ->
                            let parts = [| for p in x.EnumerateArray() -> p.GetString() |]

                            { English = parts.[0]
                              ExampleNl = (if parts.Length > 1 then parts.[1] else "")
                              ExampleEn = (if parts.Length > 2 then parts.[2] else "")
                              Region = (if parts.Length > 3 then parts.[3] else "")
                              Rank = (if parts.Length > 4 then (match Int32.TryParse parts.[4] with | true, n -> n | _ -> 99) else 99)
                              PanelNl = (if parts.Length > 5 then parts.[5] else "")
                              PanelEn = (if parts.Length > 6 then parts.[6] else "")
                              Short = (if parts.Length > 7 then parts.[7] else "") } ]
                      |> List.mapi (fun i m -> if m.Rank = 99 then { m with Rank = i + 1 } else m)
                  | _ -> []

              let f = strings el "f"

              let forms =
                  match t with
                  | Ww when lang = "de" && f.Length = 12 -> germanVerbForms f
                  | Bn when lang = "de" && f.Length = 2 -> germanAdjectiveForms lemma f
                  | _ when lang = "de" -> []
                  | Ww when f.Length = 8 -> verbForms f
                  | Bn when f.Length = 3 -> adjectiveForms lemma f
                  | _ -> []

              { Id = prefix + lemma + "-" + WordType.code t
                Lemma = lemma
                Type = t
                Article = str el "a"
                AltArticle = str el "aa"
                Plural = str el "pl"
                Meanings = meanings
                Forms = forms
                Pronunciation = str el "ipa"
                Etymology = str el "et"
                Rank = rank
                Synonyms = strings el "syn" |> List.ofArray
                Antonyms = strings el "ant" |> List.ofArray
                Related = strings el "rel" |> List.ofArray
                AltForms =
                  strings el "alt"
                  |> Array.choose (fun s -> match s.Split(':', 2) with | [| k; v |] -> Some(k, v) | _ -> None)
                  |> List.ofArray
                WordClass = str el "wc" } ]

    // The same lemma and type twice would clash on its id: keep the first (most common).
    let entries = entries |> List.distinctBy _.Id
    let items = entries |> List.collect itemsOf |> List.sortBy _.Order

    { Lang = lang
      Entries = entries
      ById = entries |> List.map (fun e -> e.Id, e) |> Map.ofList
      Items = items
      ItemById = items |> List.map (fun i -> i.Id, i) |> Map.ofList
      ItemsByEntry = items |> List.groupBy (fun i -> i.Entry.Id) |> Map.ofList
      ByLemma = entries |> List.groupBy (fun e -> e.Lemma.ToLowerInvariant()) |> Map.ofList
      ByType =
        entries
        |> List.groupBy _.Type
        |> List.map (fun (t, es) -> t, es |> List.sortBy _.Rank |> Array.ofList)
        |> Map.ofList
      Audio =
        match doc.RootElement.TryGetProperty "audio" with
        | true, a -> a.EnumerateObject() |> Seq.map (fun p -> p.Name, p.Value.GetString()) |> Map.ofSeq
        | _ -> Map.empty }

/// The Commons path of a recording of this word or form, if there is one.
let audioOf (d: Dictionary) (word: string) =
    if isNull word then None else d.Audio.TryFind(word.ToLowerInvariant())

/// Reads the dictionary from a .json or .json.gz file.
let load (path: string) =
    use file = IO.File.OpenRead path

    use stream: IO.Stream =
        if path.EndsWith ".gz" then
            new IO.Compression.GZipStream(file, IO.Compression.CompressionMode.Decompress)
        else
            file

    use reader = new IO.StreamReader(stream)
    parseSeed (reader.ReadToEnd())

let itemsOfEntry (d: Dictionary) (entryId: string) =
    d.ItemsByEntry.TryFind entryId |> Option.defaultValue []

/// All entries sharing a lemma (e.g. "weer" as bijwoord and as zelfstandig naamwoord).
let entriesOfLemma (d: Dictionary) (lemma: string) =
    d.ByLemma.TryFind(lemma.ToLowerInvariant()) |> Option.defaultValue []
