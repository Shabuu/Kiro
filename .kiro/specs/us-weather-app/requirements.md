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

1. THE Weather_App SHALL provide a City_Input that accepts free-text city names of 1 to 100 characters, measured after removing leading and trailing whitespace.
2. WHEN the end user submits a city name whose trimmed length is 1 to 100 characters, THE Weather_App SHALL send the trimmed text to the Geocoder with a restriction to the United States and a result limit of 1, before sending any request to the NWS_API.
3. WHEN the Geocoder returns at least one result within 10 seconds of the request being sent, THE Weather_App SHALL use the latitude and longitude of the first result for the NWS_API requests.
4. IF the submitted city name is empty, whitespace-only, or longer than 100 characters after trimming, THEN THE Weather_App SHALL display a message in the Conditions_Display stating that a valid city name is required, SHALL send no request to the Geocoder, and SHALL keep the entered text in the City_Input.
5. IF the Geocoder returns zero results, returns an error, or does not respond within 10 seconds of the request being sent, THEN THE Weather_App SHALL display a message in the Conditions_Display stating that the city was not found or the lookup failed, SHALL send no request to the NWS_API, and SHALL keep the entered text in the City_Input.
6. THE Weather_App SHALL send browser network requests only to the Geocoder and the NWS_API, so that zero cross-origin errors appear in the browser console during a city lookup.
7. THE Weather_App SHALL contain no hardcoded or stored list of city names.
8. WHILE a Geocoder request is in progress, THE Weather_App SHALL ignore further submissions so that no more than 1 Geocoder request is outstanding at a time.

### Requirement 2: Current Conditions Display

**User Story:** As a user, I want to see current weather conditions with an icon from a government source, so that I can trust and quickly read the information.

#### Acceptance Criteria

1. WHEN coordinates are obtained, THE Weather_App SHALL send one forecast request for those coordinates to the NWS_API.
2. WHEN the NWS_API returns data within 10 seconds, THE Weather_App SHALL display in the Conditions_Display, within 500 milliseconds of receiving the data, the city name, a Weather_Icon, temperature in whole degrees Fahrenheit (rounded to the nearest integer), short forecast description, wind speed in miles per hour, wind direction as a 16-point compass abbreviation (N, NNE, NE, and so on), and relative humidity as a whole-number percentage from 0 to 100.
3. WHEN the NWS_API returns a short forecast text, THE Weather_App SHALL choose the Weather_Icon by matching keywords in that text, ignoring letter case.
4. IF the NWS_API response omits a value, THEN THE Weather_App SHALL display "Not available" in place of that value and SHALL display all other returned values.
5. IF the NWS_API reports that the coordinates are outside its coverage or returns an error response, THEN THE Weather_App SHALL replace the Conditions_Display content with an error message indicating whether the cause is out-of-coverage coordinates or a service failure, and SHALL NOT display previous weather values.
6. WHILE a lookup is in progress, THE Weather_App SHALL display a loading message in the Conditions_Display and SHALL remove the loading message within 500 milliseconds after the lookup completes or fails.
7. IF no keyword matches the short forecast text, or the short forecast text is omitted, THEN THE Weather_App SHALL display the default icon as the Weather_Icon.
8. IF the NWS_API does not respond within 10 seconds, THEN THE Weather_App SHALL replace the Conditions_Display content with an error message indicating that the request timed out, SHALL NOT display previous weather values, and SHALL ignore any response that arrives after the 10 seconds.

### Requirement 3: Five-Day Forecast Table

**User Story:** As a user, I want a 5-day forecast in a table, so that I can plan the coming days.

#### Acceptance Criteria

1. WHEN the NWS_API returns forecast data with at least 1 forecast day, THE Weather_App SHALL display a Forecast_Table with one row for each of the next 5 days, ordered chronologically with the earliest day first, within 2 seconds of receiving the response.
2. THE Weather_App SHALL show in each Forecast_Table row the full weekday name (for example, "Monday"), a Weather_Icon, the forecast temperature as a whole number followed by the °F unit label, and the complete short forecast description returned by the NWS_API.
3. IF the NWS_API returns between 1 and 4 forecast days, THEN THE Weather_App SHALL display exactly one row for each day returned and no empty or placeholder rows.
4. IF the NWS_API request fails, does not respond within 10 seconds, or returns zero forecast periods, THEN THE Weather_App SHALL remove all Forecast_Table rows from any previous search and display an error message indicating that the forecast is unavailable.
5. IF a Weather_Icon cannot be loaded for a row, THEN THE Weather_App SHALL display a text placeholder in the icon position and still show the day name, temperature, and short forecast description for that row.

### Requirement 4: Local Server and Browser Testing

**User Story:** As a developer, I want to start the app with a script and see it in a browser early, so that I can test the prototype as soon as basic functionality works.

#### Acceptance Criteria

1. WHEN the Server_Script is run and port 8080 is available, THE Server_Script SHALL start a local HTTP server on localhost:8080 within 5 seconds and SHALL print a message stating the URL http://localhost:8080/.
2. WHEN a browser requests http://localhost:8080/ while the server is running, THE Server_Script SHALL respond with the Weather_App HTML page within 1 second.
3. IF the Server_Script cannot bind to port 8080, THEN THE Server_Script SHALL print an error message naming port 8080, SHALL start no server on any other port, and SHALL exit with a non-zero exit code within 5 seconds.
4. IF a browser requests a path that does not match a file inside the Weather_App folder, THEN THE Server_Script SHALL respond with a not-found response within 1 second and SHALL continue serving subsequent requests.
5. IF a browser requests a path that resolves to a location outside the Weather_App folder, THEN THE Server_Script SHALL respond with a not-found response and SHALL NOT return the contents of any file outside the Weather_App folder.
6. WHERE the current working directory is not the Weather_App folder when the developer starts the app, THE Launcher_Script SHALL set the working directory to the Weather_App folder and start the Server_Script, so that the requirements above are satisfied.
7. WHEN basic city lookup and current conditions work, THE developer SHALL start the server using the Server_Script or Launcher_Script and open http://localhost:8080/ in a web browser so that the user can test the prototype.

### Requirement 5: JavaScript Validity and Simplicity

**User Story:** As a developer, I want a basic validity check and a simple code structure, so that errors are caught quickly and development stays fast.

#### Acceptance Criteria

1. WHEN `node --check` is run against each JavaScript file (every file with a `.js` extension) of the Weather_App, THE Weather_App SHALL produce exit code 0 and empty standard error output for that file.
2. THE Weather_App JavaScript SHALL contain zero `class` declarations, zero `interface` declarations, and zero variables declared outside a function body that store geocoding or weather response data after the search that fetched it has completed.
3. THE Weather_App JavaScript SHALL implement all behavior with function declarations, function expressions, or arrow functions, and SHALL contain zero `class` constructors and zero `new` expressions that instantiate user-defined types.
4. THE Weather_App project SHALL contain exactly one automated test, which is the `node --check` run described in criterion 1, and zero other automated test files or test-runner configurations.
5. IF `node --check` exits with a non-zero code for any Weather_App JavaScript file, THEN THE Weather_App check SHALL report failure, SHALL output the name of each failing file and the line number of the first syntax error in it, and SHALL leave all source files unmodified.
