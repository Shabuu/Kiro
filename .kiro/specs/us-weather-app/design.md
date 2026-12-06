# Design Document

## Overview

The US Weather App is a single HTML page with one plain JavaScript file. The user types a US city name. The page sends the name to Nominatim to get coordinates, then calls api.weather.gov (`/points/{lat},{lon}`, then the `forecast` URL from that response). It shows current conditions and a 5-day forecast table with emoji icons.

A PowerShell script serves the files on `http://localhost:8080/`. A batch file starts that script when the working directory or PowerShell path issues occur. A small PowerShell check script runs `node --check` on every `.js` file and is the project's only automated test.

Design decisions (from `project-steering.md` and the requirements):

- **Plain HTML + JavaScript, function declarations only.** No classes, interfaces, or caching (Req 5.2, 5.3).
- **No city list in code.** The trimmed text the user enters goes straight to Nominatim (Req 1.1, 1.7).
- **Nominatim for geocoding.** NWS needs coordinates. Nominatim and api.weather.gov both allow browser (CORS) requests, and the page contacts only these two hosts, so there are no cross-origin errors (Req 1.6).
- **Emoji icons chosen by keyword.** No external image hosts (Req 2.3).
- **`fetch` with `AbortController` for the 10-second timeout.** The timer covers the response body as well, so a late response is discarded (Req 1.5, 2.8, 3.4). No libraries.
- **One-search-at-a-time guard.** A boolean `busy` flag and a disabled button ignore submissions while a lookup is running (Req 1.8). The flag holds no response data.
- **`node --check` is the only test** (Req 5.1, 5.4).

Sources: [Nominatim search API](https://nominatim.org/release-docs/latest/api/Search/), [NWS API documentation](https://www.weather.gov/documentation/services-web-api).

## Architecture

```mermaid
sequenceDiagram
    participant U as User
    participant P as index.html + app.js
    participant G as Nominatim
    participant N as api.weather.gov
    U->>P: submit city name
    P->>P: ignore if busy, validate, clear old results, show "Loading..."
    P->>G: GET /search?q=city&countrycodes=us&format=json&limit=1
    G-->>P: [{lat, lon, display_name}]
    P->>N: GET /points/lat,lon
    N-->>P: properties.forecast URL
    P->>N: GET forecast URL
    N-->>P: properties.periods[]
    P->>U: conditions + 5-day table, remove loading message
```

```mermaid
flowchart LR
    B[start-server.bat] -->|cd to app folder, run| S[server.ps1]
    S -->|HttpListener localhost:8080| F[files inside app folder]
    C[check.ps1] -->|node --check each .js| J[app.js]
```

### Files

| File | Purpose |
|------|---------|
| `index.html` | City input, submit button, Conditions_Display `div`, Forecast_Table, script tag |
| `app.js` | All page behavior |
| `server.ps1` | Server_Script: PowerShell HTTP server on port 8080 |
| `start-server.bat` | Launcher_Script |
| `check.ps1` | The single automated test: `node --check` on every `.js` file |

All files live in one app folder, `us-weather-app/`, in the workspace.

## Components and Interfaces

Everything in `app.js` is a plain function. The "interfaces" below are function signatures.

### index.html

- `<form id="form">` containing `<input id="city" maxlength="100">` and `<button id="search">`. The 100-character limit is also enforced in `search`, because pasted text and trimming can differ from the attribute check.
- `<div id="conditions"></div>` is the Conditions_Display.
- `<table id="forecast">` with a header row (Day, Icon, Temp, Forecast) and an empty `<tbody id="forecast-body">`.
- `<script src="app.js"></script>` at the end of `<body>`.

### app.js

Module-level state is limited to `let busy = false`, the constant `COMPASS` (the 16 abbreviations N, NNE, NE, ENE, E, ESE, SE, SSE, S, SSW, SW, WSW, W, WNW, NW, NNW), and the icon keyword table. None of it holds geocoding or weather data (Req 5.2).

| Function | Behavior |
|----------|----------|
| `onSubmit(event)` | Prevents default form submit, calls `search(city.value)`. |
| `search(text)` | Returns immediately when `busy` is true (Req 1.8). Trims text. If the trimmed length is 0 or over 100, shows "A valid city name is required.", sends no request, and leaves the input text unchanged (Req 1.4). Otherwise sets `busy`, disables the button, clears conditions and table, shows "Loading...", then calls `geocode`, `getForecast`, `showConditions`, and `showTable`. A `try/catch/finally` shows an error message on failure. The `finally` block removes the loading message, clears `busy`, and re-enables the button (Req 2.6). The input text is never cleared (Req 1.4, 1.5). |
| `fetchJson(url)` | `fetch` with an `AbortController` that aborts after 10 000 ms. The timer is cleared only after the body is parsed. Throws `Error("timeout")` on abort, `Error("network")` on network failure, and an `Error` with a numeric `status` property on a non-OK response. Returns parsed JSON. |
| `geocode(text)` | Calls Nominatim with `q`, `countrycodes=us`, `format=json`, `limit=1` (Req 1.2). Because `geocode` runs before any NWS call, no NWS request is sent when it fails. Throws `Error("geocode")` when the array is empty, or when the request fails or times out (Req 1.5). Returns `{lat, lon, name}` from the first result (Req 1.3). |
| `getForecast(lat, lon)` | Calls `https://api.weather.gov/points/{lat},{lon}`, then the `properties.forecast` URL. Returns `properties.periods`. A 404 from `/points` is rethrown as `Error("coverage")`. Other failures propagate as `timeout` or `service` errors (Req 2.5, 2.8). |
| `iconFor(shortForecast)` | Lowercases the text and returns the emoji for the first matching keyword. Returns the default icon for no match or for missing text (Req 2.3, 2.7). |
| `valueOrNA(value, suffix)` | Returns `value + suffix`, or `"Not available"` when `value` is `null`, `undefined`, or an empty string (Req 2.4). |
| `formatHumidity(value)` | Returns `"Not available"` when the value is not a finite number. Otherwise rounds it, clamps it to 0..100, and appends `%` (Req 2.2). |
| `formatWindDirection(value)` | Returns the value when it is one of the 16 `COMPASS` abbreviations, otherwise `"Not available"` (Req 2.2, 2.4). |
| `weekdayName(startTime)` | Reads the `YYYY-MM-DD` part of the period's `startTime` (the location's local date, so no timezone shift) and returns the full weekday name, for example "Monday", using `toLocaleDateString("en-US", {weekday: "long", timeZone: "UTC"})` on a UTC date (Req 3.2). |
| `showConditions(name, period)` | Fills the Conditions_Display from `periods[0]`: city name, icon, temperature rounded to a whole number plus °F, short forecast, wind speed, wind direction, humidity. Each missing value is shown as "Not available" and the other values still appear (Req 2.2, 2.4). Runs synchronously after the response arrives, well within 500 ms. |
| `pickDays(periods)` | Groups periods by the local date in `startTime`. For each date, keeps the daytime period, or the first period of that date when no daytime period exists (for example, tonight on the first day). Returns at most the first 5 dates in chronological order (Req 3.1, 3.3). |
| `showTable(periods)` | Calls `pickDays` and adds one row per day: full weekday name, icon, temperature as a whole number followed by `°F`, and the complete short forecast text. Adds no placeholder rows when fewer than 5 days exist (Req 3.2, 3.3). The icon cell shows `iconFor(...)`, or the text `[no icon]` if the icon is empty (Req 3.5). Runs synchronously, well within 2 seconds. |
| `showError(message)` | Replaces the Conditions_Display content with the message and empties the table body, so no earlier values remain (Req 2.5, 2.8, 3.4). |
| `messageFor(error, stage)` | Maps an error to user text: see Error Handling. |

