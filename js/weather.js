const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const RECENT_KEY = "recentCities";
const SAVED_KEY = "savedCities";
const MAX_RECENT = 6;

let lastPlace = null;
let lastAttempt = null;
let toastTimer;

let recentCities = readList(RECENT_KEY);
let savedCities = readList(SAVED_KEY);

const searchForm = document.getElementById("weather-form");
const cityInput = document.getElementById("city-input");
const cityError = document.getElementById("city-error");
const locationButton = document.getElementById("location-btn");
const locationMessage = document.getElementById("location-message");

const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const emptyState = document.getElementById("empty-state");

const currentSection = document.getElementById("current");
const currentCard = document.getElementById("current-card");
const placeLine = document.getElementById("place-line");
const currentIcon = document.getElementById("current-icon");
const currentCaption = document.getElementById("current-caption");
const currentTemp = document.getElementById("current-temp");
const currentCondition = document.getElementById("current-condition");

const statFeels = document.getElementById("stat-feels");
const statWind = document.getElementById("stat-wind");
const statHumidity = document.getElementById("stat-humidity");

const factTime = document.getElementById("fact-time");
const factCoordinates = document.getElementById("fact-coordinates");
const factTimezone = document.getElementById("fact-timezone");

const forecastSection = document.getElementById("forecast");
const forecastCard = document.getElementById("forecast-card");
const forecastCaption = document.getElementById("forecast-caption");
const forecastBody = document.getElementById("forecast-body");

const recentList = document.getElementById("recent-list");
const recentEmpty = document.getElementById("recent-empty");
const clearRecent = document.getElementById("clear-recent");

const savedList = document.getElementById("saved-list");
const savedEmpty = document.getElementById("saved-empty");
const savedCount = document.getElementById("saved-count");

const saveButton = document.getElementById("save-btn");


// Weather codes used by Open-Meteo (WMO codes)
const WEATHER_CODES = {
    0: { label: "Clear sky", group: "clear" },
    1: { label: "Mainly clear", group: "partly" },
    2: { label: "Partly cloudy", group: "partly" },
    3: { label: "Overcast", group: "cloudy" },
    45: { label: "Fog", group: "fog" },
    48: { label: "Depositing rime fog", group: "fog" },
    51: { label: "Light drizzle", group: "drizzle" },
    53: { label: "Moderate drizzle", group: "drizzle" },
    55: { label: "Dense drizzle", group: "drizzle" },
    56: { label: "Light freezing drizzle", group: "drizzle" },
    57: { label: "Dense freezing drizzle", group: "drizzle" },
    61: { label: "Slight rain", group: "rain" },
    63: { label: "Moderate rain", group: "rain" },
    65: { label: "Heavy rain", group: "rain" },
    66: { label: "Light freezing rain", group: "rain" },
    67: { label: "Heavy freezing rain", group: "rain" },
    71: { label: "Slight snowfall", group: "snow" },
    73: { label: "Moderate snowfall", group: "snow" },
    75: { label: "Heavy snowfall", group: "snow" },
    77: { label: "Snow grains", group: "snow" },
    80: { label: "Slight rain showers", group: "shower" },
    81: { label: "Moderate rain showers", group: "shower" },
    82: { label: "Violent rain showers", group: "shower" },
    85: { label: "Slight snow showers", group: "snow" },
    86: { label: "Heavy snow showers", group: "snow" },
    95: { label: "Thunderstorm", group: "thunder" },
    96: { label: "Thunderstorm with slight hail", group: "thunder" },
    99: { label: "Thunderstorm with heavy hail", group: "thunder" }
};

// Icon parts
const SUN = '<circle class="icon-sun" cx="32" cy="24" r="10"></circle>' +
    '<g class="icon-rays">' +
    '<line x1="32" y1="5" x2="32" y2="10"></line>' +
    '<line x1="32" y1="38" x2="32" y2="43"></line>' +
    '<line x1="13" y1="24" x2="18" y2="24"></line>' +
    '<line x1="46" y1="24" x2="51" y2="24"></line>' +
    '<line x1="19" y1="11" x2="22" y2="14"></line>' +
    '<line x1="42" y1="34" x2="45" y2="37"></line>' +
    '<line x1="45" y1="11" x2="42" y2="14"></line>' +
    '<line x1="22" y1="34" x2="19" y2="37"></line>' +
    '</g>';

