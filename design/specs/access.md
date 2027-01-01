# Access

## Purpose

The server is reachable from a phone, so it is never open without a secret,
it serves only files under the notes root, and it binds only the loopback
address unless told otherwise. This spec also covers the server's start
contract, which the CLI (`meta-notes ui start|stop|status|open`) relies on.

## Requirements

### Requirement: Every request needs the token  {#r-8077}

The server SHALL refuse every request that does not carry the token, and
SHALL accept it as a bearer header or a cookie set by one `?token=` visit.

#### Scenario: No token  {#s-8327}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" without a token
- **THEN** the response status is 401

#### Scenario: Wrong token  {#s-a025}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" with the token "nope"
- **THEN** the response status is 401

#### Scenario: Right token  {#s-1aae}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" with the right token
- **THEN** the response status is 200

#### Scenario: Every endpoint refuses without a token  {#s-6a0d}

*Verification*: **executable**

- **WHEN** a client requests "\<url\>" without a token
- **THEN** the response status is 401

*Examples*:

| url                          |
| ---------------------------- |
| /                            |
| /api/version                 |
| /api/tree                    |
| /api/note?path=root.md       |
| /api/backlinks?path=root.md  |
| /api/daily                   |
| /api/events                  |

#### Scenario: A token in the query is not enough  {#s-b4e1}

*Verification*: **executable**

- **WHEN** a client requests "/api/version?token=s3cret-token" without a token
- **THEN** the response status is 401

#### Scenario: The visit URL trades the token for a cookie  {#s-f27c}

*Verification*: **executable**

- **WHEN** a client visits "/?token=s3cret-token"
- **THEN** the response redirects to "/"
- **AND** it sets an httpOnly cookie
- **AND** a request carrying only that cookie gets status 200

#### Scenario: A wrong token in the visit URL  {#s-3d90}

*Verification*: **executable**

- **WHEN** a client visits "/?token=nope"
- **THEN** the response status is 401
- **AND** it sets no cookie

#### Scenario: The visit URL sets a SameSite=Lax token cookie  {#s-41b3}

*Verification*: **executable**

- **WHEN** a client visits "/?token=s3cret-token"
- **THEN** the response redirects to "/"
- **AND** it sets a SameSite=Lax token cookie

#### Scenario: A request with no token cookie leaves the cookie alone  {#s-4530}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" without a token
- **THEN** the response status is 401
- **AND** it does not touch the token cookie

#### Scenario: A wrong token cookie is cleared  {#s-e05a}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" with the token cookie "nope"
- **THEN** the response status is 401
- **AND** it clears the token cookie

#### Scenario: The built client is behind the token too  {#s-c815}

*Verification*: **executable**

- **WHEN** a client requests the client file "/index.html" without a token
- **THEN** the response status is 401
- **WHEN** a client requests the client file "/index.html" with the right token
- **THEN** the client file is served

#### Scenario: The built client is confined to its directory  {#s-fddb}
*Verification*: **executable**

- **WHEN** a client requests the client file "\<url\>" with the right token
- **THEN** no file outside the client directory is served

*Examples*:

| url                    |
| ---------------------- |
| /../outside.txt        |
| /%2e%2e/outside.txt    |
| /..%2foutside.txt      |

### Requirement: A login replaces the token  {#r-7014}

The server SHALL, while the notes root has no login file, work as the
requirements above say. Once `<root>/.meta-notes-cache/ui/login` exists it
SHALL refuse the token (cookie, bearer and `?token=` visit alike) and
require a session from `/login`: a random id in an HttpOnly, SameSite=Lax
cookie (Secure over HTTPS), kept server-side only as a hash, expiring after
30 days unused and revocable. A use that extends the saved expiry (at
most hourly) SHALL send the cookie again with the same flags and a fresh
Max-Age. A login file that exists but cannot be read or is not a login SHALL
refuse every request, the token included, with a message naming
`create-login`, and be logged without its contents; `create-login` recovers
without a restart. `meta-notes-ui create-login <username>
[<password>]` SHALL write the login (scrypt with a random salt, never the
password, mode 0600) and revoke every session. A failed login SHALL be
answered after a delay.

