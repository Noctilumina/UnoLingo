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

/// Building the German dictionary (first argument "de") instead of the Dutch one.
let mutable german = false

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

/// Where a meaning is used, when that is not the Netherlands: a country code for its flag.
let regionOf (tags: Set<string>) =
    if tags.Contains "Netherlands" then ""
    elif tags.Contains "Belgium" || tags.Contains "Flanders" || tags.Contains "Flemish" then "BE"
    elif tags.Contains "Suriname" then "SR"
    elif tags.Contains "Indonesia" then "ID"
    elif tags.Contains "Antilles" then "CW"
    elif tags.Contains "South-Africa" then "ZA"
    elif tags.Contains "Austria" then "AT"
    elif tags.Contains "Switzerland" || tags.Contains "Swiss-German" then "CH"
    else ""

/// Forms we never ask for.
let skipFormTags =
    set [ "archaic"; "subjunctive"; "Flanders"; "formal"; "colloquial"; "majestic"; "subordinate-clause"; "obsolete"; "dialectal"; "alternative"; "table-tags"; "inflection-template"; "class" ]

let posCode =
    function
    | "verb" -> Some "ww"
    | "noun" -> Some "zn"
    | "adj" -> Some "bn"
    | "adv" -> Some "bw"
    // The Dutch functiewoorden were written by Claude; the German ones come from Wiktionary.
    | "pron" | "prep" | "conj" | "det" | "article" | "num" | "intj" | "contraction" when german -> Some "fw"
    | _ -> None

/// The Dutch name of a functiewoord's class, as the app shows it.
let wordClassOf =
    function
    | "pron" | "det" -> "voornaamwoord"
    | "prep" | "contraction" -> "voorzetsel"
    | "conj" -> "voegwoord"
    | "article" -> "lidwoord"
    | "num" -> "telwoord"
    | "intj" -> "tussenwerpsel"
    | _ -> ""

let validLemma (w: string) =
    w.Length >= 1
    && w.Length <= 30
    && not (w.Contains ' ')
    && (Char.IsLower w.[0] || german)
    && w |> Seq.forall (fun c -> Char.IsLetter c || c = '-' || c = '\'')

let parens = Regex(@"\s*\([^()]*\)")

/// "to run, go fast on one's own legs" -> "to run"; "a house, home; residence" -> "house, home".
let cleanGloss (g: string) =
    // Inner brackets first: "I (first person (singular) pronoun)".
    let rec strip (g: string) = let r = parens.Replace(g, "") in if r = g then g else strip r
    let g = (strip g).Trim().TrimEnd('.', ':')
    let g = g.Split(';').[0].Trim()

    let g =
        if g.Length > 32 && g.Contains ',' then
            g.Substring(0, g.IndexOf ',').Trim()
        else
            g

    let g =
        [ "a "; "an "; "the "; "A "; "An "; "The " ]
        |> List.fold (fun (s: string) p -> if s.StartsWith p then s.Substring p.Length else s) g

    g.Trim()

let formGloss =
    Regex(@"(dependent-clause|(past|present) (indicative|subjunctive|participle) of|inflection of|plural of|diminutive of)", RegexOptions.IgnoreCase)

let shortEtymology (e: string) =
    let e = e.Trim()
    let cut = e.IndexOf(", from ", StringComparison.Ordinal)
    let e = if cut > 0 then e.Substring(0, cut) else e
    let dot = e.IndexOf(". ", StringComparison.Ordinal)
    let e = if dot > 0 then e.Substring(0, dot) else e.TrimEnd('.')
    if e.Length > 120 || e.StartsWith "See the etymology" then None else Some e

// ------------------------------------------------------------------ German "forms" that are words

// The German Wiktionary files many ordinary words as forms of others: Lehrer (agent noun of
// lehren), Freundin (female equivalent of Freund), mir (dative of ich), im (contraction of
// in + dem). These are words a learner learns on their own.
let private agentRe = Regex(@"^agent noun of [^:;,]+[:;,]\s*(.+)$")
let private femaleRe = Regex(@"^female equivalent of (\p{L}+)")
let private caseName = "(?:nominative|accusative|dative|genitive)"
let private caseRe = Regex(@"^(" + caseName + "(?:(?:/| and )" + caseName + @")*)(?: [a-z ]+)? of (\p{L}+)[:;]\s*(.+)$")
let private contractionRe = Regex(@"^contraction of ([\p{L} +]+?)[;:,]\s*(?:literally\s*)?“?([^”]+)")

/// For such a sense: its gloss as a word of its own, and a note to add after cleaning
/// ("in + dem"). "female:Freund" is filled in later with Freund's own meaning.
let germanFormGloss (g: string) =
    let m = agentRe.Match g
    if m.Success then
        // "one who teaches, teacher, instructor": the nouns, not the description.
        let parts = m.Groups.[1].Value.Split(',') |> Array.map _.Trim() |> Array.filter (fun p -> not (p.StartsWith "one who" || p.StartsWith "someone who" || p.StartsWith "a person who"))
        if parts.Length = 0 then None else Some(String.Join(", ", parts), "")
    else
        let f = femaleRe.Match g
        if f.Success then Some("female:" + f.Groups.[1].Value, "")
        else
            let c = caseRe.Match g
            if c.Success then Some(c.Groups.[3].Value, "")
            else
                let k = contractionRe.Match g
                if k.Success then Some(k.Groups.[2].Value, k.Groups.[1].Value.Trim()) else None

let private formTags = set [ "form-of"; "alt-of"; "abbreviation" ]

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
      Etym: int
      /// Only in the Dutch Wiktionary.
      FromNl: bool
      /// Synonyms, opposites and related words (any spelling; filtered to known words later).
      Syn: string list
      Ant: string list
      Rel: string list }

/// Words listed under a key such as "synonyms", on the entry and on its senses.
let wordList (el: JsonElement) (senses: JsonElement list) (key: string) =
    (arr el key @ (senses |> List.collect (fun s -> arr s key)))
    |> List.choose (fun x -> str x "word")
    |> List.map (fun w -> w.Trim())
    |> List.filter (fun w -> w <> "" && not (w.Contains ' '))
    |> List.distinct

let firstForm (forms: (string * Set<string>) list) (need: string list) (avoid: string list) =
    forms
    |> List.tryFind (fun (_, tags) ->
        need |> List.forall tags.Contains && not (avoid |> List.exists tags.Contains))
    |> Option.map fst
    |> Option.defaultValue ""

