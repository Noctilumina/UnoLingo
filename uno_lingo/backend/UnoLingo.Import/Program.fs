/// Builds Uno Lingo's dictionary from Wiktionary (via kaikki.org) and a
/// frequency list. Output has the same shape as seed/words.json, gzipped.
///
///   dotnet run --project backend/UnoLingo.Import -- <kaikki-nl.jsonl.gz> <nl_50k.txt> <out.json.gz>
module UnoLingo.Import.Program

open System
open System.Collections.Generic
open System.IO
open System.IO.Compression
open System.Text.Json
open System.Text.Json.Nodes
open System.Text.RegularExpressions

// ------------------------------------------------------------------ helpers

let tagsOf (el: JsonElement) =
    match el.TryGetProperty "tags" with
    | true, t when t.ValueKind = JsonValueKind.Array -> [ for x in t.EnumerateArray() -> x.GetString() ] |> Set.ofList
    | _ -> Set.empty

let str (el: JsonElement) (name: string) =
    match el.TryGetProperty name with
    | true, v when v.ValueKind = JsonValueKind.String -> Some(v.GetString())
    | _ -> None

let arr (el: JsonElement) (name: string) =
    match el.TryGetProperty name with
    | true, v when v.ValueKind = JsonValueKind.Array -> [ for x in v.EnumerateArray() -> x ]
    | _ -> []

/// Senses we never teach.
let skipSenseTags =
    set [ "form-of"; "alt-of"; "obsolete"; "archaic"; "dialectal"; "rare"; "misspelling"; "nonstandard"; "dated"; "historical"; "abbreviation"; "initialism" ]

/// Forms we never ask for.
let skipFormTags =
    set [ "archaic"; "subjunctive"; "Flanders"; "formal"; "colloquial"; "majestic"; "subordinate-clause"; "obsolete"; "dialectal"; "alternative"; "table-tags"; "inflection-template"; "class" ]

let posCode =
    function
    | "verb" -> Some "ww"
    | "noun" -> Some "zn"
    | "adj" -> Some "bn"
    | "adv" -> Some "bw"
    | _ -> None

let validLemma (w: string) =
    w.Length >= 1
    && w.Length <= 30
    && not (w.Contains ' ')
    && Char.IsLower w.[0]
    && w |> Seq.forall (fun c -> Char.IsLetter c || c = '-' || c = '\'')

let parens = Regex(@"\s*\([^)]*\)")

/// "to run, go fast on one's own legs" -> "to run"; "a house, home; residence" -> "house, home".
let cleanGloss (g: string) =
    let g = parens.Replace(g, "").Trim().TrimEnd('.', ':')
    let g = g.Split(';').[0].Trim()

    let g =
        if g.Length > 32 && g.Contains ',' then
            g.Substring(0, g.IndexOf ',').Trim()
        else
            g

    let g =
        [ "a "; "an "; "the " ]
        |> List.fold (fun (s: string) p -> if s.StartsWith p then s.Substring p.Length else s) g

    g.Trim()

let shortEtymology (e: string) =
    let e = e.Trim()
    let cut = e.IndexOf(", from ", StringComparison.Ordinal)
    let e = if cut > 0 then e.Substring(0, cut) else e
    let dot = e.IndexOf(". ", StringComparison.Ordinal)
    let e = if dot > 0 then e.Substring(0, dot) else e.TrimEnd('.')
    if e.Length > 120 || e.StartsWith "See the etymology" then None else Some e

// ------------------------------------------------------------------ one entry

type Out =
    { T: string
      W: string
      A: string option
      /// A second article that is also correct (regional, e.g. de raam next to het raam).
      AA: string option
      Pl: string option
      M: string list list
      F: string list
      Ipa: string option
      Et: string option
      /// Forms that count towards the frequency of this word.
      AllForms: string list
      HasExamples: bool
      Etym: int }

let firstForm (forms: (string * Set<string>) list) (need: string list) (avoid: string list) =
    forms
    |> List.tryFind (fun (_, tags) ->
        need |> List.forall tags.Contains && not (avoid |> List.exists tags.Contains))
    |> Option.map fst
    |> Option.defaultValue ""