#### Scenario: Token refused once a login exists  {#s-4701}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client requests "/api/tree" with the right token
- **THEN** the response status is 401
- **WHEN** a client visits "/?token=s3cret-token"
- **THEN** the response redirects to "/login"
- **AND** it sets no cookie

#### Scenario: Logging in gives a session  {#s-4739}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client logs in as "me" with password "pw-123"
- **THEN** the response redirects to "/"
- **AND** the session cookie is HttpOnly and SameSite=Lax
- **AND** a request carrying only that session gets status 200

#### Scenario: Wrong password  {#s-bd1c}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client logs in as "me" with password "wrong"
- **THEN** the response status is 401
- **AND** it sets no session cookie

#### Scenario: No session  {#s-312d}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client requests "/api/tree" without a token
- **THEN** the response status is 401

#### Scenario: Logging out revokes the session  {#s-e832}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client logs in as "me" with password "pw-123"
- **AND** the client logs out
- **THEN** a request carrying only that session gets status 401

#### Scenario: Setting the login again revokes every session  {#s-59bf}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client logs in as "me" with password "pw-123"
- **AND** the login is set again as "me" with password "new-pw"
- **THEN** a request carrying only that session gets status 401

#### Scenario: The login file holds a hash  {#s-7a10}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **THEN** the login file is mode 0600 and does not contain "pw-123"

#### Scenario: The token works with no login file  {#s-4eaa}

*Verification*: **executable**

- **WHEN** a client requests "/api/tree" with the right token
- **THEN** the response status is 200

#### Scenario: A used session gets a renewed cookie  {#s-dd27}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** a client logs in over HTTPS as "me" with password "pw-123"
- **AND** the session is used 1 minute later
- **THEN** it sets no session cookie
- **WHEN** the session is used 120 minutes later
- **THEN** it renews the session cookie with the same flags and Max-Age

#### Scenario: An unusable login file refuses everything  {#s-ae24}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** the login file is overwritten with "secret-junk{"
- **AND** a client requests "/api/tree" with the right token
- **THEN** the response status is 503
- **AND** the response and the log name create-login and do not hold "secret-junk"
- **WHEN** a client visits "/?token=s3cret-token"
- **THEN** the response status is 503
- **AND** it sets no cookie

#### Scenario: Setting the login again recovers  {#s-dd56}

*Verification*: **executable**

- **GIVEN** a login "me" with password "pw-123"
- **WHEN** the login file is overwritten with "secret-junk{"
- **AND** a client requests "/api/tree" with the right token
- **THEN** the response status is 503
- **WHEN** the login is set again as "me" with password "new-pw"
- **AND** a client logs in as "me" with password "new-pw"
- **THEN** the response redirects to "/"
- **AND** a request carrying only that session gets status 200

### Requirement: Paths are confined to the notes root  {#r-abbc}

The server SHALL serve only visible files under the notes root, never
`.git` or `.meta-notes-cache`, and never follow a path out of the root.

#### Scenario: Refused paths  {#s-ca59}

*Verification*: **executable**

- **WHEN** a client requests the note "\<path\>" with the right token
- **THEN** the note is not served

*Examples*:

| path                          |
| ----------------------------- |
| ../secret.md                  |
| .git/config.md                |
| .meta-notes-cache/ui/x.md     |
| link.md                       |
| area/../../secret.md          |
| %2e%2e/secret.md              |
| /etc/passwd.md                |
| node_modules/pkg/readme.md    |
| .venv/lib/x.md                |

#### Scenario: Only notes are read  {#s-5e72}

*Verification*: **executable**

- **WHEN** a client requests the note "notes.txt" with the right token
- **THEN** the response status is 400

#### Scenario: A note in the root  {#s-9612}

*Verification*: **executable**

- **WHEN** a client requests the note "root.md" with the right token
- **THEN** the note is served

### Requirement: The token lives in a file kept by the CLI  {#r-2b9e}