const MOON = '<path class="icon-moon" ' +
    'd="M34.1 12.1A16 16 0 1 0 45.9 35.9 14 14 0 0 1 34.1 12.1Z"></path>';

const CLOUD = '<g class="icon-cloud">' +
    '<circle cx="24" cy="32" r="9"></circle>' +
    '<circle cx="36" cy="27" r="11"></circle>' +
    '<circle cx="45" cy="33" r="8"></circle>' +
    '<rect x="16" y="33" width="32" height="9" rx="4.5"></rect>' +
    '</g>';

const SMALL_CLOUD = '<g class="icon-cloud" transform="translate(6 6)">' +
    '<circle cx="26" cy="32" r="8"></circle>' +
    '<circle cx="37" cy="28" r="9"></circle>' +
    '<circle cx="45" cy="34" r="7"></circle>' +
    '<rect x="19" y="34" width="27" height="8" rx="4"></rect>' +
    '</g>';

const DROPS = '<line class="icon-drop" x1="24" y1="46" x2="21" y2="53"></line>' +
    '<line class="icon-drop" x1="33" y1="46" x2="30" y2="53"></line>' +
    '<line class="icon-drop" x1="42" y1="46" x2="39" y2="53"></line>';

const TWO_DROPS = '<line class="icon-drop" x1="27" y1="46" x2="24" y2="52"></line>' +
    '<line class="icon-drop" x1="38" y1="46" x2="35" y2="52"></line>';

const SNOW = '<g class="icon-snow">' +
    '<circle cx="24" cy="49" r="2.4"></circle>' +
    '<circle cx="33" cy="54" r="2.4"></circle>' +
    '<circle cx="42" cy="49" r="2.4"></circle>' +
    '</g>';

const FOG_LINES = '<line class="icon-fog" x1="18" y1="47" x2="46" y2="47"></line>' +
    '<line class="icon-fog" x1="22" y1="54" x2="42" y2="54"></line>';

const BOLT = '<polygon class="icon-bolt" ' +
    'points="35,44 25,56 32,56 29,62 41,49 34,49 38,44"></polygon>';


// Return an icon for a weather code
function weatherIcon(code, isDay) {
    const weather = WEATHER_CODES[code] || {
        label: "Unknown",
        group: "cloudy"
    };

    let parts = "";

    if (weather.group === "clear") {
        parts = isDay ? SUN : MOON;

    } else if (weather.group === "partly") {
        parts = isDay ? SUN + SMALL_CLOUD : MOON + SMALL_CLOUD;

    } else if (weather.group === "cloudy") {
        parts = CLOUD;

    } else if (weather.group === "fog") {
        parts = CLOUD + FOG_LINES;

    } else if (weather.group === "drizzle") {
        parts = CLOUD + TWO_DROPS;

    } else if (weather.group === "rain") {
        parts = CLOUD + DROPS;

    } else if (weather.group === "snow") {
        parts = CLOUD + SNOW;

    } else if (weather.group === "shower") {
        parts = SUN + SMALL_CLOUD + TWO_DROPS;

    } else if (weather.group === "thunder") {
        parts = CLOUD + BOLT;
    }

    return '<svg viewBox="0 0 64 64" aria-hidden="true" ' +
        'focusable="false">' + parts + "</svg>";
}


// Return the text for a weather code
function weatherLabel(code) {
    const weather = WEATHER_CODES[code];

    return weather ? weather.label : "Unknown conditions";
}


// Read a saved list from LocalStorage
function readList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");

        return Array.isArray(value) ? value : [];

    } catch (error) {
        console.error(error);

        return [];
    }
}


// Save a list to LocalStorage
function saveList(key, list) {
    localStorage.setItem(key, JSON.stringify(list));
}


// Build a small object for a place
function makePlace(name, admin1, country, latitude, longitude) {
    return {
        name: name,
        admin1: admin1 || "",
        country: country || "",
        latitude: Number(latitude),
        longitude: Number(longitude)
    };
}


// A stable id for a place
function placeId(place) {
    return [
        place.name,
        place.country,
        place.latitude.toFixed(2),
        place.longitude.toFixed(2)
    ].join("|").toLowerCase();
}


// Short description of a place
function placeLabel(place) {
    const parts = [place.name];

    if (place.admin1 && place.admin1 !== place.name) {
        parts.push(place.admin1);
    }

    if (place.country) {
        parts.push(place.country);
    }

    return parts.join(", ");
}


