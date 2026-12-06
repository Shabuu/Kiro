# City Search Geocoding Fix Bugfix Design

## Overview

City search in the US weather app fails for every city. `geocode()` in `us-weather-app/app.js` builds its URL against the US Census geocoder path `https://geocoding.geo.census.gov/geocoder/locations/invalid`, appends the city text directly to the word `invalid`, and then adds Nominatim-style parameters. The request is malformed for both services. Geocoding never succeeds, so the NWS forecast request is never made and the user always sees "City not found or lookup failed."

The fix is limited to the URL built in `geocode()`. It will target the Nominatim search endpoint, `https://nominatim.openstreetmap.org/search`, with `q` (URL-encoded city text), `countrycodes=us`, `format=json` and `limit=1`. The result parsing, error handling, and everything downstream of `geocode()` stay as they are.

## Glossary

- **Bug_Condition (C)**: The city text is non-empty after trimming and 100 characters or fewer, so `search()` reaches `geocode()` and sends the malformed URL.
- **Property (P)**: For such input, the geocoding request is a well-formed Nominatim search request, and a successful lookup leads to the NWS forecast being requested and displayed.
- **Preservation**: Validation, error messages, NWS handling, rendering (unit toggle, icons, table) and the static server, none of which may change.
- **geocode(text)**: Function in `us-weather-app/app.js` that builds the geocoding URL, fetches it through `fetchJson`, and returns `{lat, lon, name}` or throws `geocode`.
- **search(text)**: Function in `us-weather-app/app.js` that validates input, calls `geocode()` and `getForecast()`, and renders or shows errors.
- **Nominatim**: OpenStreetMap geocoder, required by project steering because it avoids CORS errors.
- **F / F'**: The original and fixed code.

## Bug Details

### Bug Condition

The bug manifests whenever a user submits a valid-length city name. `geocode()` concatenates the encoded city text onto `.../locations/invalid` with no `?q=` parameter, then appends `&countrycodes=us&format=json&limit=1`. The Census host does not serve that path, and even if it did, it does not return a Nominatim-shaped array. `fetchJson` throws, or the response fails the `Array.isArray(results) && results.length > 0` check, and `geocode()` throws `geocode`.

**Formal Specification:**
```
FUNCTION isBugCondition(X)
  INPUT: X of type SearchInput (city text string)
  OUTPUT: boolean

  RETURN length(trim(X.cityText)) BETWEEN 1 AND 100
END FUNCTION
```

### Examples

- `search("Seattle")` requests `https://geocoding.geo.census.gov/geocoder/locations/invalidSeattle&countrycodes=us&format=json&limit=1`. Expected: Nominatim request and a forecast for Seattle. Actual: "City not found or lookup failed."
- `search("New York")` requests `.../invalidNew%20York&countrycodes=us&format=json&limit=1`. Expected: forecast for New York. Actual: the same error.
- `search("St. Louis")`: the same failure. Expected: forecast for St. Louis.
- Edge case: `search("")` or a 101-character string is not a bug input. It shows "A valid city name is required." before any request, and that must not change.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Empty, whitespace-only and over-100-character input shows "A valid city name is required." with no network request.
- An empty Nominatim result list, or a geocoding network error, timeout or HTTP error, shows "City not found or lookup failed."
- An NWS 404 on `/points` shows the coverage message. NWS timeout, failure and empty periods keep their existing messages.
- The °F/°C toggle, icons, wind and humidity formatting, and the 5-day table are unchanged.
- No hardcoded or stored city names, and no caching, classes or interfaces (project steering).
- `server.ps1` and `start-server.bat` are unchanged.

**Scope:**
All inputs where `isBugCondition` is false are unaffected, as is all code outside the URL construction in `geocode()`. This includes:
- Invalid-length input rejected in `search()`
- All behavior in `getForecast`, `fetchJson`, rendering and message mapping
- Static file serving

## Hypothesized Root Cause

1. **Wrong endpoint and path (most likely)**: The URL points at the Census geocoder with a placeholder-like path segment `invalid`. It does not match the Nominatim endpoint required by steering. The code appears to have been left with a wrong or placeholder URL.
2. **Missing query separator**: There is no `?q=`, so the encoded city text and the later `&...` parameters are not valid query parameters.
3. **Response shape mismatch**: The parsing in `geocode()` expects a Nominatim array of `{lat, lon, display_name}`. The Census geocoder returns a different shape, so even a working Census URL would fail the array check.
4. **Header or CORS concerns (secondary)**: `fetchJson` sends `Accept: application/json`. Nominatim supports browser requests with CORS, so this is unlikely to be a cause. It will be confirmed during testing.

## Correctness Properties

Property 1: Bug Condition - Geocoding Uses a Well-Formed Nominatim Request