let parseEntry (el: JsonElement) : Out option =
    match str el "word", str el "pos" |> Option.bind posCode with
    | Some word, Some t when validLemma word && (not german || (word.Length >= 2 && Char.IsUpper word.[0] = (t = "zn"))) ->
        let senses =
            arr el "senses"
            |> List.filter (fun s ->
                let tags = tagsOf s
                let glosses = arr s "glosses"
                let wordOfItsOwn =
                    german && not glosses.IsEmpty && (germanFormGloss ((List.last glosses).GetString())).IsSome
                    && Set.intersect tags (Set.difference skipSenseTags formTags) |> Set.isEmpty
                (Set.intersect tags skipSenseTags |> Set.isEmpty || wordOfItsOwn) && not glosses.IsEmpty)

        let meanings =
            senses
            |> List.choose (fun s ->
                let raw = (arr s "glosses" |> List.last).GetString()
                let gloss =
                    match (if german then germanFormGloss raw else None) with
                    | Some(g, _) when g.StartsWith "female:" -> g
                    | Some(g, "") -> cleanGloss g
                    | Some(g, note) -> cleanGloss g + " (" + note + ")"
                    | None -> cleanGloss raw

                // Glosses that only describe a form ("singular dependent-clause past indicative of
                // voorafgaan") belong to the other word.
                if gloss = "" || gloss.Length > 60 || formGloss.IsMatch gloss then
                    None
                else
                    let example =
                        arr s "examples"
                        |> List.filter (fun x -> str x "type" <> Some "quotation")
                        |> List.choose (fun x ->
                            match str x "text", str x "english" with
                            // One line each: dialogue across lines ("— No, I can't.") is no example.
                            | Some nl, Some en when nl.Length <= 90 && en.Length <= 110 && not (nl.Contains '\n' || en.Contains '\n') -> Some(nl, en)
                            | _ -> None)
                        |> List.tryHead

                    let region = regionOf (tagsOf s)

                    match example with
                    | Some(nl, en) -> Some [ gloss; nl; en; region ]
                    | None -> Some [ gloss; ""; ""; region ])
            |> List.distinctBy List.head
            |> List.truncate 3
            // A country on every meaning of a noun is usually a note about its gender or
            // diminutive in that country (boek, boekske), not a different word: only a
            // meaning that differs from the others counts.
            |> fun ms ->
                let regionsOf = ms |> List.map (fun m -> m.[3]) |> List.distinct

                if t = "zn" && regionsOf.Length = 1 then
                    ms |> List.map (fun m -> m.[0] :: m.[1] :: m.[2] :: [ "" ])
                else
                    ms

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
                if t = "zn" && german then
                    // de-noun: the first argument starts with the gender ("n,,^er" for Haus).
                    let gender =
                        (headArgs "1" |> Option.defaultValue "").Split([| ','; ' ' |], StringSplitOptions.RemoveEmptyEntries)
                        |> Array.tryHead

                    let senseTags = senses |> List.collect (fun s -> tagsOf s |> List.ofSeq) |> Set.ofList

                    let only a b c = senseTags.Contains a && not (senseTags.Contains b || senseTags.Contains c)

                    let article =
                        match gender with
                        | Some "m" -> Some "der"
                        | Some "f" | Some "p" -> Some "die"
                        | Some "n" -> Some "das"
                        | _ when only "masculine" "feminine" "neuter" -> Some "der"
                        | _ when only "feminine" "masculine" "neuter" -> Some "die"
                        | _ when only "neuter" "masculine" "feminine" -> Some "das"
                        | _ -> None

                    let plural =
                        if gender = Some "p" then None
                        else
                            forms
                            |> List.tryFind (fun (_, tags) -> tags.Contains "plural" && not (tags.Contains "diminutive"))
                            |> Option.map fst

                    article, None, plural
                elif t = "fw" then
                    Some(wordClassOf (str el "pos" |> Option.defaultValue "")), None, None
                elif t = "zn" then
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
                | "ww" when german ->
                    let main = forms |> List.filter (fun (_, tags) -> not (tags.Contains "multiword-construction"))
                    let aux = forms |> List.tryFind (fun (_, tags) -> tags.Contains "auxiliary") |> Option.map fst |> Option.defaultValue ""

                    [ firstForm main [ "first-person"; "present"; "singular" ] [ "imperative" ]
                      firstForm main [ "second-person"; "present"; "singular" ] [ "imperative" ]
                      firstForm main [ "third-person"; "present"; "singular" ] []
                      firstForm main [ "first-person"; "present"; "plural" ] [ "imperative" ]
                      firstForm main [ "second-person"; "present"; "plural" ] [ "imperative" ]
                      firstForm main [ "first-person"; "preterite"; "singular" ] []
                      firstForm main [ "second-person"; "preterite"; "singular" ] []
                      firstForm main [ "first-person"; "preterite"; "plural" ] []
                      firstForm main [ "second-person"; "preterite"; "plural" ] []
                      firstForm main [ "participle"; "past" ] []
                      firstForm main [ "imperative"; "second-person"; "singular" ] []
                      aux ]
                | "bn" when german ->
                    [ firstForm forms [ "comparative" ] []; firstForm forms [ "superlative" ] [] ]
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
                  Etym = str el "etymology_number" |> Option.map int |> Option.defaultValue 1
                  FromNl = false
                  Syn = wordList el senses "synonyms"
                  Ant = wordList el senses "antonyms"
                  // Only related, not derived: kunst is derived from kunnen but means something else.
                  Rel = wordList el senses "related" }
    | _ -> None

/// An entry from the Dutch Wiktionary (nlwiktionary via kaikki.org). Its definitions are
/// in Dutch, so the English meanings come from its translation tables instead.
let auxiliaries =
    set [ "heb"; "hebt"; "heeft"; "hebben"; "had"; "hadden"; "ben"; "bent"; "is"; "zijn"; "was"; "waren"; "zal"; "zult"; "zullen"; "zou"; "zouden"; "word"; "wordt"; "worden"; "werd"; "werden" ]

let reflexive = set [ "me"; "mij"; "je"; "jou"; "zich"; "ons"; "u" ]