Page text is written with `textContent` (not `innerHTML`) so API and user text cannot inject markup. `search` clears the page on every search, and no variable holds geocoding or weather results after it finishes (Req 5.2). The code has no `class` declarations and no `new` expressions other than built-ins (`Error`, `AbortController`, `Date`), so it satisfies Req 5.3.

### Icon keywords

Checked in this order, first match wins:

| Keyword in short forecast | Icon |
|---------------------------|------|
| `thunder` | ⛈️ |
| `snow`, `sleet`, `flurries` | ❄️ |
| `rain`, `showers`, `drizzle` | 🌧️ |
| `fog`, `haze`, `smoke` | 🌫️ |
| `cloudy`, `overcast` | ☁️ |
| `partly`, `mostly sunny` | ⛅ |
| `sunny`, `clear` | ☀️ |
| no match, or no text | 🌡️ (default) |

### server.ps1 (Server_Script)

- Computes `$root = $PSScriptRoot` (the Weather_App folder) and uses `System.Net.HttpListener` with prefix `http://localhost:8080/`. The `localhost` prefix needs no administrator rights.
- Wraps `$listener.Start()` in `try/catch`. On failure it writes an error naming port 8080, starts no listener on another port, and runs `exit 1`. This happens immediately, well inside 5 seconds (Req 4.3).
- Prints `Serving on http://localhost:8080/` right after `Start()` succeeds (Req 4.1).
- Maps `/` to `index.html` (Req 4.2).
- For any other path: URL-decodes it, builds the full path with `[System.IO.Path]::GetFullPath(Join-Path $root $relative)`, and serves the file only if the full path starts with `$root` plus a directory separator and the file exists. Anything else gets a 404 response. This blocks `..` traversal and absolute-path tricks, so no file outside the folder is returned (Req 4.4, 4.5).
- Content types by extension: `.html` → `text/html`, `.js` → `application/javascript`, `.css` → `text/css`, other → `application/octet-stream`.
- Handles each request inside its own `try/catch`, so a bad request or a failed file read does not stop the loop (Req 4.4).

