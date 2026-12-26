# Uno Lingo

Nederlands leren, woord voor woord. Open Uno Lingo from the Home Assistant
sidebar; every Home Assistant user gets their own progress.

* Login: your Home Assistant account.
* Data: stored in this add-on's private `/data` folder and included in
  Home Assistant backups.
* Remote use: works wherever your Home Assistant is reachable.

## Own address (optional)

Like the Life add-on, Uno Lingo can also open on an address of its own, with sign-in
through Home Assistant's login page:

* `public_url`: the app's own address, e.g. `https://unolingo.example.duckdns.org`
* `ha_url`: Home Assistant's address as the browser sees it, e.g. `https://example.duckdns.org`

Optional: `developers`, a comma-separated list of Home Assistant user names (or user ids, needed
on the own address) that see the
developer tools in Profiel (testing the microphone and speech recognition). Running locally
always shows them.

The address also needs a DuckDNS domain, a certificate that covers it, and a rule in the
NGINX proxy (`/share/nginx_proxy/unolingo.conf`) that sends it to `local-uno-lingo:8099`.
