# Implementation Plan: US Weather App

## Overview

The app is plain HTML and JavaScript (function declarations only) in one app folder, `us-weather-app/`, in the workspace. The design already names the languages (JavaScript for the page, PowerShell and batch for the server), so no language choice is needed. The design has no Correctness Properties section, and Requirement 5.4 allows exactly one automated test (`node --check`, implemented by `check.ps1`). For these reasons the plan has no property test, unit test, or other test-file tasks.

## Tasks

- [x] 1. Create the page and the validity check
  - [x] 1.1 Create `index.html`
    - Add `<form id="form">` with `<input id="city" maxlength="100">` and `<button id="search">`
    - Add `<div id="conditions"></div>` as the Conditions_Display
    - Add `<table id="forecast">` with a header row (Day, Icon, Temp, Forecast) and an empty `<tbody id="forecast-body">`
    - Add `<script src="app.js"></script>` at the end of `<body>`
    - _Requirements: 1.1, 2.2, 3.1, 3.2_

  - [x] 1.2 Create `check.ps1` (the single automated test)
    - Find every `.js` file in the app folder and run `node --check <file>` on each, capturing stderr
    - Pass a file only on exit code 0 with empty stderr
    - On failure, print the file name and the line number of the first syntax error (extract from the `path:line` first line of stderr with a regular expression)
    - Exit with code 1 after checking all files if any failed, and never modify source files
    - Add no other test files or test-runner configuration
    - _Requirements: 5.1, 5.4, 5.5_

- [x] 2. Implement `app.js`
  - [x] 2.1 Add constants, network functions, and formatting helpers
    - Declare `let busy = false`, the `COMPASS` array of 16 abbreviations, and the icon keyword table (order: thunder, snow/sleet/flurries, rain/showers/drizzle, fog/haze/smoke, cloudy/overcast, partly/mostly sunny, sunny/clear, default 🌡️)
    - Implement `fetchJson(url)` with `AbortController` and a 10 000 ms timeout that covers the body parse. Throw `Error("timeout")`, `Error("network")`, or an `Error` with a numeric `status`
    - Implement `geocode(text)` using Nominatim with `q`, `countrycodes=us`, `format=json`, `limit=1`. Return `{lat, lon, name}` from the first result and throw `Error("geocode")` on an empty array, failure, or timeout
    - Implement `getForecast(lat, lon)` calling `/points/{lat},{lon}` and then `properties.forecast`. Return `properties.periods` and rethrow a 404 from `/points` as `Error("coverage")`
    - Implement `iconFor`, `valueOrNA`, `formatHumidity` (round, clamp 0..100, append `%`), `formatWindDirection`, and `weekdayName` (use the `YYYY-MM-DD` part of `startTime` as a UTC date)
    - Use no `class` declarations and no `new` expressions except built-ins; keep no geocoding or weather data in module-level variables
    - _Requirements: 1.2, 1.3, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.8, 3.2, 5.2, 5.3_

  - [x] 2.2 Add display functions
    - Implement `showConditions(name, period)` with city name, icon, whole-degree °F temperature, short forecast, wind speed, wind direction, and humidity. Show "Not available" for each missing value only. Write all text with `textContent`
    - Implement `pickDays(periods)` to group by local date in `startTime`, keep the daytime period (or the first period of the date), and return at most 5 dates in chronological order
    - Implement `showTable(periods)` to add one row per day with weekday name, icon, whole-number temperature plus `°F`, and the full short forecast. Add no placeholder rows, and show `[no icon]` when the icon is empty
    - Implement `showError(message)` to replace the Conditions_Display content and empty the table body
    - Implement `messageFor(error, stage)` mapping errors to the texts in the design's Error Handling table (valid city name required, city not found or lookup failed, outside coverage, service failure, timed out, forecast unavailable)
    - _Requirements: 2.2, 2.4, 2.5, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 2.3 Add `search`, `onSubmit`, and wire the page
    - Implement `search(text)`: return immediately when `busy`. Trim the text. If the trimmed length is 0 or over 100, show "A valid city name is required.", send no request, and leave the input text unchanged
    - Otherwise set `busy`, disable the button, clear conditions and table, show "Loading...", then call `geocode`, `getForecast`, `showConditions`, and `showTable`. Handle zero periods as "Forecast is unavailable."
    - Use `try/catch/finally`: show the mapped error on failure, and in `finally` remove the loading message, clear `busy`, and re-enable the button. Never clear the input text
    - Implement `onSubmit(event)` to call `preventDefault` and `search(city.value)`, and attach it to the form's `submit` event
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.8, 2.1, 2.5, 2.6, 2.8, 3.4_

- [x] 3. Checkpoint - Run the validity check
  - Run `check.ps1` and confirm `app.js` passes `node --check`. Ask the user if questions arise.

- [x] 4. Create the local server and launcher
  - [x] 4.1 Create `server.ps1` (Server_Script)
    - Set `$root = $PSScriptRoot` and use `System.Net.HttpListener` with prefix `http://localhost:8080/`
    - Wrap `$listener.Start()` in `try/catch`. On failure print an error naming port 8080, start no other listener, and `exit 1`. On success print `Serving on http://localhost:8080/`
    - Map `/` to `index.html`. For other paths, URL-decode, build the full path with `[System.IO.Path]::GetFullPath(Join-Path $root $relative)`, and serve only when the path starts with `$root` plus a directory separator and the file exists. Otherwise respond 404
    - Set content types: `.html` → `text/html`, `.js` → `application/javascript`, `.css` → `text/css`, other → `application/octet-stream`
    - Handle each request in its own `try/catch` so the loop keeps serving
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 4.2 Create `start-server.bat` (Launcher_Script)
    - Contents: `@echo off`, `cd /d "%~dp0"`, then `powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"`
    - _Requirements: 4.6_

- [ ] 5. Start the prototype for browser testing
  - [-] 5.1 Start the server and open the app in a browser
    - Start `server.ps1` (or `start-server.bat` if direct PowerShell startup fails) as a background process, not a blocking shell command
    - Open `http://localhost:8080/` in the default web browser so the user can test
    - _Requirements: 4.1, 4.2, 4.6, 4.7_

- [x] 6. Final checkpoint - Run the validity check
  - Run `check.ps1` again and confirm it exits with code 0. Ask the user if questions arise.

## Notes

- There are no optional tasks. Requirement 5.4 limits the project to one automated test (`check.ps1`), and the design has no Correctness Properties section, so no property tests are planned.
- Each task references specific requirements for traceability.
- Manual checks (valid city, nonsense name, empty submit, double submit, path traversal request, port conflict) are listed in the design's Testing Strategy and are done by the user in the browser.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "4.1", "4.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3"] },
    { "id": 4, "tasks": ["5.1"] }
  ]
}
```