### start-server.bat (Launcher_Script)

```bat
@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
```

This sets the working directory to the app folder and starts the server, whatever directory the developer started from (Req 4.6).

### check.ps1 (the single automated test)

- Finds every file with a `.js` extension in the app folder.
- Runs `node --check <file>` on each and captures stderr.
- On exit code 0 with empty stderr, the file passes (Req 5.1).
- On a non-zero exit code, it prints the file name and the line number of the first syntax error. Node prints `path:line` as the first line of stderr, and the script extracts the number with a regular expression. After checking all files, it exits with code 1 (Req 5.5).
- It only reads files, so source files are never modified (Req 5.5).

### Browser testing

After city lookup and current conditions work, start the server (`server.ps1`, or `start-server.bat` if direct PowerShell startup fails) and open `http://localhost:8080/` in a browser so the user can test (Req 4.7). The server is long-running, so it is started as a background process, not in a blocking shell command.

## Data Models

No classes or stored state. These are the JSON shapes the code reads.

**Nominatim** (`/search?...&limit=1`): array. Used fields: `[0].lat`, `[0].lon` (strings), `[0].display_name`.

**NWS `/points/{lat},{lon}`**: used field: `properties.forecast` (URL string).

**NWS forecast**: `properties.periods[]`, each with:

| Field | Use |
|-------|-----|
| `startTime` | Local date, source of the weekday name and the per-day grouping |
| `isDaytime` | Chooses the period that represents a day |
| `temperature` | Temperature in °F (`temperatureUnit` is `F` for US locations) |
| `shortForecast` | Description and icon keyword source |
| `windSpeed` | Wind speed text from NWS (for example "10 mph"), shown as returned |
| `windDirection` | 16-point compass abbreviation |
| `relativeHumidity.value` | Humidity percent |

Current_Conditions come from `periods[0]`. A missing field becomes "Not available" through `valueOrNA`, `formatHumidity`, or `formatWindDirection` (Req 2.4).

## Error Handling

| Situation | Behavior |
|-----------|----------|
| Empty, whitespace-only, or over-100-character input | "A valid city name is required." No request sent. Input text kept (Req 1.4). |
| Submit while a lookup is running | Ignored. At most one Geocoder request is outstanding (Req 1.8). |
| Nominatim returns `[]`, fails, or takes over 10 s | "City not found or lookup failed." No NWS request. Input text kept (Req 1.5). |
| `/points` returns 404 | "That location is outside National Weather Service coverage." Previous values removed (Req 2.5). |
| NWS returns another error status or a network failure | "Weather service failure. Forecast is unavailable." Previous values and table rows removed (Req 2.5, 3.4). |
| NWS takes over 10 s | "The request timed out. Forecast is unavailable." The request is aborted, so a late response is ignored (Req 2.8, 3.4). |
| NWS returns zero periods | "Forecast is unavailable." Empty table (Req 3.4). |
| Fewer than 5 days returned | One row per day returned, no placeholder rows (Req 3.3). |
| A field is missing in a period | "Not available" for that field only (Req 2.4). |
| Short forecast missing or no keyword matches | Default icon 🌡️ (Req 2.7). |
| Icon text empty | `[no icon]` in the icon cell, other columns still shown (Req 3.5). |
| Lookup finished or failed | The `finally` block removes the loading message synchronously (Req 2.6). |
| Port 8080 in use | Server script prints an error naming port 8080 and exits with code 1 (Req 4.3). |
| Unknown path, or path outside the app folder | 404 response, server keeps running (Req 4.4, 4.5). |
| `node --check` fails | `check.ps1` prints each failing file and the first error line number, exits non-zero, and changes no files (Req 5.5). |

## Testing Strategy

Property-based testing does not apply to this feature, so the design has no Correctness Properties section. Req 5.4 allows exactly one automated test (`node --check`) and no other test files or test-runner configuration. The code is also mostly DOM updates and calls to external services (Nominatim, api.weather.gov, HttpListener), which are not suited to property tests.

- **Automated test:** run `check.ps1`, which runs `node --check` on every `.js` file. Exit code 0 with empty stderr means the JavaScript is valid. This is the only automated test (Req 5.1, 5.4, 5.5).
- **Manual check:** once basic lookup and current conditions work, start the server and open `http://localhost:8080/` in a browser. Try a valid city, a nonsense name, an empty submit, a double submit, and a request for `http://localhost:8080/..%2f..%2fsecret` (expect 404) (Req 1, 2, 3, 4.5, 4.7).
- **Structure check (by inspection):** `app.js` has no `class` or `interface` declarations, no user-defined `new` expressions, no list of city names, and no variable that keeps results between searches (Req 1.7, 5.2, 5.3).
- **Server check (manual):** start two instances to see the port 8080 error and non-zero exit, and request a missing file to see a 404 while the server keeps serving (Req 4.3, 4.4).