let parseNlEntry (el: JsonElement) : Out option =
    match str el "word", str el "pos" |> Option.bind posCode with
    | Some word, Some t when validLemma word && word.Length >= 2 && not ((tagsOf el).Contains "form-of") ->
        let living =
            arr el "senses"
            |> List.exists (fun s -> Set.intersect (tagsOf s) skipSenseTags |> Set.isEmpty)

        let meanings =
            arr el "translations"
            |> List.filter (fun x -> str x "lang_code" = Some "en")
            |> List.choose (fun x ->
                match str x "word" with
                | Some w when w.Length <= 40 -> Some(str x "sense" |> Option.defaultValue "", cleanGloss w)
                | _ -> None)
            |> List.filter (fun (_, w) -> w <> "")
            |> List.groupBy fst
            |> List.map (fun (_, ws) -> ws |> List.map snd |> List.distinct |> List.truncate 2 |> String.concat ", ")
            |> List.distinct
            |> List.truncate 3
            |> List.map (fun g -> [ g; ""; "" ])

        if not living || meanings.IsEmpty then
            None
        else
            let forms =
                arr el "forms"
                |> List.choose (fun f ->
                    match str f "form" with
                    // Reflexive forms carry a pronoun (beroemen ons): not asked for.
                    | Some form when form <> "-" && form <> "" && not (form.Contains '.') && not (form.Contains '/') && not (form.Split(' ') |> Array.skip 1 |> Array.exists reflexive.Contains) ->
                        let tags = tagsOf f
                        if Set.intersect tags skipFormTags |> Set.isEmpty then Some(form, tags) else None
                    | _ -> None)

            let tags = Set.unionMany (tagsOf el :: (arr el "senses" |> List.map tagsOf))

            let article =
                if t <> "zn" then None
                elif tags.Contains "neuter" && not (tags.Contains "masculine" || tags.Contains "feminine") then Some "het"
                elif tags.Contains "masculine" || tags.Contains "feminine" then Some "de"
                else None

            let altArticle =
                if t = "zn" && tags.Contains "neuter" && (tags.Contains "masculine" || tags.Contains "feminine") then
                    Some(if article = Some "het" then "de" else "het")
                else
                    None

            let article = if article.IsNone && altArticle.IsSome then Some "het" else article

            // No gender given: only suffixes that decide it without exceptions.
            let article =
                match article with
                | None when t = "zn" ->
                    if [ "ing"; "heid"; "teit"; "tie"; "sie"; "ij"; "ster" ] |> List.exists word.EndsWith then Some "de"
                    elif [ "je"; "isme"; "ment" ] |> List.exists word.EndsWith then Some "het"
                    else None
                | a -> a

            let plural =
                if t = "zn" then
                    forms
                    |> List.tryFind (fun (_, tags) -> tags.Contains "plural" && not (tags.Contains "diminutive"))
                    // Sometimes two plurals in one form ("einden, eindes"): the first is the usual one.
                    |> Option.map (fun (p, _) -> p.Split(',').[0].Trim())
                else
                    None

            let notCompound = [ "perfect"; "future"; "infinitive" ]

            let f =
                match t with
                | "ww" ->
                    [ firstForm forms [ "first-person"; "present"; "singular" ] ("imperative" :: notCompound)
                      firstForm forms [ "second-person"; "present"; "singular" ] ("imperative" :: notCompound)
                      firstForm forms [ "third-person"; "present"; "singular" ] notCompound
                      firstForm forms [ "plural"; "present" ] ("imperative" :: notCompound)
                      firstForm forms [ "first-person"; "past"; "singular" ] notCompound
                      firstForm forms [ "past"; "plural" ] notCompound
                      firstForm forms [ "participle"; "past" ] notCompound
                      firstForm forms [ "imperative" ] notCompound ]
                | "bn" ->
                    [ firstForm forms [ "inflected"; "positive" ] []
                      firstForm forms [ "comparative"; "uninflected" ] []
                      firstForm forms [ "superlative"; "uninflected" ] [] ]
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
                  Et = None
                  // Conjugation tables also list the auxiliaries (hebt, zal, zou) on their own.
                  AllForms = word :: (forms |> List.map fst |> List.filter (fun f -> not (f.Contains ' ') && not (auxiliaries.Contains f)))
                  HasExamples = false
                  Etym = 1
                  FromNl = true
                  Syn = wordList el (arr el "senses") "synonyms"
                  Ant = wordList el (arr el "senses") "antonyms"
                  Rel = wordList el (arr el "senses") "related" }
    | _ -> None

// ------------------------------------------------------------------ Tatoeba sentences

/// Dutch sentences with their shortest English translation, from the Tatoeba
/// per-language exports (nld_sentences.tsv, eng_sentences.tsv, nld-eng_links.tsv).
let loadTatoeba (dir: string) =
    let code = if german then "deu" else "nld"
    let read file =
        File.ReadLines(Path.Combine(dir, file))
        |> Seq.choose (fun l ->
            match l.Split '\t' with
            | [| id; _; text |] -> Some(int id, text)
            | _ -> None)

    let links =
        File.ReadLines(Path.Combine(dir, code + "-eng_links.tsv"))
        |> Seq.choose (fun l ->
            match l.Split '\t' with
            | [| a; b |] -> Some(int a, int b)
            | _ -> None)
        |> List.ofSeq

    let wanted = HashSet<int>(links |> List.map snd)
    let nl = Dictionary<int, string>()
    for id, t in read (code + "_sentences.tsv") do nl.[id] <- t
    let en = Dictionary<int, string>()
    for id, t in read "eng_sentences.tsv" do if wanted.Contains id then en.[id] <- t

    links
    |> List.groupBy fst
    |> List.choose (fun (n, ls) ->
        match nl.TryGetValue n with
        | true, text ->
            match ls |> List.choose (fun (_, e) -> match en.TryGetValue e with | true, x -> Some x | _ -> None) with
            | [] -> None
            | ens -> Some(text, ens |> List.minBy String.length)
        | _ -> None)
    |> List.filter (fun (n, e) -> n.Length >= 12 && n.Length <= 80 && e.Length <= 100 && n.Split(' ').Length >= 4)
    |> Array.ofList

let private tokenRe = Regex(@"[\p{L}']+")
let private latinRe = Regex(@"[a-z]+")

let private glossStop =
    set [ "to"; "a"; "an"; "the"; "be"; "of"; "or"; "and"; "in"; "on"; "for"; "with"; "one"; "someone"; "something"; "used"; "by"; "as"; "it"; "is" ]

/// Does the English sentence contain (a form of) a content word of the gloss?
let glossHit (gloss: string) (english: string) =
    let keys =
        latinRe.Matches(gloss.ToLowerInvariant())
        |> Seq.map _.Value
        |> Seq.filter (fun w -> w.Length >= 2 && not (glossStop.Contains w))
        |> Seq.map (fun w -> if w.Length > 5 then w.Substring(0, 5) else w)
        |> List.ofSeq

    let words = latinRe.Matches(english.ToLowerInvariant()) |> Seq.map _.Value |> List.ofSeq
    keys |> List.exists (fun k -> words |> List.exists (fun w -> if k.Length <= 3 then w = k || w = k + "s" || w = k + "es" || w = k + "ing" else w.StartsWith k))