The server SHALL read its token from the file named by `--token-file`, and
SHALL create that file, readable only by its owner, with a random token when
it is absent or empty. The token is set at start and given to the browser
once, through a URL the CLI prints or opens.

#### Scenario: First start creates the token file  {#s-91c4}

*Verification*: **executable**

- **WHEN** the server loads a token from a missing token file
- **THEN** the file holds a random token, mode 0600
- **AND** loading again returns the same token

#### Scenario: The CLI prints or opens the visit URL  {#s-7d03}

*Verification*: **non-executable**

- **WHEN** the human runs `meta-notes ui open`
- **THEN** the URL printed or opened is the server's URL with `?token=` and the token from the token file (the CLI's behaviour, specified here, built in meta-notes)

### Requirement: The server binds loopback unless told otherwise  {#r-e6a8}

The server SHALL bind 127.0.0.1 unless started with `--host`, and SHALL
bind the given host (a LAN or Tailscale address, or an IPv6 address) when
it is. The token is required either way.

#### Scenario: Default host  {#s-0c5f}

*Verification*: **executable**

- **WHEN** the server is started without a host
- **THEN** it listens on 127.0.0.1 and the info file host is "127.0.0.1"

#### Scenario: A host for the phone  {#s-a8d6}

*Verification*: **executable**

- **WHEN** the server is started with host "127.0.0.2"
- **THEN** it listens on that address and the info file url starts with "http://127.0.0.2:"

### Requirement: The start contract and server.json  {#r-4f13}

The server SHALL start as `node dist/server/index.js --root <notes root>
--token-file <path> [--port N] [--host H]`, with port 0 (a free port) by
default, and exit with status 2 and a usage line when `--root` or
`--token-file` is missing. When listening it SHALL write
`<root>/.meta-notes-cache/ui/server.json` with `pid`, `host`, `port`, `url`
and `version`, and SHALL remove it on exit, including SIGINT and SIGTERM.

#### Scenario: Missing arguments  {#s-d2e9}

*Verification*: **executable**

- **WHEN** the server is started without a token file
- **THEN** it fails with a usage error, which the entry point prints before exiting with status 2

#### Scenario: Listening writes server.json  {#s-58b7}

*Verification*: **executable**

- **WHEN** the server is started on a notes root with port 0
- **THEN** the info file holds the pid, host, the chosen port, the url and the version

#### Scenario: Stopping removes server.json  {#s-e013}

*Verification*: **executable**

- **WHEN** the running server is stopped, as SIGINT and SIGTERM do
- **THEN** the info file is gone

### Requirement: Env files are never reachable  {#r-69f3}

The server SHALL never list, serve, edit or watch `.env` or `.env.*` (files or
folders, any letter case) at any depth, tracked by git or not, refusing a
request for one like any hidden name, including through a symlink. Tasks and
lists the CLI finds in a file the server would refuse SHALL be left out.

#### Scenario: Refused env files  {#s-bae4}

*Verification*: **executable**

- **WHEN** a client asks for the file "\<path\>" in a root holding env files
- **THEN** the response status is 403

*Examples*:

| path              |
| ----------------- |
| .env              |
| .env.local        |
| area/.env         |
| area/.ENV         |
| env-link.txt      |
| .env.d/key.txt    |

#### Scenario: Env files are not listed  {#s-4030}

*Verification*: **executable**

- **WHEN** a client lists a root holding env files
- **THEN** no listed path holds ".env"

#### Scenario: Env notes are not read, edited or created  {#s-a92d}

*Verification*: **executable**

- **WHEN** a client reads, edits and creates the note "area/.env.md" in a root holding env files
- **THEN** each is refused and the file is unchanged

#### Scenario: Tasks in env files are left out  {#s-9c89}

*Verification*: **executable**

- **WHEN** a client asks for tagged and dated tasks in a root whose env files hold tasks
- **THEN** none of the tasks come from an env file

#### Scenario: Env files are not watched  {#s-bb1d}

*Verification*: **executable**

- **WHEN** ".env" and ".env.local" are written in a watched root and then "n.md"
- **THEN** an "added" event for "n.md" arrives
- **AND** no event for an env file arrives