let parseEntry (el: JsonElement) : Out option =
    match str el "word", str el "pos" |> Option.bind posCode with
    | Some word, Some t when validLemma word ->
        let senses =
            arr el "senses"
            |> List.filter (fun s ->
                let tags = tagsOf s
                Set.intersect tags skipSenseTags |> Set.isEmpty && not (arr s "glosses").IsEmpty)

        let meanings =
            senses
            |> List.choose (fun s ->
                let gloss = (arr s "glosses" |> List.last).GetString() |> cleanGloss

                if gloss = "" || gloss.Length > 60 then
                    None
                else
                    let example =
                        arr s "examples"
                        |> List.filter (fun x -> str x "type" <> Some "quotation")
                        |> List.choose (fun x ->
                            match str x "text", str x "english" with
                            | Some nl, Some en when nl.Length <= 90 && en.Length <= 110 -> Some(nl, en)
                            | _ -> None)
                        |> List.tryHead

                    match example with
                    | Some(nl, en) -> Some [ gloss; nl; en ]
                    | None -> Some [ gloss; ""; "" ])
            |> List.distinctBy List.head
            |> List.truncate 3

        if meanings.IsEmpty then
            None
        else
            let forms =
                arr el "forms"
                |> List.choose (fun f ->
                    match str f "form" with
                    | Some form when form <> "-" && form <> "" ->
                        let tags = tagsOf f
                        if Set.intersect tags skipFormTags |> Set.isEmpty then Some(form, tags) else None
                    | _ -> None)

            let head = arr el "head_templates" |> List.tryHead

            let headArgs (key: string) =
                head
                |> Option.bind (fun h ->
                    match h.TryGetProperty "args" with
                    | true, a -> str a key
                    | _ -> None)

            let article, altArticle, plural =
                if t = "zn" then
                    let headName = head |> Option.bind (fun h -> str h "name") |> Option.defaultValue ""

                    // Wiktionary lists the standard (Netherlands) gender first: "raam n or f or m"
                    // is het raam, "school f or n" is de school. Diminutives are always het.
                    let genders =
                        (headArgs "1" |> Option.defaultValue "").Split([| ','; ' ' |], StringSplitOptions.RemoveEmptyEntries)

                    let first = genders |> Array.tryHead

                    let articleOf =
                        function
                        | "n" -> Some "het"
                        | "m" | "f" | "c" | "p" -> Some "de"
                        | _ -> None

                    let senseTags = senses |> List.tryHead |> Option.map tagsOf |> Option.defaultValue Set.empty

                    let article =
                        if headName.StartsWith "nl-noun-dim" then Some "het"
                        else
                            match first with
                            | Some "n" -> Some "het"
                            | Some("m" | "f" | "c" | "p") -> Some "de"
                            | _ when senseTags.Contains "neuter" && not (senseTags.Contains "masculine" || senseTags.Contains "feminine") -> Some "het"
                            | _ when senseTags.Contains "masculine" || senseTags.Contains "feminine" -> Some "de"
                            | _ -> None

                    let plural =
                        forms
                        |> List.tryFind (fun (_, tags) -> tags.Contains "plural" && not (tags.Contains "diminutive"))
                        |> Option.map fst

                    // Every other article Wiktionary lists also counts (raam: n, f, m -> het, also de).
                    let altArticle =
                        if headName.StartsWith "nl-noun-dim" then None
                        else
                            genders
                            |> Array.choose articleOf
                            |> Array.distinct
                            |> Array.tryFind (fun a -> Some a <> article)

                    article, altArticle, plural
                else
                    None, None, None

            let f =
                match t with
                | "ww" ->
                    let main = forms |> List.filter (fun (_, tags) -> not (tags.Contains "gerund"))

                    [ firstForm main [ "first-person"; "present"; "singular" ] [ "imperative" ]
                      firstForm main [ "second-person"; "present"; "singular" ] [ "imperative" ]
                      firstForm main [ "third-person"; "present"; "singular" ] []
                      firstForm main [ "plural"; "present" ] [ "imperative" ]
                      firstForm main [ "first-person"; "past"; "singular" ] []
                      firstForm main [ "past"; "plural" ] []
                      firstForm main [ "participle"; "past" ] []
                      firstForm main [ "imperative"; "present"; "singular" ] [] ]
                | "bn" ->
                    let declined = firstForm forms [ "definite"; "positive" ] []
                    let comparative = firstForm forms [ "comparative" ] [ "definite"; "indefinite"; "partitive"; "adverbial" ]
                    let superlative = firstForm forms [ "superlative" ] [ "definite"; "indefinite"; "partitive"; "adverbial" ]
                    [ declined; comparative; superlative ]
                | _ -> []

            let ipa =
                arr el "sounds" |> List.tryPick (fun s -> str s "ipa") |> Option.map (fun s -> s.Trim('/', '[', ']'))

            Some
                { T = t
                  W = word
                  A = article
                  AA = altArticle
                  Pl = plural
                  M = meanings
                  F = (if f |> List.forall String.IsNullOrEmpty then [] else f)
                  Ipa = ipa
                  Et = str el "etymology_text" |> Option.bind shortEtymology
                  AllForms = word :: (forms |> List.map fst |> List.filter (fun f -> not (f.Contains ' ')))
                  HasExamples = meanings |> List.exists (fun m -> m.[1] <> "")
                  Etym = str el "etymology_number" |> Option.map int |> Option.defaultValue 1 }
    | _ -> None