/// Is the word right next to "ze" or "zij", which can be one woman or several people?
let ambiguousSubject (sentence: string) (word: string) =
    let toks = tokenRe.Matches(sentence.ToLowerInvariant()) |> Seq.map _.Value |> Array.ofSeq

    toks
    |> Array.indexed
    |> Array.exists (fun (i, t) ->
        t = word
        && ((i > 0 && (toks.[i - 1] = "ze" || toks.[i - 1] = "zij" || toks.[i - 1] = "sie"))
            || (i + 1 < toks.Length && (toks.[i + 1] = "ze" || toks.[i + 1] = "zij" || toks.[i + 1] = "sie"))))

/// Fills meanings that have no example with a Tatoeba sentence containing the word
/// itself. With several meanings, the translation must show which one is meant.
let addSentences (sentences: (string * string)[]) (entries: Out list) =
    let index = Dictionary<string, ResizeArray<int>>()

    sentences
    |> Array.iteri (fun i (nl, _) ->
        for t in tokenRe.Matches(nl.ToLowerInvariant()) |> Seq.map _.Value |> Seq.distinct do
            match index.TryGetValue t with
            | true, l -> l.Add i
            | _ -> index.[t] <- ResizeArray [ i ])

    let mutable filled = 0

    let result =
        entries
        |> List.map (fun e ->
            match index.TryGetValue(e.W.ToLowerInvariant()) with
            | true, ids ->
                let taken = HashSet<string>(e.M |> List.map (fun m -> m.[1]))
                // translation must always show the meaning.
                let multi = e.M.Length > 1 || german

                let m =
                    e.M
                    |> List.map (fun m ->
                        if m.[1] <> "" then
                            m
                        else
                            ids
                            |> Seq.map (fun i -> sentences.[i])
                            |> Seq.filter (fun (nl, _) -> not (taken.Contains nl))
                            |> Seq.map (fun (nl, en) -> nl, en, glossHit m.[0] en)
                            |> Seq.filter (fun (_, _, hit) -> hit || not multi)
                            // A verb next to ze/zij fits two forms (ze gaat, ze gaan): such sentences last.
                            |> Seq.sortBy (fun (nl, _, hit) -> (if e.T = "ww" && ambiguousSubject nl e.W then 1 else 0), (if hit then 0 else 1), abs (nl.Length - 40))
                            |> Seq.tryHead
                            |> function
                                | Some(nl, en, _) ->
                                    taken.Add nl |> ignore
                                    filled <- filled + 1
                                    m.[0] :: nl :: en :: List.skip 3 m
                                | None -> m)

                { e with M = m; HasExamples = m |> List.exists (fun x -> x.[1] <> "") }
            | _ -> e)

    result, filled

/// The second review by Claude, next to claude-sentences.tsv (tab-separated, keyed by word, type
/// and English gloss so they survive meanings dropped above):
/// - claude-meanings.tsv: how common each meaning is (1 = most common) and where it is used
///   (NL, BE, SR, or OLD for archaic and rare);
/// - claude-related.tsv: related words for words Wiktionary links none to;
/// - claude-panel.tsv: a second sentence per meaning, shown after answering.
/// A meaning becomes [gloss; nl; en; region; rank; panel nl; panel en].
let addReview (dir: string) (entries: Out list) =
    let read name =
        let path = Path.Combine(dir, name)
        if File.Exists path then File.ReadLines path |> Seq.skip 1 |> Seq.map (fun l -> l.Split '\t') |> List.ofSeq else []

    let key (w: string) (t: string) (g: string) = w + "|" + t + "|" + g
    let ranks = Dictionary<string, string * string>()
    for p in read "claude-meanings.tsv" do
        if p.Length >= 5 then ranks.[key p.[0] p.[1] p.[2]] <- (p.[3], p.[4])

    let panel = Dictionary<string, string * string>()
    for p in read "claude-panel.tsv" do
        if p.Length >= 5 && p.[3] <> "" && p.[4] <> "" then panel.[key p.[0] p.[1] p.[2]] <- (p.[3], p.[4])

    // Words written whole by Claude carry their own panel sentence, rank and region.
    for p in read "claude-new-words.tsv" do
        if p.Length >= 9 && p.[0] = "M" then
            let k = key p.[1] p.[2] p.[3]
            if p.[6] <> "" && p.[7] <> "" && not (panel.ContainsKey k) then panel.[k] <- (p.[6], p.[7])

    let related = Dictionary<string, string list>()
    for p in read "claude-related.tsv" do
        if p.Length >= 3 then related.[p.[0] + "|" + p.[1]] <- p.[2].Split(',', StringSplitOptions.RemoveEmptyEntries) |> Array.map _.Trim() |> List.ofArray

    let mutable ranked = 0
    let mutable sentences = 0

    let result =
        entries
        |> List.map (fun e ->
            let ms =
                e.M
                |> List.mapi (fun i m ->
                    let pad = m @ List.replicate (max 0 (4 - m.Length)) ""
                    let region, rank =
                        match ranks.TryGetValue(key e.W e.T m.[0]) with
                        | true, (rank, region) ->
                            ranked <- ranked + 1
                            (match region with
                             | "BE" | "SR" | "OLD" | "AT" | "CH" -> region
                             | _ -> if List.contains pad.[3] [ "BE"; "SR"; "AT"; "CH" ] then pad.[3] else ""),
                            rank
                        | _ -> pad.[3], string (i + 1)
                    let pnl, pen =
                        match panel.TryGetValue(key e.W e.T m.[0]) with
                        | true, (nl, en) -> sentences <- sentences + 1; nl, en
                        | _ -> "", ""
                    [ pad.[0]; pad.[1]; pad.[2]; region; rank; pnl; pen ])
            let rel =
                match related.TryGetValue(e.W + "|" + e.T) with
                // Only words that had none left after filtering got a list: add it to what they had.
                | true, ws -> e.Rel @ ws
                | _ -> e.Rel
            { e with M = ms; Rel = rel })

    result, ranked, sentences

