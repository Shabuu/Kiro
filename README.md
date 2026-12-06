# US Weather App

A small browser app that shows current conditions and a 5-day forecast for any US city. It is plain HTML and JavaScript with no build step and no dependencies.

Built with [Kiro](https://kiro.dev) using spec-driven development. The specs are in `.kiro/specs/` and the project rules are in `.kiro/steering/`.

## Features

- Search by US city name (1 to 100 characters).
- Current conditions: temperature, short forecast, wind speed, wind direction and humidity.
- 5-day forecast table with a weather icon for each day.
- °F/°C toggle.
- Clear error messages for unknown cities, locations outside National Weather Service coverage, timeouts and service failures.
- 10-second timeout on every network request.

## How it works

1. The city text is geocoded to latitude and longitude with [Nominatim](https://nominatim.org/) (OpenStreetMap).
2. The coordinates are sent to the [National Weather Service API](https://www.weather.gov/documentation/services-web-api) (`api.weather.gov/points`) to find the forecast URL.
3. The forecast is fetched and rendered. Nothing is cached, and no city names are stored in the code.

## Project structure

```
Kiro/
├── README.md
├── .kiro/
│   ├── specs/
│   │   ├── us-weather-app/              # Original feature spec
│   │   └── city-search-geocoding-fix/   # Bugfix spec for city search
│   └── steering/project-steering.md     # Project rules
└── us-weather-app/
    ├── index.html        # Page markup
    ├── app.js            # All application logic
    ├── server.ps1        # Static file server (PowerShell)
    ├── start-server.bat  # Starts server.ps1 on Windows
    └── check.ps1         # Runs `node --check` on every .js file
```

## Running the app

Requirements: Windows with PowerShell, and an internet connection. Node.js is only needed for `check.ps1`.

1. Double-click `us-weather-app/start-server.bat`, or run it from a terminal.
2. Open <http://localhost:8080/> in a browser.
3. Type a US city and press **Search**.

The server only serves static files. It does not proxy any requests.

## Checking syntax

```powershell
cd us-weather-app
.\check.ps1
```

## Known issue

City search currently fails for every city with "City not found or lookup failed." The `geocode()` function in `app.js` builds its request against a malformed US Census geocoder URL instead of the Nominatim search endpoint. The fix is specified in `.kiro/specs/city-search-geocoding-fix/` and has not been applied yet.

## Data sources

- Geocoding: Nominatim, © OpenStreetMap contributors. Please follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).
- Weather: National Weather Service (weather.gov).
