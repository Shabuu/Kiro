let busy = false;

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

const DEFAULT_ICON = "\uD83C\uDF21\uFE0F";

// Checked in order; first match wins.
const ICON_TABLE = [
  { words: ["thunder"], icon: "\u26C8\uFE0F" },
  { words: ["snow", "sleet", "flurries"], icon: "\u2744\uFE0F" },
  { words: ["rain", "showers", "drizzle"], icon: "\uD83C\uDF27\uFE0F" },
  { words: ["fog", "haze", "smoke"], icon: "\uD83C\uDF2B\uFE0F" },
  { words: ["cloudy", "overcast"], icon: "\u2601\uFE0F" },
  { words: ["partly", "mostly sunny"], icon: "\u26C5" },
  { words: ["sunny", "clear"], icon: "\u2600\uFE0F" }
];

const NOT_AVAILABLE = "Not available";

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 10000);
  try {
    let response;
    try {
      response = await fetch(url, {
        signal: controller.signal,
        headers: { "Accept": "application/json" }
      });
    } catch (e) {
      if (e && e.name === "AbortError") {
        throw new Error("timeout");
      }
      throw new Error("network");
    }
    if (!response.ok) {
      const err = new Error("http");
      err.status = response.status;
      throw err;
    }
    try {
      return await response.json();
    } catch (e) {
      if (controller.signal.aborted || (e && e.name === "AbortError")) {
        throw new Error("timeout");
      }
      throw new Error("network");
    }
  } finally {
    clearTimeout(timer);
  }
}

async function geocode(text) {
  const url = "https://geocoding.geo.census.gov/geocoder/locations/invalid" +
    encodeURIComponent(text) + "&countrycodes=us&format=json&limit=1";
  let results;
  try {
    results = await fetchJson(url);
  } catch (e) {
    throw new Error("geocode");
  }
  if (!Array.isArray(results) || results.length === 0 || !results[0]) {
    throw new Error("geocode");
  }
  return { lat: results[0].lat, lon: results[0].lon, name: results[0].display_name };
}

async function getForecast(lat, lon) {
  let point;
  try {
    point = await fetchJson("https://api.weather.gov/points/" +
      encodeURIComponent(lat) + "," + encodeURIComponent(lon));
  } catch (e) {
    if (e && e.status === 404) {
      throw new Error("coverage");
    }
    throw e;
  }
  const forecastUrl = point && point.properties && point.properties.forecast;
  if (typeof forecastUrl !== "string" || forecastUrl === "") {
    throw new Error("network");
  }
  const forecast = await fetchJson(forecastUrl);
  const periods = forecast && forecast.properties && forecast.properties.periods;
  return Array.isArray(periods) ? periods : [];
}

function iconFor(shortForecast) {
  if (typeof shortForecast !== "string" || shortForecast === "") {
    return DEFAULT_ICON;
  }
  const text = shortForecast.toLowerCase();
  for (let i = 0; i < ICON_TABLE.length; i++) {
    const words = ICON_TABLE[i].words;
    for (let j = 0; j < words.length; j++) {
      if (text.indexOf(words[j]) !== -1) {
        return ICON_TABLE[i].icon;
      }
    }
  }
  return DEFAULT_ICON;
}

function valueOrNA(value, suffix) {
  if (value === null || value === undefined || value === "") {
    return NOT_AVAILABLE;
  }
  return value + (suffix === undefined ? "" : suffix);
}

function formatHumidity(value) {
  if (typeof value !== "number" || !isFinite(value)) {
    return NOT_AVAILABLE;
  }
  const rounded = Math.round(value);
  return Math.min(100, Math.max(0, rounded)) + "%";
}

function formatWindDirection(value) {
  if (typeof value === "string" && COMPASS.indexOf(value) !== -1) {
    return value;
  }
  return NOT_AVAILABLE;
}

