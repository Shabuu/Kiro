# Bugfix Requirements Document

## Introduction

City search in the US weather app fails for every city a user enters. The user sees an error message instead of current conditions and a forecast. The cause is in the geocoding step of `search()` in `app.js`. The `geocode()` function builds its request URL against the US Census geocoder path `https://geocoding.geo.census.gov/geocoder/locations/invalid`, with the city text appended directly to the word `invalid`. It then adds Nominatim-style query parameters (`countrycodes`, `format`, `limit`). This is not a valid request for either service, so the lookup fails or returns a response that is not a non-empty array of results with `lat`, `lon` and `display_name`. `geocode()` then throws `geocode`, and the user sees "City not found or lookup failed."

The project steering requires Nominatim for geocoding, to avoid CORS errors. The static file server in `server.ps1` does not proxy any requests, so it is not involved.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a user submits any valid US city name (for example "Seattle") THEN the system sends the geocoding request to `https://geocoding.geo.census.gov/geocoder/locations/invalid<city>&countrycodes=us&format=json&limit=1`, which is a malformed request. The URL has no `?q=` parameter and the city text is concatenated onto the path segment `invalid`.

1.2 WHEN the geocoding request returns an error status, a non-JSON response, or a CORS or network failure THEN the system treats the lookup as failed and shows "City not found or lookup failed." for every city.

1.3 WHEN the geocoding service returns a response that is not a non-empty array of `{lat, lon, display_name}` results THEN the system throws a `geocode` error. Because geocoding never succeeds, the weather.gov forecast request is never made and no forecast is shown.

### Expected Behavior (Correct)

2.1 WHEN a user submits a valid US city name THEN the system SHALL send a well-formed geocoding request to the Nominatim search endpoint (`https://nominatim.openstreetmap.org/search`). The request SHALL carry the URL-encoded city text in the `q` parameter, plus `countrycodes=us`, `format=json` and `limit=1`.

2.2 WHEN Nominatim returns at least one result for the city THEN the system SHALL use the first result's `lat`, `lon` and `display_name` and SHALL go on to request the National Weather Service forecast.

2.3 WHEN geocoding succeeds and the NWS request succeeds THEN the system SHALL display the current conditions and the 5-day forecast for the entered city.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a user submits an empty, whitespace-only, or over-100-character city name THEN the system SHALL CONTINUE TO show "A valid city name is required." without making any network request.

3.2 WHEN Nominatim returns an empty result list for a name that cannot be found THEN the system SHALL CONTINUE TO show "City not found or lookup failed."

3.3 WHEN the geocoding request fails because of a network error, timeout, or HTTP error status THEN the system SHALL CONTINUE TO show "City not found or lookup failed."

3.4 WHEN a location is outside National Weather Service coverage (HTTP 404 from `api.weather.gov/points`) THEN the system SHALL CONTINUE TO show "That location is outside National Weather Service coverage."

3.5 WHEN the NWS request times out, fails, or returns no forecast periods THEN the system SHALL CONTINUE TO show the existing timeout, "Weather service failure" or "Forecast is unavailable" messages.

3.6 WHEN a city is entered THEN the system SHALL CONTINUE TO pass the user's text to the geocoder without hardcoding or storing city names in the app code, and SHALL CONTINUE TO use no caching, classes or interfaces, as the project steering requires.

3.7 WHEN results are displayed THEN the system SHALL CONTINUE TO support the °F/°C toggle, weather icons, wind and humidity formatting, and the 5-day table.

3.8 WHEN the app is served THEN `server.ps1` and `start-server.bat` SHALL CONTINUE TO serve the static files on `http://localhost:8080/` unchanged.

## Bug Condition

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type SearchInput (city text string)
  OUTPUT: boolean

  // Every non-empty city name of 100 characters or fewer reaches the malformed geocoding URL
  RETURN length(trim(X.cityText)) BETWEEN 1 AND 100
END FUNCTION
```

```pascal
// Property: Fix Checking - Geocoding Request
FOR ALL X WHERE isBugCondition(X) DO
  request ← geocodeRequestUrl'(X)
  ASSERT request.host = "nominatim.openstreetmap.org"
     AND request.path = "/search"
     AND request.query.q = X.cityText
     AND request.query.countrycodes = "us"
     AND request.query.format = "json"
     AND request.query.limit = "1"
END FOR
```

```pascal
// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT F(X) = F'(X)
END FOR
```

**Counterexample:** `search("Seattle")` requests `https://geocoding.geo.census.gov/geocoder/locations/invalidSeattle&countrycodes=us&format=json&limit=1` and ends with "City not found or lookup failed."
