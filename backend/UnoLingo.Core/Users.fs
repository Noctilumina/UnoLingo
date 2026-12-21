/// Who is using the app. Home Assistant does the login; we only read the result.
module UnoLingo.Core.Users

/// A signed-in learner. `Id` is the Home Assistant user id and keys all progress.
type User =
    { Id: string
      Name: string
      DisplayName: string }

/// Where the identity of a request comes from.
type IdentitySource =
    /// Running as a Home Assistant add-on behind Ingress.
    | Ingress
    /// Local development: everyone is this one user.
    | DevUser of name: string

/// Header names Home Assistant Ingress adds to proxied requests.
module IngressHeaders =
    [<Literal>]
    let UserId = "X-Remote-User-Id"

    [<Literal>]
    let UserName = "X-Remote-User-Name"

    [<Literal>]
    let DisplayName = "X-Remote-User-Display-Name"

let private nonEmpty (value: string option) =
    value |> Option.filter (fun v -> not (System.String.IsNullOrWhiteSpace v))

/// Resolve the user of a request. `header` looks up a request header by name.
let resolve (source: IdentitySource) (header: string -> string option) : User option =
    match source with
    | DevUser name ->
        Some
            { Id = "dev-" + name.ToLowerInvariant()
              Name = name
              DisplayName = name }
    | Ingress ->
        match nonEmpty (header IngressHeaders.UserId) with
        | Some id ->
            let name = nonEmpty (header IngressHeaders.UserName) |> Option.defaultValue id

            Some
                { Id = id
                  Name = name
                  DisplayName = nonEmpty (header IngressHeaders.DisplayName) |> Option.defaultValue name }
        | None ->
            // Only the Ingress proxy can reach us, so the request is signed in to Home
            // Assistant; without user headers (older Home Assistant) everyone shares one profile.
            Some
                { Id = "homeassistant"
                  Name = "homeassistant"
                  DisplayName = "Home Assistant" }
