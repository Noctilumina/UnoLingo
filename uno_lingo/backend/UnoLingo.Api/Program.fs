module UnoLingo.Api.Program

open System
open System.Net
open Microsoft.AspNetCore.Builder
open Microsoft.AspNetCore.Hosting
open Microsoft.AspNetCore.Http
open Microsoft.Extensions.DependencyInjection
open Microsoft.Extensions.Hosting
open Giraffe
open UnoLingo.Core
open UnoLingo.Core.Users

let identitySource () =
    match Environment.GetEnvironmentVariable "UNOLINGO_DEV_USER" with
    | null
    | "" -> Ingress
    | name -> DevUser name

let currentUser (source: IdentitySource) (ctx: HttpContext) =
    match ctx.Items.TryGetValue Auth.userKey with
    | true, (:? User as user) -> Some user // signed in on the own address
    | _ ->
        let remote = ctx.Connection.RemoteIpAddress

        // User headers are only trusted from Home Assistant's ingress proxy (or locally).
        if source = Ingress && not (Auth.isIngress remote || IPAddress.IsLoopback remote) then
            None
        else
            Users.resolve source (fun name ->
                match ctx.Request.Headers.TryGetValue name with
                | true, values when values.Count > 0 -> Some(values.[0])
                | _ -> None)

/// Runs `handler` with the signed-in user, or answers 401.
let withUser (source: IdentitySource) (handler: User -> HttpHandler) : HttpHandler =
    fun next ctx ->
        match currentUser source ctx with
        | Some user -> handler user next ctx
        | None -> (setStatusCode 401 >=> json {| error = "not signed in" |}) next ctx

/// The course a request is for: the X-Course header the app sends ("nl" or "de"), Dutch by default.
let courseOf (ctx: HttpContext) =
    match ctx.Request.Headers.TryGetValue "X-Course" with
    | true, v when v.Count > 0 -> v.[0]
    | _ -> ctx.TryGetQueryStringValue "course" |> Option.defaultValue "nl"

let api (source: IdentitySource) (options: Auth.Options) (dicts: Map<string, Dictionary.Dictionary>) : HttpHandler =
    let u = withUser source

    // Developer tools: always when running locally, otherwise for the accounts in the developers option
    // (user name, display name or Home Assistant user id; the own address only knows the last two).
    let developer (user: User) =
        (match source with
         | DevUser _ -> true
         | Ingress -> false)
        || options.Developers
           |> List.exists (fun d ->
               String.Equals(d, user.Id, StringComparison.OrdinalIgnoreCase)
               || String.Equals(d, user.Name, StringComparison.OrdinalIgnoreCase)
               || String.Equals(d, user.DisplayName, StringComparison.OrdinalIgnoreCase))

    let routes (dict: Dictionary.Dictionary) =
      subRoute
        "/api"
        (choose
            [ GET >=> route "/health" >=> json {| status = "ok" |}
              GET >=> route "/me" >=> u (fun user -> json {| id = user.Id; name = user.Name; displayName = user.DisplayName; developer = developer user |})
              GET >=> route "/overview" >=> u (Handlers.overview dict)
              GET >=> route "/settings" >=> u Handlers.getSettings
              PUT >=> route "/settings" >=> u Handlers.putSettings
              GET >=> routef "/types/%s/words" (fun t -> u (fun user -> Handlers.wordList dict user t))
              GET >=> routef "/entries/%s" (fun id -> u (fun user -> Handlers.entry dict user id))
              POST >=> routef "/entries/%s/known" (fun id -> u (fun user -> Handlers.setKnown dict user id))
              GET >=> routef "/topo/progress/%s" (fun area -> u (fun user -> Handlers.topoProgress user area))
              POST >=> route "/topo/answer" >=> u (fun user -> Handlers.topoAnswer user)
              POST >=> routef "/entries/%s/next" (fun id -> u (fun user -> Handlers.setNextUp dict user id))
              GET >=> routef "/lemmas/%s" (fun l -> u (fun user -> Handlers.lemma dict user l))
              GET >=> route "/search" >=> Handlers.search dict
              GET >=> route "/lookup" >=> Handlers.lookup dict
              GET >=> route "/recent" >=> u (Handlers.recent dict)
              POST >=> route "/practice/next" >=> u (Handlers.nextExercise dict)
              POST >=> route "/practice/answer" >=> u (Handlers.answer dict)
              POST >=> route "/practice/skip" >=> u (Handlers.skip dict)
              PUT >=> routef "/flags/%s" (fun id -> u (fun user -> Handlers.saveFlag user id))
              DELETE >=> routef "/flags/%s" (fun id -> u (fun user -> Handlers.deleteFlag user id))
              GET >=> route "/flags" >=> Handlers.listFlags
              GET >=> routef "/sessions/%s" (fun id -> u (fun user -> Handlers.sessionSummary dict user id))
              setStatusCode 404 >=> json {| error = "not found" |} ])

    fun next ctx ->
        let dict = dicts.TryFind(courseOf ctx) |> Option.defaultValue dicts.["nl"]
        routes dict next ctx