/// Claude's judgement of every entry (claude-judge.tsv: word, type, code, gloss or detail):
/// NOTNL drops the word; TYPE drops it when the word also exists as another type; WRONG keeps
/// the meaning but marks it OLD (only practised on request); SLUR removes the meaning;
/// ARTICLE corrects de/het.
let addJudge (dir: string) (entries: Out list) =
    let path = Path.Combine(dir, "claude-judge.tsv")

    if not (File.Exists path) then
        entries, 0
    else
        let rows = File.ReadLines path |> Seq.skip 1 |> Seq.map (fun l -> l.Split '\t') |> Seq.filter (fun p -> p.Length >= 4) |> List.ofSeq
        let betterGloss =
            rows
            |> List.filter (fun p -> p.[2] = "GLOSS" && p.Length >= 5 && p.[4].Trim() <> "")
            |> List.groupBy (fun p -> p.[0] + "|" + p.[1])
            |> List.map (fun (k, ps) -> k, ps |> List.map (fun p -> p.[3], p.[4].Trim()) |> Map.ofList)
            |> Map.ofList
        let codes = rows |> List.map (fun p -> (p.[0] + "|" + p.[1], p.[2]), p.[3]) |> List.groupBy fst |> List.map (fun (k, v) -> k, v |> List.map snd) |> Map.ofList
        let has w t c = codes.ContainsKey((w + "|" + t, c))
        let types = entries |> List.groupBy _.W |> List.map (fun (w, es) -> w, es.Length) |> Map.ofList
        let mutable changed = 0

        let result =
            entries
            |> List.choose (fun e ->
                let k = e.W + "|" + e.T
                if has e.W e.T "NOTNL" || has e.W e.T "NOTDE" || (has e.W e.T "TYPE" && types.[e.W] > 1) then
                    changed <- changed + 1
                    None
                else
                    let glosses c = codes.TryFind((k, c)) |> Option.defaultValue []
                    let wrong = set (glosses "WRONG")
                    // VULGAR keeps the meaning (it only gets no sentences); SLUR removes it.
                    let slur = set (glosses "SLUR")
                    // GLOSS rows: old gloss, then the better one in a fifth column.
                    let better = betterGloss.TryFind k |> Option.defaultValue Map.empty
                    let ms =
                        e.M
                        |> List.filter (fun m -> not (slur.Contains m.[0]))
                        |> List.map (fun m -> if wrong.Contains m.[0] && m.Length > 3 then m.[0] :: m.[1] :: m.[2] :: "OLD" :: List.skip 4 m else m)
                        |> List.map (fun m -> match better.TryFind m.[0] with | Some g -> g :: List.tail m | None -> m)
                    let a = match glosses "ARTICLE" with | [ x ] when List.contains x [ "de"; "het"; "der"; "die"; "das" ] -> Some x | _ -> e.A
                    if ms <> e.M || a <> e.A then changed <- changed + 1
                    if ms.IsEmpty then None else Some { e with M = ms; A = a })

        // A dropped entry often took the frequency of the real word with the same spelling
        // (the verb sondern, rare, before the conjunction sondern): that word takes its place.
        let firstAt = Dictionary<string, int>()
        let origAt = Dictionary<string, int>()
        entries
        |> List.iteri (fun i e ->
            if not (firstAt.ContainsKey e.W) then firstAt.[e.W] <- i
            origAt.[e.W + "|" + e.T] <- i)
        let keptFirst = HashSet<string>()

        let result =
            result
            |> List.map (fun e ->
                let own = float origAt.[e.W + "|" + e.T]
                // The first kept entry of a spelling moves up to where the spelling first was.
                let pos = if keptFirst.Add e.W then min own (float firstAt.[e.W] + 0.5) else own
                pos, e)
            |> List.sortBy fst
            |> List.map snd

        result, changed

/// The answer review (claude-answers.tsv: word, type, gloss, short answer, rank, flag), applied
/// after the judgement so the gloss is the final one. The short answer (one or two words) is
/// what is asked and checked; the rank orders the meanings; flag OLD marks a rare or obscure
/// meaning, practised only on request.
let addAnswers (dir: string) (entries: Out list) =
    let path = Path.Combine(dir, "claude-answers.tsv")

    if not (File.Exists path) then
        entries, 0
    else
        let rows = Dictionary<string, string * string * string>()
        for l in File.ReadLines path |> Seq.skip 1 do
            let p = l.Split '\t'
            if p.Length >= 4 then
                rows.[p.[0] + "|" + p.[1] + "|" + p.[2]] <- (p.[3].Trim(), (if p.Length > 4 then p.[4].Trim() else ""), (if p.Length > 5 then p.[5].Trim() else ""))

        let mutable n = 0

        let result =
            entries
            |> List.map (fun e ->
                let ms =
                    e.M
                    |> List.map (fun m ->
                        let pad = m @ List.replicate (max 0 (8 - m.Length)) ""
                        match rows.TryGetValue(e.W + "|" + e.T + "|" + pad.[0]) with
                        | true, (short, rank, flag) ->
                            n <- n + 1
                            let region = if flag = "OLD" && pad.[3] = "" then "OLD" elif flag = "" && pad.[3] = "OLD" then "" else pad.[3]
                            let rank = if fst (Int32.TryParse rank) then rank else pad.[4]
                            // The short answer only when it differs from the gloss.
                            let short = if short.ToLowerInvariant() = pad.[0].ToLowerInvariant() then "" else short
                            [ pad.[0]; pad.[1]; pad.[2]; region; rank; pad.[5]; pad.[6]; short ]
                        | _ -> m)
                // The order stays (items are numbered by it); the main meaning goes by rank.
                { e with M = ms })

        result, n

/// Sentences written by Claude for meanings that neither Wiktionary nor Tatoeba
/// illustrate: word, type, meaning (the English gloss), dutch, english, flag (tab-separated).
/// A meaning flagged "vulgar" is dropped when the word has others.
let addGenerated (file: string) (entries: Out list) =
    let rows = Dictionary<string, string * string * string>()

    // claude-sentences-extra.tsv (same folder, same columns) holds the sentences written for
    // full coverage; reviewed rows in claude-sentences.tsv win.
    let extra = Path.Combine(Path.GetDirectoryName(Path.GetFullPath file), "claude-sentences-extra.tsv")
    let lines = Seq.append (if File.Exists extra then File.ReadLines extra |> Seq.skip 1 else Seq.empty) (File.ReadLines file |> Seq.skip 1)

    for line in lines do
        match line.Split '\t' with
        | [| w; t; i; nl; en; flag |] -> rows.[w + "|" + t + "|" + i] <- (nl.Trim(), en.Trim(), flag.Trim())
        | [| w; t; i; nl; en |] -> rows.[w + "|" + t + "|" + i] <- (nl.Trim(), en.Trim(), "")
        | _ -> ()

    let mutable filled = 0
    let mutable dropped = 0

    let result =
        entries
        |> List.map (fun e ->
            let ms =
                e.M
                |> List.map (fun m ->
                    match rows.TryGetValue(e.W + "|" + e.T + "|" + m.[0]) with
                    // Review flags: offensive, wrong English, archaic or rejected meanings are
                    // not taught when the word has other meanings.
                    // Not a word of its own (a conjugated form or a name): never taught.
                    | true, (_, _, "form") -> dropped <- dropped + 1; None
                    | true, (_, _, ("vulgar" | "bad-gloss" | "rare" | "drop")) when e.M.Length > 1 -> dropped <- dropped + 1; None
                    | true, (_, _, "skip") -> Some m
                    | true, (_, _, ("vulgar" | "bad-gloss" | "drop")) -> Some m
                    // A reviewed replacement for a sentence that was ambiguous or wrong.
                    | true, (nl, en, "override") when nl <> "" && en <> "" -> filled <- filled + 1; Some(m.[0] :: nl :: en :: List.skip 3 m)
                    | true, (nl, en, _) when m.[1] = "" && nl <> "" && en <> "" -> filled <- filled + 1; Some(m.[0] :: nl :: en :: List.skip 3 m)
                    | _ -> Some m)
                |> List.choose id

            { e with M = ms; HasExamples = ms |> List.exists (fun x -> x.[1] <> "") })

    result |> List.filter (fun e -> not e.M.IsEmpty), filled, dropped