// ------------------------------------------------------------------ main

[<EntryPoint>]
let main argv =
    if argv.Length <> 3 then
        eprintfn "usage: UnoLingo.Import <kaikki-nl.jsonl.gz> <nl_50k.txt> <out.json.gz>"
        2
    else
        let freq = Dictionary<string, int64>()

        for line in File.ReadLines argv.[1] do
            match line.Split ' ' with
            | [| w; n |] -> freq.[w.ToLowerInvariant()] <- int64 n
            | _ -> ()

        // Read every entry; keep the first etymology per lemma and word type
        // (later etymologies are mostly rare homonyms).
        let byKey = Dictionary<string, Out>()
        use input = new GZipStream(File.OpenRead argv.[0], CompressionMode.Decompress)
        use reader = new StreamReader(input)
        let mutable line = reader.ReadLine()
        let mutable read = 0
        // Every headword in the dump, and the ones mainly used as function words.
        let allLemmas = HashSet<string>()
        let functionLemmas = HashSet<string>()
        let functionPos = set [ "pron"; "article"; "prep"; "conj"; "det"; "num"; "particle"; "postp"; "circumpos"; "contraction"; "prep_phrase" ]

        while not (isNull line) do
            read <- read + 1
            use doc = JsonDocument.Parse line

            match str doc.RootElement "word", str doc.RootElement "pos" with
            | Some w, Some p ->
                // Real headwords only: Wiktionary also has entries for forms (liep, kan).
                let realSense =
                    arr doc.RootElement "senses"
                    |> List.exists (fun s ->
                        let t = tagsOf s
                        not (t.Contains "form-of" || t.Contains "alt-of"))

                if realSense then allLemmas.Add w |> ignore
                // Only living function words count (weer as "whether" is obsolete).
                let living =
                    arr doc.RootElement "senses"
                    |> List.exists (fun s -> Set.intersect (tagsOf s) skipSenseTags |> Set.isEmpty)

                if functionPos.Contains p && living then functionLemmas.Add w |> ignore
            | _ -> ()

            match parseEntry doc.RootElement with
            | Some e ->
                let key = e.W + "-" + e.T

                match byKey.TryGetValue key with
                | true, existing when existing.Etym <= e.Etym -> ()
                | _ -> byKey.[key] <- e
            | None -> ()

            line <- reader.ReadLine()

        let entries = List.ofSeq byKey.Values
        let lemmaPos = entries |> List.countBy _.W |> Map.ofList

        let lemmaFreq (w: string) = match freq.TryGetValue w with | true, n -> n | _ -> 0L
        let formsMass (e: Out) (skip: string -> bool) =
            e.AllForms |> List.distinct |> List.filter (not << skip) |> List.sumBy lemmaFreq

        // For each string that is a conjugated form of a verb: how much the rest of that
        // verb's conjugation is used. Large for kan (kunnen) and was (zijn), tiny for
        // fiets (fietsen) or huis (huizen).
        let verbMass = Dictionary<string, int64>()

        // Strings that are a form (plural, conjugation) of some other entry, with the
        // frequency of the most common entry they belong to.
        let formOfOther = Dictionary<string, int64>()

        for e in entries do
            for f in e.AllForms do
                if f <> e.W then
                    match formOfOther.TryGetValue f with
                    | true, n when n >= lemmaFreq e.W -> ()
                    | _ -> formOfOther.[f] <- lemmaFreq e.W

        for v in entries |> List.filter (fun e -> e.T = "ww") do
            // An infinitive that is also a plural (dingen, fietsen) says nothing about the verb.
            let total = formsMass v (fun f -> f = v.W && formOfOther.ContainsKey v.W)

            for f in v.AllForms |> List.distinct do
                if f <> v.W then
                    let rest = total - lemmaFreq f
                    match verbMass.TryGetValue f with
                    | true, n when n >= rest -> ()
                    | _ -> verbMass.[f] <- rest

        // Within one spelling, the entry with the most examples is the main one.
        let examplesOf (e: Out) = e.M |> List.filter (fun m -> m.[1] <> "") |> List.length
        let posOrder = function "ww" -> 0 | "bw" -> 1 | "bn" -> 2 | _ -> 3

        let mainOfLemma =
            entries
            |> List.groupBy _.W
            |> List.map (fun (w, es) -> w, (es |> List.sortBy (fun e -> -(examplesOf e), posOrder e.T) |> List.head).T)
            |> Map.ofList

        let score (e: Out) =
            // A form that is a headword of its own (niet, in, maar) belongs to that word.
            let ownForms (f: string) = f <> e.W && allLemmas.Contains f
            let own = lemmaFreq e.W
            let rest = formsMass e (fun f -> f = e.W || ownForms f)

            if e.T <> "ww" && functionLemmas.Contains e.W then
                // Mainly a function word (een, in, van): its rare noun/adverb use comes much later.
                (own + rest) / 200L
            elif e.T = "ww" && formOfOther.ContainsKey e.W then
                // The infinitive is also e.g. a plural (dingen, lopen): trust the other forms.
                min own (rest * 2L) + rest
            elif e.T <> "ww"
                 && (match verbMass.TryGetValue e.W with
                     | true, mass -> mass * 4L >= own
                     | _ -> false) then
                // Mostly seen as a form of a common verb: was (zijn), kan (kunnen).
                (own + rest) / 50L
            elif e.T <> "ww"
                 && (match formOfOther.TryGetValue e.W with
                     | true, owner -> owner > own
                     | _ -> false) then
                // A form of a more common word: goede (goed).
                (own + rest) / 20L
            elif lemmaPos.[e.W] > 1 && mainOfLemma.[e.W] <> e.T then
                // A lemma shared by several word types: the main one gets the credit.
                (own + rest) / 40L
            else
                own + rest

        let ranked =
            entries
            |> List.map (fun e -> e, score e)
            |> List.sortBy (fun (e, s) -> -s, (if e.HasExamples then 0 else 1), e.W)
            |> List.map fst

        let json =
            JsonArray(
                ranked
                |> List.map (fun e ->
                    let o = JsonObject()
                    o.["t"] <- JsonValue.Create e.T
                    o.["w"] <- JsonValue.Create e.W
                    e.A |> Option.iter (fun a -> o.["a"] <- JsonValue.Create a)
                    e.AA |> Option.iter (fun a -> o.["aa"] <- JsonValue.Create a)
                    e.Pl |> Option.iter (fun p -> o.["pl"] <- JsonValue.Create p)
                    o.["m"] <- JsonArray(e.M |> List.map (fun m -> JsonArray(m |> List.map (fun s -> JsonValue.Create s :> JsonNode) |> Array.ofList) :> JsonNode) |> Array.ofList)
                    if not e.F.IsEmpty then
                        o.["f"] <- JsonArray(e.F |> List.map (fun s -> JsonValue.Create s :> JsonNode) |> Array.ofList)
                    e.Ipa |> Option.iter (fun i -> o.["ipa"] <- JsonValue.Create i)
                    e.Et |> Option.iter (fun x -> o.["et"] <- JsonValue.Create x)
                    o :> JsonNode)
                |> Array.ofList)

        let root = JsonObject()
        root.["_source"] <- JsonValue.Create "Wiktionary (CC BY-SA 4.0) via kaikki.org; order from FrequencyWords nl_50k (OpenSubtitles 2018)"
        root.["words"] <- json

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath argv.[2])) |> ignore
        use out = new GZipStream(File.Create argv.[2], CompressionLevel.SmallestSize)
        use writer = new Utf8JsonWriter(out, JsonWriterOptions(Encoder = Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping))
        root.WriteTo writer
        writer.Flush()

        let count t = ranked |> List.filter (fun e -> e.T = t) |> List.length
        printfn "read %d Wiktionary entries, kept %d words (ww %d, zn %d, bn %d, bw %d)" read ranked.Length (count "ww") (count "zn") (count "bn") (count "bw")
        printfn "top 30: %s" (ranked |> List.truncate 30 |> List.map (fun e -> e.W + "/" + e.T) |> String.concat ", ")
        0
