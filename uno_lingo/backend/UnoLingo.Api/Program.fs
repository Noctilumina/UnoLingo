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

/// Home Assistant's Ingress proxy always connects from this address.
let ingressProxy = IPAddress.Parse "172.30.32.2"

let identitySource () =
    match Environment.GetEnvironmentVariable "UNOLINGO_DEV_USER" with
    | null
    | "" -> Ingress
    | name -> DevUser name

let currentUser (source: IdentitySource) (ctx: HttpContext) =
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

let api (source: IdentitySource) (dict: Dictionary.Dictionary) : HttpHandler =
    let u = withUser source

    subRoute
        "/api"
        (choose
            [ GET >=> route "/health" >=> json {| status = "ok" |}
              GET >=> route "/me" >=> u json
              GET >=> route "/overview" >=> u (Handlers.overview dict)
              GET >=> route "/settings" >=> u Handlers.getSettings
              PUT >=> route "/settings" >=> u Handlers.putSettings
              GET >=> routef "/types/%s/words" (fun t -> u (fun user -> Handlers.wordList dict user t))
              GET >=> routef "/entries/%s" (fun id -> u (fun user -> Handlers.entry dict user id))
              POST >=> routef "/entries/%s/known" (fun id -> u (fun user -> Handlers.setKnown dict user id))
              GET >=> routef "/lemmas/%s" (fun l -> u (fun user -> Handlers.lemma dict user l))
              GET >=> route "/search" >=> Handlers.search dict
              GET >=> route "/recent" >=> u (Handlers.recent dict)
              POST >=> route "/practice/next" >=> u (Handlers.nextExercise dict)
              POST >=> route "/practice/answer" >=> u (Handlers.answer dict)
              POST >=> route "/practice/skip" >=> u (Handlers.skip dict)
              GET >=> routef "/sessions/%s" (fun id -> u (fun user -> Handlers.sessionSummary dict user id))
              setStatusCode 404 >=> json {| error = "not found" |} ])

/// In add-on mode only the Ingress proxy (and the container itself) may talk to us.
let onlyFromIngress (app: IApplicationBuilder) =
    app.Use(fun (ctx: HttpContext) (next: RequestDelegate) ->
        let remote = ctx.Connection.RemoteIpAddress

        let allowed =
            not (isNull remote)
            && (IPAddress.IsLoopback remote || remote.MapToIPv4().Equals ingressProxy)

        if allowed then
            next.Invoke ctx
        else
            ctx.Response.StatusCode <- 403
            Threading.Tasks.Task.CompletedTask)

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
    // The Wiktionary import when present, otherwise the small hand-made sample.
    let seedDir = IO.Path.Combine(AppContext.BaseDirectory, "seed")
    let dictPath = [ "dictionary.json.gz"; "words.json" ] |> List.map (fun f -> IO.Path.Combine(seedDir, f)) |> List.find IO.File.Exists
    let dict = Dictionary.load dictPath
    printfn "Uno Lingo: %d words from %s" dict.Entries.Length (IO.Path.GetFileName dictPath)
    builder.Services.AddGiraffe() |> ignore
    let app = builder.Build()

    if source = Ingress then
        onlyFromIngress app |> ignore

    // The Svelte app is served from wwwroot; unknown non-API paths get index.html.
    // index.html must never be cached, or the browser keeps an old app after an update.
    // Everything under assets/ has a content hash in its name and may be cached.
    let noCacheForIndex (ctx: Microsoft.AspNetCore.StaticFiles.StaticFileResponseContext) =
        if ctx.File.Name = "index.html" then
            ctx.Context.Response.Headers.CacheControl <- "no-cache"

    app.UseDefaultFiles().UseStaticFiles(StaticFileOptions(OnPrepareResponse = noCacheForIndex)) |> ignore
    app.UseGiraffe(api source dict)
    app.MapFallbackToFile("index.html", StaticFileOptions(OnPrepareResponse = noCacheForIndex)) |> ignore

    app.Run()
    0
