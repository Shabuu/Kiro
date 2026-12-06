# Requirements Document

## Introduction

The US Weather App is a small web page that shows current weather conditions and a 5-day forecast table for a city in the United States. The user types a city name. The app converts the city name to coordinates with the Nominatim geocoding service, then requests the forecast from the National Weather Service (NWS) API at api.weather.gov, a public US government source. Weather icons are chosen from the NWS short forecast text and drawn with emoji, so no external image hosts are used. The app is written in HTML and JavaScript only and is served on localhost:8080 by a PowerShell script that starts a local HTTP server. Once basic functionality works, the prototype is opened in a web browser so the user can test it.

## Glossary

- **Weather_App**: The browser-based HTML and JavaScript application that accepts a city name and displays current weather conditions and a 5-day forecast.
- **City_Input**: The text field and submit control where the end user enters a city name.
- **Geocoder**: The Nominatim geocoding service (nominatim.openstreetmap.org) used to convert a city name to latitude and longitude.
- **NWS_API**: The National Weather Service public API at api.weather.gov, used as the source of weather data.
- **Conditions_Display**: The area of the page that shows current weather conditions or a status message.
- **Forecast_Table**: The HTML table in the page that shows one row per forecast day for 5 days.
- **Weather_Icon**: An emoji chosen from the NWS short forecast text (for example sunny, rainy, cloudy, snowy, stormy, or a default icon when no keyword matches).
- **Server_Script**: The PowerShell script that starts a local HTTP server on localhost:8080 to host the Weather_App.
- **Launcher_Script**: A Windows batch script that starts the Server_Script when path issues prevent direct PowerShell startup.
- **Current_Conditions**: The temperature, short forecast description, wind speed, wind direction, and relative humidity returned by the NWS_API for the first forecast period of a location.

## Requirements

### Requirement 1: City Lookup

**User Story:** As a user, I want to enter a US city name and have the app find its location, so that weather can be looked up for the right place without cross-origin errors.

#### Acceptance Criteria

1. THE Weather_App SHALL provide a City_Input that accepts free-text city names of up to 100 characters and SHALL contain no hardcoded or stored list of city names.
2. WHEN the end user submits a city name, THE Weather_App SHALL send the trimmed text to the Geocoder with a restriction to the United States and a result limit of 1, before sending any request to the NWS_API.
3. WHEN the Geocoder returns at least one result within 10 seconds, THE Weather_App SHALL use the latitude and longitude of the first result for the NWS_API requests.
4. IF the submitted city name is empty, whitespace-only, or longer than 100 characters, THEN THE Weather_App SHALL display a message in the Conditions_Display stating that a valid city name is required and SHALL send no request to the Geocoder.
5. IF the Geocoder returns zero results or fails or does not respond within 10 seconds, THEN THE Weather_App SHALL display a message in the Conditions_Display stating that the city was not found or the lookup failed, SHALL send no request to the NWS_API, and SHALL keep the entered text in the City_Input.
6. THE Weather_App SHALL send browser network requests only to the Geocoder and the NWS_API, so that no cross-origin errors appear in the browser console.

### Requirement 2: Current Conditions Display

**User Story:** As a user, I want to see current weather conditions with an icon from a government source, so that I can trust and quickly read the information.

#### Acceptance Criteria

1. WHEN coordinates are obtained, THE Weather_App SHALL request the NWS_API forecast for those coordinates.
2. WHEN the NWS_API returns data within 10 seconds, THE Weather_App SHALL display in the Conditions_Display the city name, a Weather_Icon, temperature in degrees Fahrenheit, short forecast description, wind speed, wind direction, and relative humidity as a percentage.
3. THE Weather_App SHALL choose the Weather_Icon by matching keywords in the NWS short forecast text and SHALL display the default icon when no keyword matches.
4. IF the NWS_API response omits a value, THEN THE Weather_App SHALL display "Not available" in place of that value and SHALL display all other returned values.
5. IF the NWS_API reports the coordinates are outside its coverage, or fails, or does not respond within 10 seconds, THEN THE Weather_App SHALL replace the Conditions_Display content with an error message and SHALL NOT display previous weather values.
6. WHILE a lookup is in progress, THE Weather_App SHALL display a loading message in the Conditions_Display and SHALL remove the loading message within 500 milliseconds after the lookup completes or fails.

### Requirement 3: Five-Day Forecast Table

**User Story:** As a user, I want a 5-day forecast in a table, so that I can plan the coming days.

#### Acceptance Criteria

1. WHEN the NWS_API returns forecast data, THE Weather_App SHALL display a Forecast_Table with one row for each of the next 5 days.
2. THE Weather_App SHALL show in each Forecast_Table row the day name, a Weather_Icon, temperature in degrees Fahrenheit, and the short forecast description.
3. IF the NWS_API returns fewer than 5 days, THEN THE Weather_App SHALL display a row for each day returned.
4. IF the NWS_API request fails or returns no forecast periods, THEN THE Weather_App SHALL display no Forecast_Table rows from a previous search.

### Requirement 4: Local Server and Browser Testing

**User Story:** As a developer, I want to start the app with a script and see it in a browser early, so that I can test the prototype as soon as basic functionality works.

#### Acceptance Criteria

1. WHEN the Server_Script is run, THE Server_Script SHALL start a local HTTP server that serves the Weather_App files on localhost:8080 within 5 seconds and SHALL respond to http://localhost:8080/ with the Weather_App HTML page.
2. IF the Server_Script cannot bind to port 8080, THEN THE Server_Script SHALL print an error message naming port 8080, SHALL start no server on any other port, and SHALL exit with a non-zero exit code.
3. IF a browser requests a path that does not match a Weather_App file, THEN THE Server_Script SHALL respond with a not-found response and SHALL continue serving requests.
4. WHERE path issues prevent the Server_Script from starting directly, THE Launcher_Script SHALL set the working directory to the Weather_App folder and start the Server_Script.
5. WHEN basic city lookup and current conditions work, THE developer SHALL start the server and open http://localhost:8080/ in a web browser so that the user can test the prototype.

### Requirement 5: JavaScript Validity and Simplicity

**User Story:** As a developer, I want a basic validity check and a simple code structure, so that errors are caught quickly and development stays fast.

#### Acceptance Criteria

1. WHEN `node --check` is run against each Weather_App JavaScript file, THE Weather_App SHALL produce exit code 0 and no syntax error output, and this check SHALL be the only automated test.
2. THE Weather_App JavaScript SHALL contain zero `class` declarations, zero `interface` declarations, and no cache or variable that retains geocoding or weather results between separate searches.
3. THE Weather_App JavaScript SHALL implement all behavior with plain function declarations or function expressions.
