/// Sign-in for the app's own address (e.g. https://unolingo.example.duckdns.org), the same way as
/// the Life add-on: the user logs in on Home Assistant's own login page (OAuth, so the app never sees a
/// password, and Home Assistant's two-factor applies), and the app keeps its own session cookie. Every
/// 12 hours the session is re-checked with Home Assistant (refresh token), so revoking the app in your
/// Home Assistant profile signs it out. Unlike Life, Uno Lingo also asks Home Assistant who signed in,
/// so progress is the same through the sidebar and through the own address.
/// Requests that come through Home Assistant's ingress panel are already authenticated and pass.
/// Without the public_url and ha_url options (development, or sidebar only) sign-in is off.
module UnoLingo.Api.Auth

open System
open System.IO
open System.Net
open System.Net.Http
open System.Net.WebSockets
open System.Security.Cryptography
open System.Text
open System.Text.Json
open System.Threading
open System.Threading.Tasks
open Microsoft.AspNetCore.Http
open UnoLingo.Core.Users

/// The add-on's options (set in Home Assistant, written to /data/options.json by the Supervisor).
type Options =
    { PublicUrl: string option
      HaUrl: string option
      /// Accounts (user name or display name) that see the developer tools, comma separated in the option.
      Developers: string list }

let loadOptions (dataDir: string) =
    let path = Path.Combine(dataDir, "options.json")

    let read (doc: JsonDocument) (name: string) =
        match doc.RootElement.TryGetProperty name with
        | true, v when v.ValueKind = JsonValueKind.String && not (String.IsNullOrWhiteSpace(v.GetString())) ->
            Some(v.GetString().Trim().TrimEnd('/'))
        | _ -> None

    if File.Exists path then
        use doc = JsonDocument.Parse(File.ReadAllText path)

        { PublicUrl = read doc "public_url"
          HaUrl = read doc "ha_url"
          Developers =
            read doc "developers"
            |> Option.map (fun s -> s.Split(',', StringSplitOptions.RemoveEmptyEntries ||| StringSplitOptions.TrimEntries) |> List.ofArray)
            |> Option.defaultValue [] }
    else
        { PublicUrl = None; HaUrl = None; Developers = [] }

let cookieName = "unolingo_session"
let private stateCookie = "unolingo_auth_state"
let private recheck = TimeSpan.FromHours 12.0
let private lifetime = TimeSpan.FromDays 180.0

/// The Supervisor proxies ingress requests from this address.
let private supervisor = IPAddress.Parse "172.30.32.2"

let isIngress (remote: IPAddress) =
    not (isNull remote)
    && (if remote.IsIPv4MappedToIPv6 then remote.MapToIPv4() else remote).Equals supervisor

/// Paths that must work before signing in: sign-in itself, and what browsers need to install the app.
let isPublic (path: PathString) =
    path.StartsWithSegments(PathString "/auth")
    || path.StartsWithSegments(PathString "/assets")
    || path.StartsWithSegments(PathString "/icons")
    || path.Value = "/manifest.webmanifest"
    || path.Value = "/sw.js"
    || path.Value = "/logo.svg"

let hash (sessionId: string) =
    Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes sessionId))

/// The signed-in user of this request, put there by the middleware.
let userKey = "unolingo.user"