/// In add-on mode: the ingress panel (and the container itself) pass; the own address needs a
/// sign-in session (when public_url and ha_url are set); everything else is refused.
let gate (auth: Auth.HaAuth) (app: IApplicationBuilder) =
    app.Use(fun (ctx: HttpContext) (next: RequestDelegate) ->
        task {
            let remote = ctx.Connection.RemoteIpAddress
            let path = ctx.Request.Path

            if Auth.isIngress remote || (not (isNull remote) && IPAddress.IsLoopback remote) then
                return! next.Invoke ctx
            elif not auth.Enabled then
                ctx.Response.StatusCode <- 403
            elif Auth.isPublic path then
                return! next.Invoke ctx
            else
                match! auth.ValidSessionAsync ctx with
                | Some user ->
                    ctx.Items.[Auth.userKey] <- user
                    return! next.Invoke ctx
                | None when path.StartsWithSegments(PathString "/api") -> ctx.Response.StatusCode <- 401
                | None -> ctx.Response.Redirect "/auth/login"
        }
        :> Threading.Tasks.Task)

let authRoutes (auth: Auth.HaAuth) : HttpHandler =
    let run (f: HttpContext -> Threading.Tasks.Task) : HttpHandler =
        fun _ ctx ->
            task {
                do! f ctx
                return Some ctx
            }

    choose
        [ GET >=> route "/auth/login" >=> run auth.Login
          GET >=> route "/auth/callback" >=> run auth.CallbackAsync
          GET >=> route "/auth/logout" >=> run auth.Logout ]

[<EntryPoint>]
let main args =
    let source = identitySource ()
    let builder = WebApplication.CreateBuilder(args)

    // Same conventions as the Life add-on: LISTEN_URLS, DATA_DIR, and /data inside
    // Home Assistant (persistent and part of its backups).
    match Environment.GetEnvironmentVariable "LISTEN_URLS" with
    | null | "" -> ()
    | urls -> builder.WebHost.UseUrls(urls) |> ignore

    let dataDir =
        match Environment.GetEnvironmentVariable "DATA_DIR" with
        | null | "" when IO.Directory.Exists "/data" -> "/data"
        | null | "" -> IO.Path.Combine(builder.Environment.ContentRootPath, "data")
        | dir -> dir

    Db.init dataDir
    let options = Auth.loadOptions dataDir
    let auth = Auth.HaAuth(options, new Net.Http.HttpClient(Timeout = TimeSpan.FromSeconds 20.0), printfn "%s")

    if auth.Enabled then
        printfn "Uno Lingo: own address %s, sign-in via %s" options.PublicUrl.Value options.HaUrl.Value
    // The Wiktionary import when present, otherwise the small hand-made sample.
    let seedDir = IO.Path.Combine(AppContext.BaseDirectory, "seed")
    let dictPath = [ "dictionary.json.gz"; "words.json" ] |> List.map (fun f -> IO.Path.Combine(seedDir, f)) |> List.find IO.File.Exists
    let dict = Dictionary.load dictPath
    // The first search should be as quick as the rest.
    Handlers.warmSearch dict
    printfn "Uno Lingo: %d words from %s" dict.Entries.Length (IO.Path.GetFileName dictPath)
    // German, when its dictionary is there.
    let dePath = IO.Path.Combine(seedDir, "dictionary-de.json.gz")

    let dicts =
        if IO.File.Exists dePath then
            let de = Dictionary.load dePath
            Handlers.warmSearch de
            printfn "Uno Lingo: %d German words" de.Entries.Length
            Map.ofList [ "nl", dict; "de", de ]
        else
            Map.ofList [ "nl", dict ]
    builder.Services.AddGiraffe() |> ignore
    let app = builder.Build()

    if source = Ingress then
        gate auth app |> ignore

    // The Svelte app is served from wwwroot; unknown non-API paths get index.html.
    // index.html must never be cached, or the browser keeps an old app after an update.
    // Everything under assets/ has a content hash in its name and may be cached.
    let noCacheForIndex (ctx: Microsoft.AspNetCore.StaticFiles.StaticFileResponseContext) =
        if ctx.File.Name = "index.html" then
            ctx.Context.Response.Headers.CacheControl <- "no-cache"

    app.UseDefaultFiles().UseStaticFiles(StaticFileOptions(OnPrepareResponse = noCacheForIndex)) |> ignore
    app.UseGiraffe(choose [ authRoutes auth; api source options dicts ])
    app.MapFallbackToFile("index.html", StaticFileOptions(OnPrepareResponse = noCacheForIndex)) |> ignore

    app.Run()
    0
