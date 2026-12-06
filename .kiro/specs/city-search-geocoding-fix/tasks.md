# Implementation Plan

## Overview

City search fails because `geocode()` in `us-weather-app/app.js` builds a malformed Census URL. The fix switches it to a well-formed Nominatim request. The plan writes a bug condition exploration test and preservation tests on the unfixed code, applies the fix, then re-runs both.

## Tasks

- [ ] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Geocoding Uses a Well-Formed Nominatim Request
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the bug exists
  - **Scoped PBT Approach**: The bug is deterministic for every valid-length city name, so scope the property to concrete cases ("Seattle", "New York", "St. Louis", a 100-character name) plus random strings of 1 to 100 characters
  - Create a standalone test script (e.g. `us-weather-app/tests/geocode.bug.test.js`) that loads `app.js` against a minimal DOM stub and stubs `fetch` to record the requested URL and return a Nominatim-shaped array and NWS responses
  - Bug Condition from design: `isBugCondition(X)` where `length(trim(X.cityText))` is between 1 and 100
  - Assert the first request URL parses to host `nominatim.openstreetmap.org`, path `/search`, with `q` equal to the trimmed city text, `countrycodes=us`, `format=json`, `limit=1`
  - Assert that with stubbed Nominatim and NWS success, the page shows the city's current conditions and 5 forecast rows (Expected Behavior from design)
  - Run test on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS (this is correct - it proves the bug exists)
  - Document counterexamples found (e.g., `search("Seattle")` requests `https://geocoding.geo.census.gov/geocoder/locations/invalidSeattle&countrycodes=us&format=json&limit=1`, has no `q` parameter, and ends with "City not found or lookup failed.")
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3_

- [ ] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Validation, Error Handling and Rendering Unchanged
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: empty, whitespace-only and 101+ character input shows "A valid city name is required." and `fetch` is never called
  - Observe on UNFIXED code: with `fetch` stubbed to return an empty array, an HTTP error, a network error or a timeout for geocoding, the message is "City not found or lookup failed."
  - Observe on UNFIXED code: with the geocoding stage stubbed to succeed (stub `fetch` to answer any geocoding URL with a Nominatim-shaped array), an NWS `/points` 404 shows the coverage message, NWS timeout and failure show their existing messages, and empty periods show "Forecast is unavailable."
  - Observe on UNFIXED code: temperature conversion, icon selection, wind and humidity formatting, and 5-day table output for the same stubbed periods
  - Write property-based tests (e.g. in `us-weather-app/tests/geocode.preservation.test.js`) capturing these observed behaviors for inputs where `isBugCondition` is false and for all code outside the geocoding URL:
    - random empty, whitespace-only or over-100-character strings produce the validation message with zero `fetch` calls
    - random valid city strings with stubbed failing geocoding responses produce "City not found or lookup failed."
    - random period arrays produce identical rendering output
  - Confirm `server.ps1` and `start-server.bat` are untouched
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [ ] 3. Fix for city search geocoding using a malformed Census URL

  - [ ] 3.1 Implement the fix
    - In `us-weather-app/app.js`, change only the URL built in `geocode()`
    - Replace the base URL `https://geocoding.geo.census.gov/geocoder/locations/invalid` with `https://nominatim.openstreetmap.org/search`
    - Build the query string as `?q=` + `encodeURIComponent(text)` + `&countrycodes=us&format=json&limit=1`
    - Leave the `fetchJson` call, the `geocode` rethrow, the array and emptiness check, and the `{lat, lon, name}` mapping unchanged
    - Do not edit any other function or file, and do not add caching, classes, interfaces or hardcoded city names
    - _Bug_Condition: isBugCondition(input) where length(trim(input.cityText)) is between 1 and 100_
    - _Expected_Behavior: request host = nominatim.openstreetmap.org, path = /search, q = trimmed city text, countrycodes = us, format = json, limit = 1; first result's lat, lon, display_name lead to the NWS request and the display of current conditions and the 5-day forecast_
    - _Preservation: validation message with no request, geocode failure message, NWS coverage, timeout, failure and unavailable messages, unit toggle, icons, table, and static server unchanged_
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [ ] 3.2 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Geocoding Uses a Well-Formed Nominatim Request
    - **IMPORTANT**: Re-run the SAME test from task 1 - do NOT write a new test
    - The test from task 1 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from task 1
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.1, 2.2, 2.3_

  - [ ] 3.3 Verify preservation tests still pass
    - **Property 2: Preservation** - Validation, Error Handling and Rendering Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - Run preservation property tests from task 2
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm all tests still pass after fix (no regressions)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [ ] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks 1 and 2 must run on the unfixed code before task 3.1 is applied.
- Task 1 is expected to fail before the fix and pass after it. Task 2 is expected to pass both before and after.
- Tasks 3.2 and 3.3 re-run the tests written in tasks 1 and 2. Do not write new tests there.
- Each task references specific requirements for traceability.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3"] },
    { "id": 3, "tasks": ["4"] }
  ]
}
```
