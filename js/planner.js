/*
 * Travel Planner page (planner.html)
 *
 * Search a country (REST Countries API), choose trip dates, add activities
 * and save the trips in LocalStorage.
 *
 * LocalStorage keys
 *   "trips"     (this page)  array of trips, see the structure below
 *   "favorites" (shared)     array of country objects (see explore.js and
 *                            favorites.js) with "status" ("want"/"visited")
 *                            and "note". This page reads it and adds/removes
 *                            entries from the country card; other entries and
 *                            fields are never changed.
 *   "theme"     (shared)     handled by common.js
 * sessionStorage key
 *   "planner.countries"      cache of the country list for this browser tab
 *
 * Trip structure
 *   {
 *     id:         number,
 *     country:    { code, name, officialName, capital, region, subregion,
 *                   population, area, flag, flagAlt, languages, currencies },
 *     startDate:  "YYYY-MM-DD",
 *     endDate:    "YYYY-MM-DD",
 *     activities: [ "text", ... ]   (the order is the order of the plan)
 *   }
 *
 * Everything is inside one function so no generic global variables are
 * created (common.js and config.js share the same global scope).
 */
(function () {
    "use strict";

    const API_URL = "https://api.restcountries.com/countries/v5";
    const API_TIMEOUT_MS = 15000;
    const TRIPS_KEY = "trips";
    const FAVORITES_KEY = "favorites";
    const COUNTRIES_CACHE_KEY = "planner.countries";
    const MAX_ACTIVITIES = 15;
    const MS_PER_DAY = 86400000;
    const MIN_DATE = "2000-01-01";
    const MAX_DATE = "2100-12-31";

    // Page state
    let allCountries = [];
    let selectedCountry = null;
    let draftActivities = [];
    let editingTripId = null;
    let editingActivityIndex = null;
    let tripToDelete = null;
    let toastTimer = null;
    let trips = loadTrips();

    // Elements
    const searchForm = document.getElementById("search-form");
    const searchInput = document.getElementById("country-search");
    const searchError = document.getElementById("search-error");
    const searchButton = document.getElementById("search-btn");
    const resetButton = document.getElementById("reset-btn");

    const loadingState = document.getElementById("loading-state");
    const errorState = document.getElementById("error-state");
    const errorMessage = document.getElementById("api-error-message");
    const emptyState = document.getElementById("empty-state");
    const retryButton = document.getElementById("retry-btn");
    const resultsBox = document.getElementById("results-box");
    const resultsCount = document.getElementById("results-count");
    const searchResults = document.getElementById("search-results");

    const favoritesPicker = document.getElementById("favorites-picker");
    const favoritesChips = document.getElementById("favorites-chips");

    const selectedCard = document.getElementById("selected-country");
    const selectedLabel = document.getElementById("selected-label");
    const favoriteButton = document.getElementById("favorite-btn");

    const tripForm = document.getElementById("trip-form");
    const formTitle = document.getElementById("form-title");
    const startInput = document.getElementById("start-date");
    const endInput = document.getElementById("end-date");
    const activityInput = document.getElementById("activity-input");
    const addActivityButton = document.getElementById("add-activity-btn");
    const activityList = document.getElementById("activity-list");
    const tripError = document.getElementById("trip-error");
    const saveButton = document.getElementById("save-trip-btn");
    const cancelButton = document.getElementById("cancel-edit-btn");

    const tripsCount = document.getElementById("trips-count");
    const tripsEmpty = document.getElementById("trips-empty");
    const tripsWrapper = document.getElementById("trips-table-wrapper");
    const tripsBody = document.getElementById("trips-table-body");

    const confirmDialog = document.getElementById("confirm-dialog");
    const confirmText = document.getElementById("confirm-text");
    const confirmDeleteButton = document.getElementById("confirm-delete-btn");
    const confirmCancelButton = document.getElementById("confirm-cancel-btn");


    /* ---------- Safe storage helpers ---------- */

    // Read a JSON array from a storage object. Returns [] when the data is
    // missing, broken or is not an array, so a corrupted value never crashes.
    function readArray(storage, key) {
        try {
            const data = JSON.parse(storage.getItem(key));
            return Array.isArray(data) ? data : [];
        } catch (error) {
            return [];
        }
    }

    // Write a value to a storage object. Returns false if the browser refuses
    // (private mode, full storage...).
    function writeJson(storage, key, value) {
        try {
            storage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error("Could not save " + key, error);
            return false;
        }
    }

    function isIsoDate(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        return !Number.isNaN(new Date(value + "T00:00:00").getTime());
    }

    // Keep only the fields this page needs and give missing ones a default.
    // Returns null if the object is not a usable country.
    function cleanCountry(country) {
        if (!country || typeof country.code !== "string" || typeof country.name !== "string") {
            return null;
        }

        return {
            code: country.code,
            name: country.name,
            officialName: country.officialName || country.name,
            capital: country.capital || "N/A",
            region: country.region || "Unknown",
            subregion: country.subregion || "N/A",
            population: Number(country.population) || 0,
            area: Number(country.area) || 0,
            flag: typeof country.flag === "string" ? country.flag : "",
            flagAlt: country.flagAlt || "Flag of " + country.name,
            languages: country.languages || "N/A",
            currencies: country.currencies || "N/A"
        };
    }

    // Load the saved trips and drop any entry that is damaged.
    function loadTrips() {
        const valid = [];

        readArray(localStorage, TRIPS_KEY).forEach(function (item) {
            const country = cleanCountry(item && item.country);

            if (
                country === null ||
                typeof item.id !== "number" ||
                !isIsoDate(item.startDate) ||
                !isIsoDate(item.endDate) ||
                item.startDate < MIN_DATE ||
                item.endDate > MAX_DATE ||
                item.endDate < item.startDate ||
                !Array.isArray(item.activities)
            ) {
                return;
            }

            valid.push({
                id: item.id,
                country: country,
                startDate: item.startDate,
                endDate: item.endDate,
                activities: item.activities.filter(function (text) {
                    return typeof text === "string" && text.trim() !== "";
                })
            });
        });

        return valid;
    }

    function saveTrips() {
        return writeJson(localStorage, TRIPS_KEY, trips);
    }

    // Favorites saved by the other pages (only usable countries)
    function loadFavoriteCountries() {
        return readArray(localStorage, FAVORITES_KEY)
            .map(cleanCountry)
            .filter(Boolean);
    }


    /* ---------- API ---------- */

    // Show only one of: loading, error, empty or results ("none" hides all)
    function showState(state) {
        loadingState.hidden = state !== "loading";
        errorState.hidden = state !== "error";
        emptyState.hidden = state !== "empty";
        resultsBox.hidden = state !== "results";
    }

    // GET one page of countries with query parameters
    async function fetchCountryPage(offset) {
        const controller = new AbortController();
        const timer = setTimeout(function () {
            controller.abort();
        }, API_TIMEOUT_MS);

        const params = new URLSearchParams({
            limit: "100",
            offset: String(offset),
            response_fields:
                "names,codes,capitals,region,subregion," +
                "continents,population,area,flag,languages,currencies"
        });

        try {
            const response = await fetch(API_URL + "?" + params.toString(), {
                headers: { "Authorization": "Bearer " + API_KEY },
                signal: controller.signal
            });

            const result = await response.json();

            if (!response.ok || result.success === false) {
                throw new Error(
                    result.errors?.[0]?.message || "The server returned an error (" + response.status + ")."
                );
            }

            // Validate the response before using it
            if (!Array.isArray(result.data?.objects)) {
                throw new Error("The server sent an unexpected response.");
            }

            return result.data;
        } finally {
            clearTimeout(timer);
        }
    }

    // Load every country once. The list is cached for this browser tab so
    // reloading the page does not repeat the requests.
    async function loadCountries() {
        searchButton.disabled = true;

        const cached = readArray(sessionStorage, COUNTRIES_CACHE_KEY);

        if (cached.length > 0) {
            allCountries = cached;
            searchButton.disabled = false;
            showState("none");
            return;
        }

        showState("loading");

        try {
            if (typeof API_KEY === "undefined") {
                throw new Error("API key not found. Create js/config.js first.");
            }

            const countries = [];
            let offset = 0;
            let hasMore = true;

            while (hasMore) {
                const data = await fetchCountryPage(offset);

                if (data.objects.length === 0) {
                    break;
                }

                countries.push(...data.objects);
                offset += data.objects.length;
                hasMore = data.meta?.more === true;
            }

            allCountries = countries
                .filter(isApiCountry)
                .map(normalizeCountry)
                .sort(function (a, b) {
                    return a.name.localeCompare(b.name);
                });

            if (allCountries.length === 0) {
                throw new Error("No country data was received.");
            }

            writeJson(sessionStorage, COUNTRIES_CACHE_KEY, allCountries);
            searchButton.disabled = false;
            showState("none");
        } catch (error) {
            console.error(error);
            errorMessage.textContent = describeApiError(error);
            showState("error");
        }
    }

    // Turn a technical error into a message the user understands
    function describeApiError(error) {
        if (error.name === "AbortError") {
            return "The request took too long. Please try again.";
        }

        if (error instanceof TypeError) {
            return "Unable to connect. Please try again.";
        }

        return error.message || "Unable to connect. Please try again.";
    }

    function isApiCountry(country) {
        return Boolean(country?.names?.common && country?.codes?.alpha_2 && country?.codes?.alpha_3);
    }

    // Convert API data to the structure shared by all pages
    function normalizeCountry(country) {
        const code = country.codes.alpha_2.toLowerCase();

        let region = country.region || country.continents?.[0] || "Unknown";

        if (region === "North America" || region === "South America") {
            region = "Americas";
        }

        return {
            code: country.codes.alpha_3,
            name: country.names.common,
            officialName: country.names.official || country.names.common,
            capital: getNames(country.capitals),
            region: region,
            subregion: country.subregion || "N/A",
            population: country.population || 0,
            area: country.area?.kilometers || 0,
            flag: "https://flags.restcountries.com/v5/w320/" + code + ".png",
            flagAlt: "Flag of " + country.names.common,
            languages: getNames(country.languages),
            currencies: getNames(country.currencies)
        };
    }

    // Extract readable names from API arrays or objects
    function getNames(items) {
        if (!items) {
            return "N/A";
        }

        const values = Array.isArray(items) ? items : Object.values(items);

        const names = values.map(function (item) {
            if (typeof item === "string") {
                return item;
            }

            return item.name || item.english_name || item.name_en || item.code || "";
        });

        return names.filter(Boolean).join(", ") || "N/A";
    }


    /* ---------- Country search ---------- */

    // Constraint Validation API: the attributes in the HTML (required,
    // minlength, pattern) set input.validity, and here each flag is turned
    // into a friendly message. Returns "" when the input is valid.
    function getSearchError(input) {
        const text = input.value.trim();

        if (input.validity.valueMissing || text === "") {
            return "Please enter a country name.";
        }

        if (input.validity.tooShort || text.length < 2) {
            return "Please enter at least 2 characters.";
        }

        if (input.validity.patternMismatch) {
            return "Country names can only contain letters and spaces.";
        }

        return "";
    }

    // Show (or clear) the message under the search field
    function showSearchError(message) {
        searchError.textContent = message;
        searchInput.classList.toggle("invalid", message !== "");
    }

    // Live feedback: once an error is shown, update it while the user types
    searchInput.addEventListener("input", function () {
        if (searchError.textContent !== "") {
            showSearchError(getSearchError(searchInput));
        }
    });

    searchForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const text = searchInput.value.trim();
        const message = getSearchError(searchInput);

        showSearchError(message);

        if (message !== "") {
            return;
        }

        const matches = allCountries.filter(function (country) {
            return country.name.toLowerCase().includes(text.toLowerCase());
        });

        if (matches.length === 0) {
            showState("empty");
            return;
        }

        renderSearchResults(matches);
    });

    // Reset button: clear the search and the result list
    resetButton.addEventListener("click", function () {
        searchError.textContent = "";
        searchInput.classList.remove("invalid");

        if (allCountries.length > 0) {
            showState("none");
        }
    });

    retryButton.addEventListener("click", loadCountries);

    function renderSearchResults(matches) {
        searchResults.textContent = "";

        resultsCount.textContent =
            matches.length + (matches.length === 1 ? " country found" : " countries found");

        matches.forEach(function (country) {
            const item = document.createElement("li");
            const button = document.createElement("button");
            const flag = document.createElement("img");
            const name = document.createElement("span");

            button.type = "button";
            button.className = "result-btn";

            flag.src = country.flag;
            flag.alt = country.flagAlt;
            flag.loading = "lazy";

            name.textContent = country.name + " - " + country.capital;

            button.append(flag, name);
            button.addEventListener("click", function () {
                selectCountry(country);
            });

            item.appendChild(button);
            searchResults.appendChild(item);
        });

        showState("results");
    }

    // Show the chosen country on the card and use it for the trip
    function selectCountry(country) {
        selectedCountry = country;

        const flag = document.getElementById("selected-flag");
        flag.src = country.flag;
        flag.alt = country.flagAlt;

        document.getElementById("selected-name").textContent = country.name;
        document.getElementById("selected-region").textContent = country.region;
        document.getElementById("selected-capital").textContent = country.capital;
        document.getElementById("selected-population").textContent =
            country.population.toLocaleString();
        document.getElementById("selected-currency").textContent = country.currencies;
        document.getElementById("selected-languages").textContent = country.languages;

        selectedLabel.textContent = "Destination: " + country.name;
        tripError.textContent = "";

        // Play the card animation again for every new selection
        selectedCard.hidden = false;
        selectedCard.style.animation = "none";
        void selectedCard.offsetWidth;
        selectedCard.style.animation = "";

        updateFavoriteButton();
        renderFavoriteChips();
    }


    /* ---------- Favorites (shared with the other pages) ---------- */

    function renderFavoriteChips() {
        const favorites = loadFavoriteCountries();

        favoritesChips.textContent = "";
        favoritesPicker.hidden = favorites.length === 0;

        favorites.forEach(function (country) {
            const item = document.createElement("li");
            const button = document.createElement("button");

            button.type = "button";
            button.className = "chip";
            button.textContent = country.name;
            button.classList.toggle(
                "selected",
                selectedCountry !== null && selectedCountry.code === country.code
            );

            button.addEventListener("click", function () {
                selectCountry(country);
            });

            item.appendChild(button);
            favoritesChips.appendChild(item);
        });
    }

    function isFavorite(country) {
        return readArray(localStorage, FAVORITES_KEY).some(function (item) {
            return item && item.code === country.code;
        });
    }

    function updateFavoriteButton() {
        const saved = selectedCountry !== null && isFavorite(selectedCountry);

        favoriteButton.classList.toggle("saved", saved);
        favoriteButton.setAttribute("aria-pressed", String(saved));
        favoriteButton.textContent = saved ? "Saved to Favorites" : "Add to Favorites";
    }

    // Add or remove the selected country. The list is read again right
    // before writing and untouched entries are kept exactly as they are.
    favoriteButton.addEventListener("click", function () {
        if (selectedCountry === null) {
            return;
        }

        const favorites = readArray(localStorage, FAVORITES_KEY);
        const exists = favorites.some(function (item) {
            return item && item.code === selectedCountry.code;
        });

        const updated = exists
            ? favorites.filter(function (item) {
                return !(item && item.code === selectedCountry.code);
            })
            : favorites.concat([
                // Same shape the Favorites page uses for a new country
                Object.assign({ status: "want", note: "" }, selectedCountry)
            ]);

        if (!writeJson(localStorage, FAVORITES_KEY, updated)) {
            showToast("Could not update your favorites.");
            return;
        }

        showToast(
            exists
                ? selectedCountry.name + " removed from favorites"
                : selectedCountry.name + " added to favorites"
        );

        updateFavoriteButton();
        renderFavoriteChips();
    });


    /* ---------- Activities ---------- */

    function hasActivity(text, ignoreIndex) {
        return draftActivities.some(function (activity, index) {
            return index !== ignoreIndex && activity.toLowerCase() === text.toLowerCase();
        });
    }

    function addActivity() {
        const text = activityInput.value.trim();

        if (text === "") {
            tripError.textContent = "Please write an activity first.";
            return;
        }

        if (hasActivity(text, -1)) {
            tripError.textContent = "This activity is already in the list.";
            return;
        }

        if (draftActivities.length >= MAX_ACTIVITIES) {
            tripError.textContent = "You can add up to " + MAX_ACTIVITIES + " activities.";
            return;
        }

        draftActivities.push(text);
        activityInput.value = "";
        tripError.textContent = "";
        renderActivities();
    }

    addActivityButton.addEventListener("click", addActivity);

    // Enter adds the activity instead of submitting the whole trip form
    activityInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            addActivity();
        }
    });

    function moveActivity(from, to) {
        if (to < 0 || to >= draftActivities.length || from === to) {
            return;
        }

        const moved = draftActivities.splice(from, 1)[0];
        draftActivities.splice(to, 0, moved);
        renderActivities();
    }

    // Reorder with pointer events (works with mouse, touch and pen).
    // Press the handle, move up or down, release to drop (the same
    // pointerdown / pointermove / pointerup loop used in Lecture 7).
    function enablePointerDrag(handle, item, index) {
        let startY = 0;
        let dropIndex = index;
        let isDragging = false;

        function stopDrag(shouldDrop) {
            if (!isDragging) {
                return;
            }

            isDragging = false;
            item.style.transform = "";
            item.classList.remove("dragging");

            Array.from(activityList.children).forEach(function (row) {
                row.classList.remove("drop-target");
            });

            if (shouldDrop && dropIndex !== index) {
                moveActivity(index, dropIndex);
            }
        }

        handle.addEventListener("pointerdown", function (event) {
            if (event.button !== 0) {
                return;
            }

            // Stop text selection and the browser's own drag behavior
            event.preventDefault();

            // Keep receiving pointer events even outside the handle
            handle.setPointerCapture(event.pointerId);

            isDragging = true;
            startY = event.clientY;
            dropIndex = index;
            item.classList.add("dragging");
        });

        handle.addEventListener("pointermove", function (event) {
            if (!isDragging) {
                return;
            }

            // The row follows the pointer
            item.style.transform = "translateY(" + (event.clientY - startY) + "px)";

            // New position = number of other rows that are above the pointer
            const others = Array.from(activityList.children).filter(function (row) {
                return row !== item;
            });

            dropIndex = others.filter(function (row) {
                const box = row.getBoundingClientRect();
                return event.clientY > box.top + box.height / 2;
            }).length;

            others.forEach(function (row, position) {
                row.classList.toggle(
                    "drop-target",
                    position === Math.min(dropIndex, others.length - 1)
                );
            });
        });

        handle.addEventListener("pointerup", function () {
            stopDrag(true);
        });

        handle.addEventListener("pointercancel", function () {
            stopDrag(false);
        });
    }

    function createSmallButton(text, label, className) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "small-btn" + (className ? " " + className : "");
        button.textContent = text;
        button.setAttribute("aria-label", label);

        return button;
    }

    // Draw the list of draft activities
    function renderActivities() {
        activityList.textContent = "";

        draftActivities.forEach(function (activity, index) {
            const item = document.createElement("li");
            item.className = "activity-item";

            if (index === editingActivityIndex) {
                item.appendChild(createActivityEditor(index, activity));
            } else {
                createActivityRow(item, index, activity);
            }

            activityList.appendChild(item);
        });
    }

    // Normal row: text, move arrows, edit and remove buttons
    function createActivityRow(item, index, activity) {
        const handle = document.createElement("span");
        const text = document.createElement("span");
        const buttons = document.createElement("div");

        const upButton = createSmallButton("\u2191", "Move " + activity + " up");
        const downButton = createSmallButton("\u2193", "Move " + activity + " down");
        const editButton = createSmallButton("Edit", "Edit " + activity);
        const removeButton = createSmallButton("Remove", "Remove " + activity, "remove");

        handle.className = "drag-handle";
        handle.textContent = "\u2630";
        handle.setAttribute("aria-hidden", "true");

        text.className = "activity-text";
        text.textContent = activity;

        buttons.className = "activity-buttons";
        upButton.disabled = index === 0;
        downButton.disabled = index === draftActivities.length - 1;

        upButton.addEventListener("click", function () {
            moveActivity(index, index - 1);
        });

        downButton.addEventListener("click", function () {
            moveActivity(index, index + 1);
        });

        editButton.addEventListener("click", function () {
            editingActivityIndex = index;
            tripError.textContent = "";
            renderActivities();
        });

        removeButton.addEventListener("click", function () {
            draftActivities.splice(index, 1);
            editingActivityIndex = null;
            renderActivities();
        });

        enablePointerDrag(handle, item, index);

        buttons.append(upButton, downButton, editButton, removeButton);
        item.append(handle, text, buttons);
    }

    // Edit mode: the text becomes an input with Save and Cancel
    function createActivityEditor(index, activity) {
        const fragment = document.createDocumentFragment();
        const input = document.createElement("input");
        const buttons = document.createElement("div");
        const saveActivityButton = createSmallButton("Save", "Save activity");
        const cancelActivityButton = createSmallButton("Cancel", "Cancel editing");

        input.type = "text";
        input.value = activity;
        input.maxLength = 60;
        input.setAttribute("aria-label", "Edit activity");

        function saveActivity() {
            const text = input.value.trim();

            if (text === "") {
                tripError.textContent = "An activity cannot be empty.";
                return;
            }

            if (hasActivity(text, index)) {
                tripError.textContent = "This activity is already in the list.";
                return;
            }

            draftActivities[index] = text;
            editingActivityIndex = null;
            tripError.textContent = "";
            renderActivities();
        }

        function cancelActivity() {
            editingActivityIndex = null;
            tripError.textContent = "";
            renderActivities();
        }

        saveActivityButton.addEventListener("click", saveActivity);
        cancelActivityButton.addEventListener("click", cancelActivity);

        input.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                saveActivity();
            } else if (event.key === "Escape") {
                cancelActivity();
            }
        });

        buttons.className = "activity-buttons";
        buttons.append(saveActivityButton, cancelActivityButton);
        fragment.append(input, buttons);

        // Put the cursor in the input after it is added to the page
        setTimeout(function () {
            input.focus();
        }, 0);

        return fragment;
    }


    /* ---------- Trip form ---------- */

    // The end date picker cannot go before the start date
    startInput.addEventListener("change", function () {
        endInput.min = startInput.value;
    });

    // Turn the validity flags of a date input into a friendly message
    function getDateError(input, label) {
        if (input.validity.valueMissing || input.validity.badInput) {
            return "Please choose a valid " + label + " date.";
        }

        if (input.validity.rangeUnderflow) {
            return label === "end"
                ? "The end date cannot be before the start date."
                : "Please choose a date from the year 2000 onwards.";
        }

        if (input.validity.rangeOverflow) {
            return "Please choose a date before the year 2101.";
        }

        return "";
    }

    // Returns an error message, or "" when the trip is valid
    function validateTrip() {
        startInput.classList.remove("invalid");
        endInput.classList.remove("invalid");

        if (selectedCountry === null) {
            return "Please search for a country and select it first.";
        }

        // The end date can never be earlier than the start date
        endInput.min = startInput.value || MIN_DATE;

        const startMessage = getDateError(startInput, "start");

        if (startMessage !== "") {
            startInput.classList.add("invalid");
            return startMessage;
        }

        const endMessage = getDateError(endInput, "end");

        if (endMessage !== "") {
            endInput.classList.add("invalid");
            return endMessage;
        }

        if (editingActivityIndex !== null) {
            return "Please save or cancel the activity you are editing.";
        }

        const duplicate = trips.some(function (trip) {
            return (
                trip.id !== editingTripId &&
                trip.country.code === selectedCountry.code &&
                trip.startDate === startInput.value &&
                trip.endDate === endInput.value
            );
        });

        if (duplicate) {
            return "You already planned a trip to " + selectedCountry.name + " on these dates.";
        }

        return "";
    }

    tripForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const message = validateTrip();
        tripError.textContent = message;

        if (message !== "") {
            return;
        }

        const previousTrips = trips;
        const isNewTrip = editingTripId === null;

        const tripData = {
            id: isNewTrip ? createTripId() : editingTripId,
            country: selectedCountry,
            startDate: startInput.value,
            endDate: endInput.value,
            activities: draftActivities.slice()
        };

        if (isNewTrip) {
            trips = trips.concat([tripData]);
        } else {
            trips = trips.map(function (trip) {
                return trip.id === editingTripId ? tripData : trip;
            });
        }

        if (!saveTrips()) {
            trips = previousTrips;
            tripError.textContent =
                "Your browser could not save the trip. Check your storage settings and try again.";
            return;
        }

        const countryName = selectedCountry.name;

        resetTripForm();
        renderTrips();
        showToast(
            isNewTrip
                ? "Trip to " + countryName + " saved"
                : "Trip to " + countryName + " updated"
        );

        document.getElementById("trips-section").scrollIntoView();
    });

    cancelButton.addEventListener("click", resetTripForm);

    function createTripId() {
        let id = Date.now();

        while (trips.some(function (trip) { return trip.id === id; })) {
            id += 1;
        }

        return id;
    }

    // Return the form to "new trip" mode
    function resetTripForm() {
        editingTripId = null;
        editingActivityIndex = null;
        selectedCountry = null;
        draftActivities = [];

        tripForm.reset();
        endInput.min = MIN_DATE;
        startInput.classList.remove("invalid");
        endInput.classList.remove("invalid");
        tripError.textContent = "";

        selectedCard.hidden = true;
        selectedLabel.textContent = "No country selected yet.";
        formTitle.textContent = "Plan a New Trip";
        saveButton.textContent = "Save Trip";
        cancelButton.hidden = true;

        renderActivities();
        renderFavoriteChips();
    }

    // Load a saved trip into the form so it can be changed
    function startEditing(trip) {
        resetTripForm();
        editingTripId = trip.id;

        selectCountry(trip.country);

        startInput.value = trip.startDate;
        endInput.min = trip.startDate;
        endInput.value = trip.endDate;

        draftActivities = trip.activities.slice();
        renderActivities();

        formTitle.textContent = "Edit Trip to " + trip.country.name;
        saveButton.textContent = "Update Trip";
        cancelButton.hidden = false;

        document.getElementById("plan-section").scrollIntoView();
        startInput.focus();
    }


    /* ---------- Trips table ---------- */

    // "2026-07-01" -> "1 Jul 2026"
    function formatDate(dateString) {
        return new Date(dateString + "T00:00:00").toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // Number of days including the first and the last day
    function countDays(start, end) {
        const difference = new Date(end + "T00:00:00") - new Date(start + "T00:00:00");
        return Math.round(difference / MS_PER_DAY) + 1;
    }

    function createCell(text) {
        const cell = document.createElement("td");
        cell.textContent = String(text);
        return cell;
    }

    // Redraw the table and the overview numbers
    function renderTrips() {
        tripsBody.textContent = "";

        tripsEmpty.hidden = trips.length !== 0;
        tripsWrapper.hidden = trips.length === 0;
        tripsCount.textContent =
            trips.length + (trips.length === 1 ? " trip planned." : " trips planned.");

        // The next trip comes first
        const sorted = trips.slice().sort(function (a, b) {
            return a.startDate.localeCompare(b.startDate);
        });

        sorted.forEach(function (trip) {
            tripsBody.append(createTripRow(trip), createDetailsRow(trip));
        });

        updateOverview();
    }

    function updateOverview() {
        const countries = new Set(trips.map(function (trip) {
            return trip.country.code;
        }));

        const activityTotal = trips.reduce(function (sum, trip) {
            return sum + trip.activities.length;
        }, 0);

        const dayTotal = trips.reduce(function (sum, trip) {
            return sum + countDays(trip.startDate, trip.endDate);
        }, 0);

        document.getElementById("stat-trips").textContent = trips.length;
        document.getElementById("stat-countries").textContent = countries.size;
        document.getElementById("stat-activities").textContent = activityTotal;
        document.getElementById("stat-days").textContent = dayTotal;
    }

    function createTripRow(trip) {
        const row = document.createElement("tr");
        const destination = document.createElement("td");
        const wrapper = document.createElement("div");
        const flag = document.createElement("img");
        const name = document.createElement("span");
        const actions = document.createElement("td");
        const buttons = document.createElement("div");
        const activitiesButton = document.createElement("button");
        const editButton = document.createElement("button");
        const deleteButton = document.createElement("button");

        row.dataset.id = String(trip.id);

        wrapper.className = "destination-cell";
        flag.src = trip.country.flag;
        flag.alt = trip.country.flagAlt;
        flag.loading = "lazy";
        name.textContent = trip.country.name;
        wrapper.append(flag, name);
        destination.appendChild(wrapper);

        buttons.className = "row-actions";

        activitiesButton.type = "button";
        activitiesButton.className = "details-btn";
        activitiesButton.textContent = "Activities";
        activitiesButton.setAttribute("aria-expanded", "false");
        activitiesButton.setAttribute("aria-controls", "details-" + trip.id);

        editButton.type = "button";
        editButton.className = "details-btn";
        editButton.textContent = "Edit";
        editButton.setAttribute("aria-label", "Edit trip to " + trip.country.name);

        deleteButton.type = "button";
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("aria-label", "Delete trip to " + trip.country.name);

        activitiesButton.addEventListener("click", function () {
            const details = document.getElementById("details-" + trip.id);
            details.hidden = !details.hidden;
            activitiesButton.setAttribute("aria-expanded", String(!details.hidden));
        });

        editButton.addEventListener("click", function () {
            startEditing(trip);
        });

        deleteButton.addEventListener("click", function () {
            askToDelete(trip);
        });

        buttons.append(activitiesButton, editButton, deleteButton);
        actions.appendChild(buttons);

        row.append(
            destination,
            createCell(formatDate(trip.startDate) + " - " + formatDate(trip.endDate)),
            createCell(countDays(trip.startDate, trip.endDate)),
            createCell(trip.activities.length),
            actions
        );

        return row;
    }

    // Hidden row with the activity list of a trip
    function createDetailsRow(trip) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        row.id = "details-" + trip.id;
        row.className = "details-row";
        row.hidden = true;
        cell.colSpan = 5;

        if (trip.activities.length === 0) {
            cell.textContent = "No activities planned for this trip.";
        } else {
            const list = document.createElement("ol");

            trip.activities.forEach(function (activity) {
                const item = document.createElement("li");
                item.textContent = activity;
                list.appendChild(item);
            });

            cell.appendChild(list);
        }

        row.appendChild(cell);
        return row;
    }


    /* ---------- Delete a trip ---------- */

    function askToDelete(trip) {
        tripToDelete = trip;
        confirmText.textContent =
            "Your trip to " + trip.country.name + " (" +
            formatDate(trip.startDate) + " - " + formatDate(trip.endDate) +
            ") will be removed.";

        if (typeof confirmDialog.showModal === "function") {
            confirmDialog.showModal();
        } else if (window.confirm(confirmText.textContent)) {
            deleteTrip();
        }
    }

    function deleteTrip() {
        if (tripToDelete === null) {
            return;
        }

        const trip = tripToDelete;
        const row = tripsBody.querySelector('tr[data-id="' + trip.id + '"]');
        tripToDelete = null;

        if (row) {
            row.classList.add("removing");
        }

        // Wait for the slide-out animation before removing the data
        setTimeout(function () {
            const previousTrips = trips;

            trips = trips.filter(function (item) {
                return item.id !== trip.id;
            });

            if (!saveTrips()) {
                trips = previousTrips;
                renderTrips();
                showToast("Could not delete the trip. Please try again.");
                return;
            }

            if (editingTripId === trip.id) {
                resetTripForm();
            }

            renderTrips();
            showToast("Trip to " + trip.country.name + " deleted");
        }, 300);
    }

    confirmDeleteButton.addEventListener("click", function () {
        confirmDialog.close();
        deleteTrip();
    });

    confirmCancelButton.addEventListener("click", function () {
        tripToDelete = null;
        confirmDialog.close();
    });

    confirmDialog.addEventListener("cancel", function () {
        tripToDelete = null;
    });


    /* ---------- Notification ---------- */

    function showToast(message) {
        const toast = document.getElementById("toast");

        toast.textContent = message;
        toast.hidden = false;

        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toast.hidden = true;
        }, 2500);
    }


    /* ---------- Start ---------- */

    // Keep this page up to date when another tab/page changes the storage
    window.addEventListener("storage", function (event) {
        if (event.key === FAVORITES_KEY) {
            renderFavoriteChips();
            updateFavoriteButton();
        }

        if (event.key === TRIPS_KEY && editingTripId === null) {
            trips = loadTrips();
            renderTrips();
        }
    });

    renderFavoriteChips();
    renderActivities();
    renderTrips();
    loadCountries();
})();