// Manage loading, error and empty states
function showState(state) {
    loadingState.hidden = state !== "loading";
    errorState.hidden = state !== "error";
    emptyState.hidden = state !== "empty";

    const ready = state === "success";

    currentCard.hidden = !ready;
    forecastCard.hidden = !ready;

    currentSection.hidden = state === "loading" || state === "error";
    forecastSection.hidden = state === "loading" || state === "error";

    if (state === "loading") {
        placeLine.textContent = "Loading weather data...";
    }
}


// Clear the validation error
function clearCityError() {
    cityError.textContent = "";
    cityInput.classList.remove("invalid");
    cityInput.removeAttribute("aria-invalid");
}


// Check the city name before sending a request
function validateCity(value) {
    if (value.length === 0) {
        return "Please enter a city name.";
    }

    if (value.length < 2) {
        return "Enter at least two characters.";
    }

    if (value.length > 60) {
        return "City name is too long.";
    }

    if (!/^[\p{L}\s.'’\-]+$/u.test(value)) {
        return "Please enter a valid city name.";
    }

    return "";
}


// Search a city by name
async function searchCity(name) {
    lastAttempt = { type: "search", name: name };

    showState("loading");

    try {
        const params = new URLSearchParams({
            name: name,
            count: "1",
            language: "en",
            format: "json"
        });

        const response = await fetch(
            GEOCODING_URL + "?" + params.toString()
        );

        if (!response.ok) {
            throw new Error(
                "The city search service returned an error."
            );
        }

        const result = await response.json();

        if (!result.results || result.results.length === 0) {
            placeLine.textContent = 'No city matches "' + name + '".';

            showState("empty");

            return;
        }

        const match = result.results[0];

        const place = makePlace(
            match.name,
            match.admin1,
            match.country,
            match.latitude,
            match.longitude
        );

        await loadWeather(place);

    } catch (error) {
        console.error(error);

        document.getElementById("api-error-message").textContent =
            errorMessage(error);

        placeLine.textContent = "Unable to load the weather.";

        showState("error");
    }
}


// Load the current weather and the forecast for a place
async function loadWeather(place) {
    lastAttempt = { type: "place", place: place };

    showState("loading");

    try {
        const params = new URLSearchParams({
            latitude: String(place.latitude),
            longitude: String(place.longitude),
            current: "temperature_2m,relative_humidity_2m," +
                "apparent_temperature,weather_code,wind_speed_10m,is_day",
            daily: "weather_code,temperature_2m_max," +
                "temperature_2m_min,precipitation_probability_max",
            timezone: "auto",
            forecast_days: "7"
        });

        const response = await fetch(
            FORECAST_URL + "?" + params.toString()
        );

        if (!response.ok) {
            throw new Error(
                "The weather service returned an error."
            );
        }

        const data = await response.json();

        if (!data.current || !data.daily) {
            throw new Error("Invalid weather response.");
        }

        lastPlace = place;

        renderCurrent(place, data);
        renderForecast(place, data);

        placeLine.textContent = placeLabel(place);

        showState("success");

        if (!place.isLocation) {
            addRecent(place);
        }

        updateSaveButton();

    } catch (error) {
        console.error(error);

        document.getElementById("api-error-message").textContent =
            errorMessage(error);

        placeLine.textContent = "Unable to load the weather.";

        showState("error");
    }
}


// Readable text for a failed request
function errorMessage(error) {
    if (!navigator.onLine || error instanceof TypeError) {
        return "Please check your internet connection and try again.";
    }

    return error.message;
}


// Display the current conditions
function renderCurrent(place, data) {
    const current = data.current;
    const code = current.weather_code;

    currentIcon.innerHTML = weatherIcon(code, current.is_day === 1);

    currentCaption.textContent =
        weatherLabel(code) + " in " + place.name;

    currentTemp.textContent =
        Math.round(current.temperature_2m) + "°C";

    currentCondition.textContent = weatherLabel(code);

    statFeels.textContent =
        Math.round(current.apparent_temperature) + "°C";

    statWind.textContent =
        Math.round(current.wind_speed_10m) + " km/h";

    statHumidity.textContent =
        Math.round(current.relative_humidity_2m) + "%";

    factTime.textContent = formatLocalTime(current.time);

    factCoordinates.textContent =
        place.latitude.toFixed(2) + "°, " +
        place.longitude.toFixed(2) + "°";

    factTimezone.textContent = data.timezone || "N/A";
}


// Display the seven day forecast table
function renderForecast(place, data) {
    const daily = data.daily;

    forecastBody.replaceChildren();

    forecastCaption.textContent =
        "Seven-day forecast for " + place.name;

    daily.time.forEach(function (date, index) {
        const code = daily.weather_code[index];

        const row = document.createElement("tr");

        if (index === 0) {
            row.className = "today-row";
        }

        const dayCell = document.createElement("td");

        dayCell.className = "forecast-day";
        dayCell.textContent =
            index === 0 ? "Today" : formatDay(date);

        row.appendChild(dayCell);

        const dateCell = document.createElement("td");

        dateCell.textContent = formatDate(date);

        row.appendChild(dateCell);

        const weatherCell = document.createElement("td");
        const weatherBox = document.createElement("div");
        const icon = document.createElement("span");

        weatherBox.className = "forecast-weather";

        icon.innerHTML = weatherIcon(code, true);

        weatherBox.appendChild(icon);

        weatherBox.appendChild(
            document.createTextNode(weatherLabel(code))
        );

        weatherCell.appendChild(weatherBox);
        row.appendChild(weatherCell);

        const values = [
            Math.round(daily.temperature_2m_max[index]) + "°",
            Math.round(daily.temperature_2m_min[index]) + "°",
            Math.round(
                daily.precipitation_probability_max[index] || 0
            ) + "%"
        ];

        values.forEach(function (value) {
            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        forecastBody.appendChild(row);
    });
}


// Turn "2026-12-15T21:00" into "21:00"
function formatLocalTime(value) {
    const time = String(value).split("T")[1] || "";

    return time.slice(0, 5) || "N/A";
}


// Turn "2026-12-15" into "Monday"
function formatDay(value) {
    const parts = String(value).split("-");

    const date = new Date(
        Date.UTC(
            Number(parts[0]),
            Number(parts[1]) - 1,
            Number(parts[2])
        )
    );

    const days = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday"
    ];

    return days[date.getUTCDay()];
}


// Turn "2026-12-15" into "15 Dec"
function formatDate(value) {
    const parts = String(value).split("-");

    const months = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    return Number(parts[2]) + " " + months[Number(parts[1]) - 1];
}


// Add a city to the recent list
function addRecent(place) {
    const id = placeId(place);

    recentCities = recentCities.filter(function (item) {
        return placeId(item) !== id;
    });

    recentCities.unshift(place);

    recentCities = recentCities.slice(0, MAX_RECENT);

    saveList(RECENT_KEY, recentCities);

    displayRecent();
}


// Display the recent cities
function displayRecent() {
    recentList.replaceChildren();

    recentEmpty.hidden = recentCities.length > 0;
    clearRecent.hidden = recentCities.length === 0;

    recentCities.forEach(function (place) {
        recentList.appendChild(createPlaceItem(place, function () {
            removeRecent(place);
        }));
    });
}


// Remove one recent city
function removeRecent(place) {
    const id = placeId(place);

    recentCities = recentCities.filter(function (item) {
        return placeId(item) !== id;
    });

    saveList(RECENT_KEY, recentCities);

    displayRecent();

    showToast(place.name + " removed from recent cities");
}


// Display the saved cities
function displaySaved() {
    savedList.replaceChildren();

    savedEmpty.hidden = savedCities.length > 0;

    savedCount.textContent = savedCities.length + " saved";

    savedCities.forEach(function (place) {
        savedList.appendChild(createPlaceItem(place, function () {
            removeSaved(place);
        }));
    });
}


// Create one row for a recent or saved city
function createPlaceItem(place, removeHandler) {
    const item = document.createElement("li");
    const openButton = document.createElement("button");
    const name = document.createElement("span");
    const details = document.createElement("span");
    const removeButton = document.createElement("button");

    item.className = "place-item";

    openButton.type = "button";
    openButton.className = "place-open";

    name.textContent = place.name;
    details.textContent =
        [place.admin1, place.country].filter(Boolean).join(", ") ||
        "Weather";

    openButton.appendChild(name);
    openButton.appendChild(details);

    openButton.addEventListener("click", function () {
        cityInput.value = place.name;

        clearCityError();

        locationMessage.hidden = true;

        loadWeather(place);
    });

    removeButton.type = "button";
    removeButton.className = "remove-btn";
    removeButton.textContent = "Remove";
    removeButton.setAttribute(
        "aria-label",
        "Remove " + place.name
    );

    removeButton.addEventListener("click", removeHandler);

    item.appendChild(openButton);
    item.appendChild(removeButton);

    return item;
}


// Check whether the current city is saved
function isSaved(place) {
    const id = placeId(place);

    return savedCities.some(function (item) {
        return placeId(item) === id;
    });
}


// Add or remove the current city from the saved list
function toggleSaved() {
    if (!lastPlace) {
        return;
    }

    if (isSaved(lastPlace)) {
        removeSaved(lastPlace);

    } else {
        savedCities.push(lastPlace);

        saveList(SAVED_KEY, savedCities);

        displaySaved();
        updateSaveButton();

        showToast(lastPlace.name + " saved to your cities");
    }
}


// Remove a saved city
function removeSaved(place) {
    const id = placeId(place);

    savedCities = savedCities.filter(function (item) {
        return placeId(item) !== id;
    });

    saveList(SAVED_KEY, savedCities);

    displaySaved();
    updateSaveButton();

    showToast(place.name + " removed from saved cities");
}


// Update the save button
function updateSaveButton() {
    if (!lastPlace) {
        saveButton.hidden = true;
        return;
    }

    const saved = isSaved(lastPlace);

    saveButton.hidden = false;
    saveButton.classList.toggle("saved", saved);

    saveButton.textContent = saved ? "Saved" : "Save City";

    saveButton.setAttribute("aria-pressed", String(saved));
}


// Use the browser location
function useMyLocation() {
    if (!navigator.geolocation) {
        showLocationMessage(
            "This browser does not support location access."
        );

        return;
    }

    locationButton.disabled = true;

    showLocationMessage("Getting your location...");

    navigator.geolocation.getCurrentPosition(
        function (position) {
            locationButton.disabled = false;

            locationMessage.hidden = true;

            const place = makePlace(
                "My Location",
                "",
                "",
                position.coords.latitude,
                position.coords.longitude
            );

            place.isLocation = true;

            cityInput.value = "";

            clearCityError();

            loadWeather(place);
        },
        function (error) {
            locationButton.disabled = false;

            let message = "Unable to get your location.";

            if (error.code === error.PERMISSION_DENIED) {
                message =
                    "Location access was blocked. " +
                    "Allow it in the browser, or search a city instead.";
            } else if (error.code === error.POSITION_UNAVAILABLE) {
                message =
                    "Your location is not available right now.";
            } else if (error.code === error.TIMEOUT) {
                message = "Getting your location took too long.";
            }

            showLocationMessage(message);
        },
        {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000
        }
    );
}


// Show a message under the search form
function showLocationMessage(message) {
    locationMessage.textContent = message;
    locationMessage.hidden = false;
}


// Display a notification
function showToast(message) {
    const toast = document.getElementById("toast");

    clearTimeout(toastTimer);

    toast.textContent = message;
    toast.hidden = false;

    toastTimer = setTimeout(function () {
        toast.hidden = true;
    }, 2500);
}


// Search form validation
searchForm.addEventListener("submit", function (event) {
    event.preventDefault();

    clearCityError();

    const value = cityInput.value.trim();

    const error = validateCity(value);

    if (error !== "") {
        cityError.textContent = error;

        cityInput.classList.add("invalid");
        cityInput.setAttribute("aria-invalid", "true");
        cityInput.focus();

        return;
    }

    locationMessage.hidden = true;

    searchCity(value);
});


// Clear errors while typing
cityInput.addEventListener("input", clearCityError);


// Location button
locationButton.addEventListener("click", useMyLocation);


// Save the current city
saveButton.addEventListener("click", toggleSaved);


// Clear the recent list
clearRecent.addEventListener("click", function () {
    recentCities = [];

    saveList(RECENT_KEY, recentCities);

    displayRecent();

    showToast("Recent cities cleared");
});


// Retry the last request
document.getElementById("retry-btn")
    .addEventListener("click", function () {
        if (!lastAttempt) {
            showState("idle");

            return;
        }

        if (lastAttempt.type === "search") {
            searchCity(lastAttempt.name);
        } else {
            loadWeather(lastAttempt.place);
        }
    });


// Initialize the page
displayRecent();
displaySaved();
updateSaveButton();
showState("idle");