function weekdayName(startTime) {
  if (typeof startTime !== "string") {
    return NOT_AVAILABLE;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(startTime);
  if (!match) {
    return NOT_AVAILABLE;
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

let useCelsius = false;
let lastName = null;
let lastPeriods = null;

function formatTemperature(value, sourceUnit) {
  if (typeof value !== "number" || !isFinite(value)) {
    return NOT_AVAILABLE;
  }
  const fahrenheit = sourceUnit === "C" ? value * 9 / 5 + 32 : value;
  if (useCelsius) {
    return Math.round((fahrenheit - 32) * 5 / 9) + "\u00B0C";
  }
  return Math.round(fahrenheit) + "\u00B0F";
}

function renderResults() {
  if (!lastPeriods) {
    return;
  }
  showConditions(lastName, lastPeriods[0]);
  showTable(lastPeriods);
}

function onToggleUnit() {
  useCelsius = !useCelsius;
  document.getElementById("unit-toggle").textContent = useCelsius ? "Switch to \u00B0F" : "Switch to \u00B0C";
  renderResults();
}

function showConditions(name, period) {
  const box = document.getElementById("conditions");
  const p = period || {};
  const humidity = p.relativeHumidity ? p.relativeHumidity.value : undefined;
  const lines = [
    valueOrNA(name),
    iconFor(p.shortForecast),
    "Temperature: " + formatTemperature(p.temperature, p.temperatureUnit),
    "Forecast: " + valueOrNA(p.shortForecast),
    "Wind speed: " + valueOrNA(p.windSpeed),
    "Wind direction: " + formatWindDirection(p.windDirection),
    "Humidity: " + formatHumidity(humidity)
  ];
  box.textContent = "";
  for (let i = 0; i < lines.length; i++) {
    const line = document.createElement("div");
    line.textContent = lines[i];
    box.appendChild(line);
  }
}

function pickDays(periods) {
  const dates = [];
  const groups = {};
  const list = Array.isArray(periods) ? periods : [];
  for (let i = 0; i < list.length; i++) {
    const period = list[i];
    const start = period && period.startTime;
    const match = typeof start === "string" ? /^(\d{4}-\d{2}-\d{2})/.exec(start) : null;
    if (!match) {
      continue;
    }
    const date = match[1];
    if (!groups[date]) {
      groups[date] = [];
      dates.push(date);
    }
    groups[date].push(period);
  }
  dates.sort();
  const days = [];
  for (let d = 0; d < dates.length && days.length < 5; d++) {
    const group = groups[dates[d]];
    let chosen = group[0];
    for (let k = 0; k < group.length; k++) {
      if (group[k].isDaytime === true) {
        chosen = group[k];
        break;
      }
    }
    days.push(chosen);
  }
  return days;
}

function showTable(periods) {
  const body = document.getElementById("forecast-body");
  body.textContent = "";
  const days = pickDays(periods);
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const row = document.createElement("tr");
    const icon = iconFor(day.shortForecast);
    const cells = [
      weekdayName(day.startTime),
      icon === "" ? "[no icon]" : icon,
      formatTemperature(day.temperature, day.temperatureUnit),
      valueOrNA(day.shortForecast)
    ];
    for (let c = 0; c < cells.length; c++) {
      const cell = document.createElement("td");
      cell.textContent = cells[c];
      row.appendChild(cell);
    }
    body.appendChild(row);
  }
}

function showError(message) {
  lastPeriods = null;
  document.getElementById("conditions").textContent = message;
  document.getElementById("forecast-body").textContent = "";
}

function messageFor(error, stage) {
  const code = error && error.message;
  if (code === "invalid") {
    return "A valid city name is required.";
  }
  if (stage === "geocode" || code === "geocode") {
    return "City not found or lookup failed.";
  }
  if (code === "coverage") {
    return "That location is outside National Weather Service coverage.";
  }
  if (code === "timeout") {
    return "The request timed out. Forecast is unavailable.";
  }
  if (code === "empty") {
    return "Forecast is unavailable.";
  }
  return "Weather service failure. Forecast is unavailable.";
}

async function search(text) {
  if (busy) {
    return;
  }
  const trimmed = String(text === undefined || text === null ? "" : text).trim();
  if (trimmed.length === 0 || trimmed.length > 100) {
    showError(messageFor(new Error("invalid"), "geocode"));
    return;
  }
  busy = true;
  const button = document.getElementById("search");
  const box = document.getElementById("conditions");
  button.disabled = true;
  showError("");
  box.textContent = "Loading...";
  let stage = "geocode";
  try {
    const place = await geocode(trimmed);
    stage = "forecast";
    const periods = await getForecast(place.lat, place.lon);
    if (!Array.isArray(periods) || periods.length === 0) {
      throw new Error("empty");
    }
    lastName = place.name;
    lastPeriods = periods;
    renderResults();
  } catch (e) {
    showError(messageFor(e, stage));
  } finally {
    if (box.textContent === "Loading...") {
      box.textContent = "";
    }
    busy = false;
    button.disabled = false;
  }
}

function onSubmit(event) {
  event.preventDefault();
  search(document.getElementById("city").value);
}

document.getElementById("form").addEventListener("submit", onSubmit);
document.getElementById("unit-toggle").addEventListener("click", onToggleUnit);