type HaAuth(options: Options, http: HttpClient, log: string -> unit) =
    let publicUrl = options.PublicUrl |> Option.defaultValue ""
    let haUrl = options.HaUrl |> Option.defaultValue ""
    let clientId = publicUrl + "/"
    let redirectUri = publicUrl + "/auth/callback"
    let tokenUrl = haUrl + "/auth/token"

    let tokenRequest (fields: (string * string) list) =
        http.PostAsync(tokenUrl, new FormUrlEncodedContent(fields |> List.map (fun (k, v) -> Collections.Generic.KeyValuePair(k, v))))

    /// Asks Home Assistant who the access token belongs to (websocket "auth/current_user").
    let currentUser (accessToken: string) : Task<User option> =
        task {
            use ws = new ClientWebSocket()
            use cts = new CancellationTokenSource(TimeSpan.FromSeconds 15.0)
            let wsUrl = Uri(Text.RegularExpressions.Regex.Replace(haUrl, "^http", "ws") + "/api/websocket")
            do! ws.ConnectAsync(wsUrl, cts.Token)

            let receive () =
                task {
                    let buffer = Array.zeroCreate<byte> 65536
                    use ms = new MemoryStream()
                    let mutable finished = false

                    while not finished do
                        let! r = ws.ReceiveAsync(ArraySegment buffer, cts.Token)
                        ms.Write(buffer, 0, r.Count)
                        finished <- r.EndOfMessage

                    return JsonDocument.Parse(ms.ToArray())
                }

            let send (o: obj) =
                ws.SendAsync(ArraySegment(JsonSerializer.SerializeToUtf8Bytes o), WebSocketMessageType.Text, true, cts.Token)

            use! _required = receive ()
            do! send {| ``type`` = "auth"; access_token = accessToken |}
            use! authReply = receive ()

            if authReply.RootElement.GetProperty("type").GetString() <> "auth_ok" then
                return None
            else
                do! send {| id = 1; ``type`` = "auth/current_user" |}
                use! reply = receive ()

                match reply.RootElement.TryGetProperty "result" with
                | true, r when r.ValueKind = JsonValueKind.Object ->
                    let id = r.GetProperty("id").GetString()
                    let name = match r.TryGetProperty "name" with | true, n when n.ValueKind = JsonValueKind.String -> n.GetString() | _ -> id
                    return Some { Id = id; Name = name; DisplayName = name }
                | _ -> return None
        }

    member _.Enabled = options.PublicUrl.IsSome && options.HaUrl.IsSome

    /// The signed-in user of a session cookie, re-checked with Home Assistant every 12 hours.
    member _.ValidSessionAsync(ctx: HttpContext) : Task<User option> =
        task {
            match ctx.Request.Cookies.TryGetValue cookieName with
            | true, id when not (String.IsNullOrEmpty id) ->
                match Db.authSession (hash id) with
                | Some s when DateTimeOffset.UtcNow - s.CreatedAt <= lifetime ->
                    if DateTimeOffset.UtcNow - s.LastChecked < recheck then
                        return Some s.User
                    else
                        try
                            use! res = tokenRequest [ "grant_type", "refresh_token"; "refresh_token", s.RefreshToken; "client_id", clientId ]

                            if res.IsSuccessStatusCode then
                                Db.touchAuthSession (hash id) DateTimeOffset.UtcNow
                                return Some s.User
                            elif res.StatusCode = HttpStatusCode.BadRequest
                                 || res.StatusCode = HttpStatusCode.Unauthorized
                                 || res.StatusCode = HttpStatusCode.Forbidden then
                                Db.deleteAuthSession (hash id) // revoked in Home Assistant
                                return None
                            else
                                return Some s.User
                        with ex ->
                            // Home Assistant briefly down: keep the session, check again next time.
                            log ("Home Assistant not reachable for the session check: " + ex.Message)
                            return Some s.User
                | _ -> return None
            | _ -> return None
        }

    member _.Login(ctx: HttpContext) =
        let state = Convert.ToHexString(RandomNumberGenerator.GetBytes 16)
        ctx.Response.Cookies.Append(stateCookie, state, CookieOptions(HttpOnly = true, Secure = true, SameSite = SameSiteMode.Lax, MaxAge = TimeSpan.FromMinutes 10.0))

        ctx.Response.Redirect(
            sprintf "%s/auth/authorize?response_type=code&client_id=%s&redirect_uri=%s&state=%s" haUrl (Uri.EscapeDataString clientId) (Uri.EscapeDataString redirectUri) state
        )

        Task.CompletedTask

    member _.CallbackAsync(ctx: HttpContext) : Task =
        task {
            let q (name: string) = match ctx.Request.Query.TryGetValue name with | true, v -> string v | _ -> null
            let code, state = q "code", q "state"

            match ctx.Request.Cookies.TryGetValue stateCookie with
            | true, expected when not (isNull code) && not (isNull state) && expected = state ->
                ctx.Response.Cookies.Delete stateCookie
                use! res = tokenRequest [ "grant_type", "authorization_code"; "code", code; "client_id", clientId ]

                if not res.IsSuccessStatusCode then
                    log (sprintf "Home Assistant refused the sign-in code: %A" res.StatusCode)
                    ctx.Response.Redirect "/auth/login"
                else
                    let! body = res.Content.ReadAsStringAsync()
                    use json = JsonDocument.Parse body
                    let access = json.RootElement.GetProperty("access_token").GetString()
                    let refresh = json.RootElement.GetProperty("refresh_token").GetString()
                    let! user = currentUser access

                    match user with
                    | None ->
                        log "Could not ask Home Assistant who signed in"
                        ctx.Response.Redirect "/auth/login"
                    | Some user ->
                        let id = Convert.ToBase64String(RandomNumberGenerator.GetBytes 32).TrimEnd('=').Replace('+', '-').Replace('/', '_')
                        let now = DateTimeOffset.UtcNow

                        Db.addAuthSession
                            (hash id)
                            { Db.AuthSession.User = user
                              RefreshToken = refresh
                              CreatedAt = now
                              LastChecked = now }

                        ctx.Response.Cookies.Append(cookieName, id, CookieOptions(HttpOnly = true, Secure = true, SameSite = SameSiteMode.Lax, MaxAge = lifetime, Path = "/"))
                        ctx.Response.Redirect "/"
            | _ -> ctx.Response.Redirect "/auth/login"
        }

    member _.Logout(ctx: HttpContext) =
        match ctx.Request.Cookies.TryGetValue cookieName with
        | true, id when not (String.IsNullOrEmpty id) -> Db.deleteAuthSession (hash id)
        | _ -> ()

        ctx.Response.Cookies.Delete cookieName
        ctx.Response.Redirect "/auth/login"
        Task.CompletedTask