_For any_ city text where the bug condition holds (isBugCondition returns true), the fixed `geocode` function SHALL request `https://nominatim.openstreetmap.org/search` with the URL-encoded city text in `q`, `countrycodes=us`, `format=json` and `limit=1`. When Nominatim returns at least one result, it SHALL return that result's `lat`, `lon` and `display_name`, so `search` goes on to request the NWS forecast and display the current conditions and 5-day forecast.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation - Validation, Error Handling and Rendering Unchanged

_For any_ input where the bug condition does NOT hold (isBugCondition returns false), and for all behavior outside the geocoding URL, the fixed code SHALL produce the same result as the original code. This preserves the invalid-input message with no network request, the geocode-failure message for empty results and network, timeout or HTTP errors, the NWS coverage, timeout, failure and unavailable messages, the unit toggle, icons and table, and the static server.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

## Fix Implementation

### Changes Required

Assuming the root cause analysis is correct:

**File**: `us-weather-app/app.js`

**Function**: `geocode`

**Specific Changes**:
1. **Replace the base URL**: Use `https://nominatim.openstreetmap.org/search` instead of the Census `.../locations/invalid` URL.
2. **Add the query separator**: Build the query string as `?q=` + `encodeURIComponent(text)` + `&countrycodes=us&format=json&limit=1`.
3. **Keep everything else as is**: The `fetchJson` call, the catch that rethrows `geocode`, the array and emptiness check, and the returned `{lat, lon, name}` mapping are unchanged. No other function or file is edited.

## Testing Strategy

### Validation Approach

The strategy has two phases. First, surface counterexamples on the unfixed code to confirm the root cause. Then verify that the fix works and that existing behavior is preserved. Tests stub `fetch` so no real network calls are made. No test framework exists in the project, so tests can be a small standalone script that loads `app.js` against a minimal DOM stub, or a fast-check script if the user adds one.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix, and confirm or refute the root cause analysis.

**Test Plan**: Stub `fetch` to record the requested URL and return a Nominatim-shaped response. Call `search(city)` and assert on the recorded geocoding URL and on the rendered result. Run on the UNFIXED code.

**Test Cases**:
1. **Seattle URL Test**: Assert the first request URL host is `nominatim.openstreetmap.org`, path `/search`, with `q=Seattle` (will fail on unfixed code)
2. **Multi-word Test**: "New York" yields `q=New York` once the URL is parsed (will fail on unfixed code)
3. **End-to-End Stub Test**: With stubbed Nominatim and NWS responses, the conditions area shows the city name and forecast (will fail on unfixed code)
4. **Boundary Length Test**: A 100-character name reaches geocoding with a well-formed URL (will fail on unfixed code)

**Expected Counterexamples**:
- The recorded URL begins with `https://geocoding.geo.census.gov/geocoder/locations/invalid`, has no `q` parameter, and the result is "City not found or lookup failed."
- Possible causes: wrong host and path, missing `?q=`, response shape mismatch

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  request := geocodeRequestUrl_fixed(input)
  ASSERT request.host = "nominatim.openstreetmap.org"
     AND request.path = "/search"
     AND request.query.q = trim(input.cityText)
     AND request.query.countrycodes = "us"
     AND request.query.format = "json"
     AND request.query.limit = "1"
  result := search_fixed(input) with stubbed Nominatim and NWS success
  ASSERT result shows current conditions AND 5-day forecast
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT original(input) = fixed(input)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because it generates many inputs across the domain, catches edge cases that hand-written tests miss, and gives strong guarantees that behavior is unchanged.

**Test Plan**: Observe behavior on UNFIXED code first for invalid input and for the downstream stages, then write tests capturing that behavior.

**Test Cases**:
1. **Invalid Input Preservation**: Empty, whitespace-only and over-100-character strings show "A valid city name is required." and `fetch` is never called
2. **Geocode Failure Preservation**: With stubbed empty array, HTTP error, network error and timeout, the message is "City not found or lookup failed."
3. **NWS Handling Preservation**: With a stubbed geocoding success, a 404 on `/points` shows the coverage message, and empty periods show "Forecast is unavailable."
4. **Rendering Preservation**: Temperature conversion, icon selection, humidity and wind formatting and day picking give the same output for the same periods

### Unit Tests

- URL construction: host, path, and `q`, `countrycodes`, `format`, `limit` values, including special characters such as spaces, `.`, `&` and `#` being encoded
- `geocode` returns `{lat, lon, name}` from the first result and throws `geocode` for an empty array, a non-array, or a fetch failure
- `search` rejects empty, whitespace-only and over-100-character input without calling `fetch`

### Property-Based Tests

- For random valid-length city strings, the geocoding URL parses to the Nominatim host and path with `q` equal to the trimmed input and the three fixed parameters
- For random strings that are empty, whitespace-only or longer than 100 characters, no request is made and the validation message is shown
- For random period arrays, rendering helpers produce identical output before and after the fix

### Integration Tests

- Full flow with stubbed Nominatim and NWS responses: submit a city, see conditions and 5 forecast rows
- The unit toggle after a successful search converts displayed temperatures
- Failure flows end to end: geocode empty result, NWS 404, NWS timeout, each showing the existing message