// ------------------------------------------------------------------ main

[<EntryPoint>]
let main argv =
    // "de" first: the German dictionary, without the Dutch Wiktionary (pass "-" for it).
    german <- argv.Length > 0 && argv.[0] = "de"
    let argv = if german then argv.[1..] else argv
    if argv.Length < 3 || argv.Length > 6 then
        eprintfn "usage: UnoLingo.Import <kaikki-nl.jsonl.gz> <nl_50k.txt> <out.json.gz> [nlwiktionary.jsonl.gz] [tatoeba-dir] [claude-sentences.tsv]"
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
        // German only: das Nein, das Ja are mostly the interjection with a capital.
        let interjections = HashSet<string>()
        // A recording per word (also for forms such as liep): its path on Wikimedia Commons.
        // Netherlands first, then recordings without a region, Belgian ones last.
        let audioOf = Dictionary<string, int * string>()
        let commons = "https://upload.wikimedia.org/wikipedia/commons/"

        let addAudio (w: string) (el: JsonElement) =
            for snd in arr el "sounds" do
                match str snd "mp3_url" with
                | Some url when url.StartsWith commons ->
                    let tags = tagsOf snd
                    let rank =
                        if tags.Contains "Netherlands" then 0
                        elif tags.Contains "Belgium" || tags.Contains "Austria" || tags.Contains "Switzerland" then 2
                        else 1
                    let key = w.ToLowerInvariant()

                    match audioOf.TryGetValue key with
                    | true, (r, _) when r <= rank -> ()
                    | _ -> audioOf.[key] <- (rank, url.Substring commons.Length)
                | _ -> ()

        let functionPos = set [ "pron"; "article"; "prep"; "conj"; "det"; "num"; "particle"; "postp"; "circumpos"; "contraction"; "prep_phrase" ]

        while not (isNull line) do
            read <- read + 1
            use doc = JsonDocument.Parse line

            str doc.RootElement "word" |> Option.iter (fun w -> addAudio w doc.RootElement)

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
                if p = "intj" && living then interjections.Add w |> ignore
            | _ -> ()

            match parseEntry doc.RootElement with
            | Some e ->
                let key = e.W + "-" + e.T

                match byKey.TryGetValue key with
                | true, existing when existing.Etym <= e.Etym -> ()
                | _ -> byKey.[key] <- e
            | None -> ()

            line <- reader.ReadLine()

        // Optional: the Dutch Wiktionary adds words the English edition doesn't have.
        let mutable addedNl = 0

        // Words that are also names (Carter, Spencer): subtitles count the name.
        let nameLemmas = HashSet<string>()
        let nlLinks = Dictionary<string, string list * string list * string list>()
        let knownForms = HashSet<string>(byKey.Values |> Seq.collect _.AllForms)

        if argv.Length >= 4 && argv.[3] <> "-" then
            use nlInput = new GZipStream(File.OpenRead argv.[3], CompressionMode.Decompress)
            use nlReader = new StreamReader(nlInput)
            let mutable nlLine = nlReader.ReadLine()

            while not (isNull nlLine) do
                use doc = JsonDocument.Parse nlLine

                match str doc.RootElement "word", str doc.RootElement "pos" with
                | Some w, Some "name" -> nameLemmas.Add(w.ToLowerInvariant()) |> ignore
                | _ -> ()

                match str doc.RootElement "word", str doc.RootElement "pos" |> Option.bind posCode with
                | Some w, Some t ->
                    let el = doc.RootElement
                    let ss = arr el "senses"
                    nlLinks.[w + "-" + t] <- (wordList el ss "synonyms", wordList el ss "antonyms", wordList el ss "related")
                | _ -> ()

                match parseNlEntry doc.RootElement with
                // Only words the English edition lacks completely: not another word type of a
                // known word (ik as a noun) and not a form of one (dieren, spullen).
                | Some e when not (allLemmas.Contains e.W) && not (knownForms.Contains e.W) ->
                    byKey.[e.W + "-" + e.T] <- e
                    addedNl <- addedNl + 1
                | _ -> ()

                nlLine <- nlReader.ReadLine()

        // Common words both Wiktionaries lack (keus, immers, hersens), written by Claude from the
        // subtitle frequency list (claude-new-words.tsv): E rows are entries, M rows meanings.
        let mutable addedNew = 0

        if argv.Length = 6 then
            let path = Path.Combine(Path.GetDirectoryName(Path.GetFullPath argv.[5]), "claude-new-words.tsv")
            if File.Exists path then
                let rows = File.ReadLines path |> Seq.skip 1 |> Seq.map (fun l -> l.Split '\t') |> List.ofSeq
                let meanings =
                    rows
                    |> List.filter (fun p -> p.Length >= 7 && p.[0] = "M")
                    |> List.groupBy (fun p -> p.[1] + "-" + p.[2])
                    |> Map.ofList
                let opt (s: string) = if s = "" then None else Some s

                for p in rows |> List.filter (fun p -> p.Length >= 6 && p.[0] = "E") do
                    let w, t = p.[1], p.[2]
                    let key = w + "-" + t
                    match meanings.TryFind key with
                    | Some ms when not (byKey.ContainsKey key) ->
                        let forms = p.[5].Split(',') |> Array.map _.Trim() |> List.ofArray
                        let article, alt =
                            match p.[3] with
                            | "de, het" -> Some "de", Some "het"
                            | "het, de" -> Some "het", Some "de"
                            | a -> opt a, None
                        byKey.[key] <-
                            { T = t
                              W = w
                              A = (if t = "zn" || t = "fw" then article else None)
                              AA = (if t = "zn" then alt else None)
                              Pl = (if t = "zn" then opt p.[4] else None)
                              // gloss, example, translation, region (the panel follows in addReview)
                              M = ms |> List.map (fun m -> [ m.[3]; m.[4]; m.[5]; (if m.Length > 8 then m.[8] else "") ])
                              F = (if (t = "ww" && forms.Length = (if german then 12 else 8)) || (t = "bn" && forms.Length = (if german then 2 else 3)) then forms else [])
                              Ipa = None
                              Et = None
                              AllForms = w :: (forms @ Option.toList (opt p.[4])) |> List.filter ((<>) "")
                              HasExamples = true
                              Etym = 0
                              FromNl = false
                              Syn = []
                              Ant = []
                              Rel = [] }
                        addedNew <- addedNew + 1
                    | _ -> ()

        printfn "added %d words written by Claude" addedNew

        // Freundin: "female equivalent of Freund" becomes "female friend".
        if german then
            for KeyValue(k, e) in List.ofSeq (byKey |> Seq.map id) do
                if e.M |> List.exists (fun m -> m.[0].StartsWith "female:") then
                    let m =
                        e.M
                        |> List.choose (fun m ->
                            if m.[0].StartsWith "female:" then
                                match byKey.TryGetValue(m.[0].Substring 7 + "-zn") with
                                | true, male when not male.M.IsEmpty && not (male.M.Head.[0].StartsWith "female:") ->
                                    let g = male.M.Head.[0].Split(',').[0].Trim()
                                    Some("female " + g :: List.tail m)
                                | _ -> None
                            else Some m)
                    if m.IsEmpty then byKey.Remove k |> ignore else byKey.[k] <- { e with M = m }

        let entries = List.ofSeq byKey.Values
        let lemmaPos = entries |> List.countBy _.W |> Map.ofList
        let germanArticleForms = set [ "einen"; "seinen"; "deinen"; "keinen"; "einem"; "einer"; "eines" ]

        // German nouns are capitalised, but the subtitle list is in lower case: Zeit and zeit,
        // Leben and leben share one count. Tatoeba's sentences say how it splits (the first
        // word of a sentence does not count, it is always capitalised).
        let caseCount = Dictionary<string, int>()
        let lowCount = Dictionary<string, int>()

        if german && argv.Length >= 5 then
            let wordRe = Regex(@"\p{L}+")

            for l in File.ReadLines(Path.Combine(argv.[4], "deu_sentences.tsv")) do
                match l.Split '\t' with
                | [| _; _; text |] ->
                    // Only words right after a lower-case word: after a quote or a colon a
                    // capital says nothing („Ja“, sagte er).
                    let ms = wordRe.Matches text |> Array.ofSeq

                    for i in 1 .. ms.Length - 1 do
                      let prev = ms.[i - 1]
                      let between = text.Substring(prev.Index + prev.Length, ms.[i].Index - prev.Index - prev.Length)

                      if Char.IsLower prev.Value.[0] && between = " " then
                        let w = ms.[i].Value
                        caseCount.[w] <- (match caseCount.TryGetValue w with | true, n -> n | _ -> 0) + 1
                        let k = w.ToLowerInvariant()
                        lowCount.[k] <- (match lowCount.TryGetValue k with | true, n -> n | _ -> 0) + 1
                      else ()
                | _ -> ()

        let caseShare (w: string) =
            if not german then 1.0
            else
                match lowCount.TryGetValue(w.ToLowerInvariant()) with
                | true, total ->
                    let n = match caseCount.TryGetValue w with | true, n -> n | _ -> 0
                    (float n + 0.5) / (float total + 1.0)
                | _ -> if Char.IsUpper w.[0] then 0.5 else 1.0

        let lemmaFreq (w: string) =
            match freq.TryGetValue(w.ToLowerInvariant()) with
            | true, n -> int64 (float n * caseShare w)
            | _ -> 0L
        let formsMassRaw (e: Out) (skip: string -> bool) =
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

        // German: a form that belongs to a more common word does not count for this one
        // (hat is haben, not haten; einen is ein, not the verb einen).
        let formsMass (e: Out) (skip: string -> bool) =
            if not german then formsMassRaw e skip
            else
                let own = lemmaFreq e.W
                formsMassRaw e (fun f -> skip f || (f <> e.W && (match formOfOther.TryGetValue f with | true, owner -> owner > own | _ -> false)))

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

            if Environment.GetEnvironmentVariable "UNOLINGO_DEBUG" = e.W then
                eprintfn "debug %s/%s own=%d rest=%d function=%b verbMass=%A formOfOther=%A lemmaPos=%d main=%s share=%f" e.W e.T own rest (functionLemmas.Contains e.W) (match verbMass.TryGetValue e.W with | true, m -> Some m | _ -> None) (match formOfOther.TryGetValue e.W with | true, m -> Some m | _ -> None) lemmaPos.[e.W] mainOfLemma.[e.W] (caseShare e.W)

            if german && e.T = "zn" && (functionLemmas.Contains(e.W.ToLowerInvariant()) || interjections.Contains(e.W.ToLowerInvariant())) && caseShare e.W < 0.8 then
                // das Nein, das Ich: mostly the function word, written with a capital.
                (own + rest) / 200L
            elif german && e.T = "ww" && germanArticleForms.Contains e.W then
                // einen, seinen: nearly always the article or pronoun, rarely the verb.
                (own + rest) / 50L
            elif e.FromNl && nameLemmas.Contains e.W then
                (own + rest) / 20L
            elif e.T <> "ww" && e.T <> "fw" && not (german && e.T = "bw") && functionLemmas.Contains e.W then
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
                 // German pronouns list each other as forms (ich: du, er…): each is a word of its own.
                 && not (german && e.T = "fw")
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

        let ranked, filled =
            if argv.Length >= 5 then addSentences (loadTatoeba argv.[4]) ranked else ranked, 0

        // Articles Wiktionary has wrong.
        let articleFixes = Map.ofList [ "slimmerik", "de" ]

        let ranked =
            ranked
            |> List.map (fun e ->
                match articleFixes.TryFind e.W with
                | Some a when e.T = "zn" -> { e with A = Some a; AA = None }
                | _ -> e)

        let ranked, generated, dropped =
            if argv.Length = 6 then addGenerated argv.[5] ranked else ranked, 0, 0

        let ranked, reviewedMeanings, panelSentences =
            if argv.Length = 6 then addReview (Path.GetDirectoryName(Path.GetFullPath argv.[5])) ranked else ranked, 0, 0

        printfn "review: %d meanings ranked, %d answer-panel sentences" reviewedMeanings panelSentences

        let ranked, judged =
            if argv.Length = 6 then addJudge (Path.GetDirectoryName(Path.GetFullPath argv.[5])) ranked else ranked, 0

        printfn "judgement: %d entries removed or corrected" judged

        let ranked, answers =
            if argv.Length = 6 then addAnswers (Path.GetDirectoryName(Path.GetFullPath argv.[5])) ranked else ranked, 0

        printfn "answers: %d meanings with a reviewed answer" answers

        // Keep only links to words Uno Lingo has, most common first; both Wiktionaries count.
        let rankOf = Dictionary<string, int>()
        ranked |> List.iteri (fun i e -> if not (rankOf.ContainsKey e.W) then rankOf.[e.W] <- i)

        let tidy (e: Out) (words: string list) (n: int) =
            words
            |> List.distinct
            |> List.filter (fun w -> w <> e.W && rankOf.ContainsKey w)
            |> List.sortBy (fun w -> rankOf.[w])
            |> List.truncate n

        let ranked =
            ranked
            |> List.map (fun e ->
                let nSyn, nAnt, nRel =
                    match nlLinks.TryGetValue(e.W + "-" + e.T) with
                    | true, v -> v
                    | _ -> [], [], []

                let syn = tidy e (e.Syn @ nSyn) 8
                let ant = tidy e (e.Ant @ nAnt) 5
                let rel = tidy e (e.Rel @ nRel) 40 |> List.filter (fun w -> not (List.contains w syn || List.contains w ant)) |> List.truncate 10
                { e with Syn = syn; Ant = ant; Rel = rel })

        // Other correct forms, checked against the OpenTaal word list (alt-forms.tsv: word, type,
        // form key, form): ordes next to orden, vraagde next to vroeg.
        let altForms = Dictionary<string, string list>()
        if argv.Length = 6 then
            let path = Path.Combine(Path.GetDirectoryName(Path.GetFullPath argv.[5]), "alt-forms.tsv")
            if File.Exists path then
                for l in File.ReadLines path |> Seq.skip 1 do
                    match l.Split '\t' with
                    | [| w; t; k; v |] ->
                        let key = w + "|" + t
                        let have = match altForms.TryGetValue key with | true, xs -> xs | _ -> []
                        altForms.[key] <- have @ [ k + ":" + v ]
                    | _ -> ()
        printfn "alternative forms for %d entries" altForms.Count

        let json =
            JsonArray(
                ranked
                |> List.map (fun e ->
                    let o = JsonObject()
                    o.["t"] <- JsonValue.Create e.T
                    o.["w"] <- JsonValue.Create e.W
                    // A functiewoord keeps its class (voegwoord) where nouns keep their article.
                    e.A |> Option.iter (fun a -> o.[(if e.T = "fw" then "wc" else "a")] <- JsonValue.Create a)
                    e.AA |> Option.iter (fun a -> o.["aa"] <- JsonValue.Create a)
                    e.Pl |> Option.iter (fun p -> o.["pl"] <- JsonValue.Create p)
                    o.["m"] <- JsonArray(e.M |> List.map (fun m -> JsonArray(m |> List.map (fun s -> JsonValue.Create s :> JsonNode) |> Array.ofList) :> JsonNode) |> Array.ofList)
                    if not e.F.IsEmpty then
                        o.["f"] <- JsonArray(e.F |> List.map (fun s -> JsonValue.Create s :> JsonNode) |> Array.ofList)
                    e.Ipa |> Option.iter (fun i -> o.["ipa"] <- JsonValue.Create i)
                    e.Et |> Option.iter (fun x -> o.["et"] <- JsonValue.Create x)
                    let list (key: string) (ws: string list) =
                        if not ws.IsEmpty then
                            o.[key] <- JsonArray(ws |> List.map (fun s -> JsonValue.Create s :> JsonNode) |> Array.ofList)
                    list "syn" e.Syn
                    list "ant" e.Ant
                    list "rel" e.Rel
                    match altForms.TryGetValue(e.W + "|" + e.T) with
                    | true, xs -> list "alt" xs
                    | _ -> ()
                    o :> JsonNode)
                |> Array.ofList)

        // Recordings only for words the app shows: lemmas, plurals and forms.
        let shown = HashSet<string>()

        for e in ranked do
            shown.Add(e.W.ToLowerInvariant()) |> ignore
            e.Pl |> Option.iter (fun p -> shown.Add(p.ToLowerInvariant()) |> ignore)
            for x in e.F do
                if not (String.IsNullOrEmpty x) then shown.Add(x.ToLowerInvariant()) |> ignore

        let audio = JsonObject()

        for KeyValue(w, (_, path)) in audioOf |> Seq.sortBy (fun kv -> kv.Key) do
            if shown.Contains w then audio.[w] <- JsonValue.Create path

        printfn "recordings: %d words" audio.Count

        let root = JsonObject()
        root.["audio"] <- audio
        if german then root.["lang"] <- JsonValue.Create "de"

        root.["_source"] <-
            JsonValue.Create(
                if german then
                    "Wiktionary (CC BY-SA 4.0) via kaikki.org; sentences from Tatoeba (CC BY 2.0 FR); recordings from Wikimedia Commons (CC BY-SA, see each file page); order from FrequencyWords de_50k (OpenSubtitles 2018)"
                else
                    "Wiktionary (CC BY-SA 4.0) via kaikki.org; recordings from Wikimedia Commons (CC BY-SA, see each file page); order from FrequencyWords nl_50k (OpenSubtitles 2018)"
            )
        root.["words"] <- json

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath argv.[2])) |> ignore
        use out = new GZipStream(File.Create argv.[2], CompressionLevel.SmallestSize)
        use writer = new Utf8JsonWriter(out, JsonWriterOptions(Encoder = Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping))
        root.WriteTo writer
        writer.Flush()

        let count t = ranked |> List.filter (fun e -> e.T = t) |> List.length
        printfn "read %d Wiktionary entries, kept %d words (ww %d, zn %d, bn %d, bw %d)" read ranked.Length (count "ww") (count "zn") (count "bn") (count "bw")
        printfn "functiewoorden: %d" (count "fw")
        printfn "added %d words from the Dutch Wiktionary, %d example sentences from Tatoeba" addedNl filled
        printfn "%d sentences written by Claude, %d flagged meanings dropped" generated dropped
        printfn "meanings with an example: %d of %d" (ranked |> List.sumBy (fun e -> e.M |> List.filter (fun m -> m.[1] <> "") |> List.length)) (ranked |> List.sumBy (fun e -> e.M.Length))
        printfn "top 30: %s" (ranked |> List.truncate 30 |> List.map (fun e -> e.W + "/" + e.T) |> String.concat ", ")
        0
