// Country Comparison page.
// Countries come from the Countries.dev API. The selected countries are saved in
// LocalStorage ("compareCountries") and the "favorites" list (shared with the
// Explore, Favorites and Travel Planner pages) is used for quick picks.

const MAX_COUNTRIES = 4;
const STORAGE_KEY = "compareCountries";
const API_URL = "https://countries.dev/countries?fields=name,alpha2Code,capital,region,population,area";

// Page elements
const form = document.getElementById("add-form");
const input = document.getElementById("country-name");
const addButton = document.getElementById("add-btn");
const clearButton = document.getElementById("clear-btn");
const errorText = document.getElementById("add-error");
const optionsList = document.getElementById("country-options");

const favoritesBox = document.getElementById("favorites-picks");
const favoritesButtons = document.getElementById("favorites-buttons");

const tableInfo = document.getElementById("table-info");
const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const errorMessage = document.getElementById("api-error-message");
const retryButton = document.getElementById("retry-btn");
const emptyState = document.getElementById("empty-state");
const tableWrapper = document.getElementById("table-wrapper");
const tableBody = document.getElementById("table-body");

const countSelected = document.getElementById("count-selected");
const totalPopulation = document.getElementById("total-population");
const largestCountry = document.getElementById("largest-country");

let countries = []; // all countries from the API
let selected = [];  // countries chosen by the user
let isLoaded = false;
let toastTimer;


// ---------- Storage ----------

// Read an array from LocalStorage (broken or missing data gives an empty array)
function readList(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        return [];
    }
}

// Save the codes of the selected countries
function saveSelected() {
    const codes = selected.map(function (country) {
        return country.alpha2Code;
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(codes));
}

// Put the saved countries back in the table after the API data is loaded
function restoreSelected() {
    const codes = readList(STORAGE_KEY);

    selected = [];

    codes.forEach(function (code) {
        const country = countries.find(function (item) {
            return item.alpha2Code === code;
        });

        if (country && selected.length < MAX_COUNTRIES) {
            selected.push(country);
        }
    });
}

// Names of the countries saved on the Favorites page
function getFavoriteNames() {
    return readList("favorites").map(function (country) {
        return String(country.name).toLowerCase();
    });
}


// ---------- API ----------

// Get the countries from the API (GET request with a query parameter)
async function loadCountries() {
    addButton.disabled = true;
    errorState.hidden = true;
    emptyState.hidden = true;
    tableWrapper.hidden = true;
    loadingState.hidden = false;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Request failed with status " + response.status);
        }

        countries = await response.json();
        loadingState.hidden = true;

        if (!Array.isArray(countries) || countries.length === 0) {
            countries = [];
            showError("No countries were returned. Please try again.");
            return;
        }

        isLoaded = true;
        addButton.disabled = false;
        fillOptions();
        restoreSelected();
        showFavoriteButtons();
        showCountries();
    } catch (error) {
        loadingState.hidden = true;
        showError("Unable to connect. Please check your internet connection and try again.");
    }
}

// Show the error state
function showError(message) {
    errorMessage.textContent = message;
    errorState.hidden = false;
    tableInfo.textContent = "";
}

// Fill the suggestions list of the search box
function fillOptions() {
    optionsList.innerHTML = "";

    countries.forEach(function (country) {
        const option = document.createElement("option");
        option.value = country.name;
        optionsList.appendChild(option);
    });
}


// ---------- Adding and removing countries ----------

// Return all countries whose name matches the text
function findCountries(text) {
    const matches = [];

    for (let i = 0; i < countries.length; i++) {
        const name = countries[i].name.toLowerCase();

        if (name === text) {
            return [countries[i]]; // exact match
        }

        if (name.includes(text)) {
            matches.push(countries[i]);
        }
    }

    return matches;
}

// Show a message under the search box
function setError(message) {
    errorText.textContent = message;
    input.classList.toggle("invalid", message !== "");
}

// Check the input, then add the country
function addCountry(event) {
    event.preventDefault(); // do not reload the page

    const text = input.value.trim().toLowerCase();

    if (text.length < 2) {
        setError("Please type at least 2 letters.");
        return;
    }

    const matches = findCountries(text);

    if (matches.length === 0) {
        setError("No results found.");
    } else if (matches.length > 1) {
        setError("More than one country matches. Type the full name.");
    } else {
        addToTable(matches[0]);
    }
}

// Add one country to the table (used by the form and the favorites buttons)
function addToTable(country) {
    if (selected.includes(country)) {
        setError("This country is already added.");
    } else if (selected.length === MAX_COUNTRIES) {
        setError("You can compare " + MAX_COUNTRIES + " countries only.");
    } else {
        selected.push(country);
        setError("");
        form.reset();
        input.focus();
        saveSelected();
        showCountries();
        showToast(country.name + " added to the comparison");
    }
}

// Remove one country from the table
function removeCountry(country) {
    selected = selected.filter(function (item) {
        return item !== country;
    });

    setError("");
    saveSelected();
    showCountries();
    showToast(country.name + " removed");
}

// Remove all countries
function clearCountries() {
    if (selected.length === 0) {
        return;
    }

    selected = [];
    setError("");
    saveSelected();
    showCountries();
    showToast("Comparison cleared");
}


// ---------- Favorites quick picks ----------

// Create a button for every favorite country that exists in the API data
function showFavoriteButtons() {
    const names = getFavoriteNames();
    favoritesButtons.innerHTML = "";

    countries.forEach(function (country) {
        if (!names.includes(country.name.toLowerCase())) {
            return;
        }

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = country.name;
        button.setAttribute("aria-label", "Add " + country.name + " to the comparison");
        button.addEventListener("click", function () {
            addToTable(country);
        });

        favoritesButtons.appendChild(button);
    });

    favoritesBox.hidden = favoritesButtons.children.length === 0;
}


// ---------- Table ----------

// Create an element that contains text
function makeElement(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
}

// Create a table cell with a column name (used to hide columns)
function makeCell(column, text) {
    const cell = makeElement("td", text);
    cell.dataset.column = column;
    return cell;
}

// Format a number, or show N/A if it is missing
function formatNumber(value) {
    return value ? value.toLocaleString("en-US") : "N/A";
}

// Find the highest value of a property (0 if there is no value)
function highestValue(key) {
    return selected.reduce(function (highest, country) {
        return country[key] > highest ? country[key] : highest;
    }, 0);
}

// Create the cell with the flag
function makeFlagCell(country) {
    const cell = makeCell("flag", "");
    const figure = document.createElement("figure");
    const image = document.createElement("img");

    image.src = "https://flagcdn.com/w160/" + country.alpha2Code.toLowerCase() + ".png";
    image.alt = "Flag of " + country.name;
    image.width = 70;
    image.height = 46;

    figure.appendChild(image);
    figure.appendChild(makeElement("figcaption", country.alpha2Code));
    cell.appendChild(figure);

    return cell;
}

// Create one table row
function makeRow(country, highestPopulation, highestArea, favoriteNames) {
    const row = document.createElement("tr");

    row.appendChild(makeFlagCell(country));

    const nameCell = makeElement("td", country.name);
    nameCell.classList.add("country-name");

    if (favoriteNames.includes(country.name.toLowerCase())) {
        nameCell.appendChild(makeElement("span", "Favorite")).classList.add("fav-badge");
    }

    row.appendChild(nameCell);

    row.appendChild(makeCell("capital", country.capital || "N/A"));
    row.appendChild(makeCell("region", country.region || "N/A"));

    const populationCell = makeCell("population", formatNumber(country.population));
    const areaCell = makeCell("area", country.area ? formatNumber(country.area) + " km²" : "N/A");

    // Highlight the highest value when at least two countries are compared
    if (selected.length > 1 && country.population === highestPopulation) {
        populationCell.classList.add("highest");
    }

    if (selected.length > 1 && country.area === highestArea) {
        areaCell.classList.add("highest");
    }

    row.appendChild(populationCell);
    row.appendChild(areaCell);

    const removeCell = document.createElement("td");
    const removeButton = makeElement("button", "✕");

    removeButton.type = "button";
    removeButton.classList.add("remove-btn");
    removeButton.setAttribute("aria-label", "Remove " + country.name);
    removeButton.addEventListener("click", function () {
        removeCountry(country);
    });

    removeCell.appendChild(removeButton);
    row.appendChild(removeCell);

    return row;
}

// Redraw the table rows
function showCountries() {
    const highestPopulation = highestValue("population");
    const highestArea = highestValue("area");
    const favoriteNames = getFavoriteNames();

    tableBody.innerHTML = "";

    selected.forEach(function (country) {
        tableBody.appendChild(makeRow(country, highestPopulation, highestArea, favoriteNames));
    });

    const isEmpty = selected.length === 0;

    emptyState.hidden = !isEmpty;
    tableWrapper.hidden = isEmpty;
    clearButton.disabled = isEmpty;

    tableInfo.textContent = isEmpty
        ? "No countries selected yet."
        : selected.length + " of " + MAX_COUNTRIES + " countries selected.";

    showSummary();
    showColumns();
}

// Update the three summary cards
function showSummary() {
    countSelected.textContent = selected.length + " / " + MAX_COUNTRIES;

    if (selected.length === 0) {
        totalPopulation.textContent = "--";
        largestCountry.textContent = "--";
        return;
    }

    let population = 0;
    let largest = selected[0];

    selected.forEach(function (country) {
        population += country.population || 0;

        if ((country.area || 0) > (largest.area || 0)) {
            largest = country;
        }
    });

    totalPopulation.textContent = formatNumber(population);
    largestCountry.textContent = largest.area ? largest.name : "N/A";
}

// Hide the columns that are not checked
function showColumns() {
    const boxes = document.querySelectorAll(".toggles input");

    boxes.forEach(function (box) {
        const cells = document.querySelectorAll('[data-column="' + box.value + '"]');

        cells.forEach(function (cell) {
            cell.hidden = !box.checked;
        });
    });
}

// Sort the selected countries (order: 1 ascending, -1 descending)
function sortCountries(event) {
    const key = event.currentTarget.dataset.key;
    const order = Number(event.currentTarget.dataset.order);

    selected.sort(function (a, b) {
        const first = a[key] || "";
        const second = b[key] || "";

        if (typeof first === "string" && typeof second === "string") {
            return first.localeCompare(second) * order;
        }

        if (first > second) {
            return order;
        }

        if (first < second) {
            return -order;
        }

        return 0;
    });

    saveSelected();
    showCountries();
}


// ---------- Notification ----------

function showToast(message) {
    const toast = document.getElementById("toast");

    clearTimeout(toastTimer);

    toast.textContent = message;
    toast.hidden = false;

    toastTimer = setTimeout(function () {
        toast.hidden = true;
    }, 2500);
}


// ---------- Events ----------

document.querySelectorAll("th button").forEach(function (button) {
    button.addEventListener("click", sortCountries);
});

document.querySelectorAll(".toggles input").forEach(function (box) {
    box.addEventListener("change", showColumns);
});

// Remove the red border while the user is typing
input.addEventListener("input", function () {
    if (errorText.textContent !== "") {
        setError("");
    }
});

form.addEventListener("submit", addCountry);
clearButton.addEventListener("click", clearCountries);
retryButton.addEventListener("click", loadCountries);

// The favorites list can change in another tab
window.addEventListener("storage", function (event) {
    if (event.key === "favorites" && isLoaded) {
        showFavoriteButtons();
        showCountries();
    }
});

clearButton.disabled = true;
loadCountries();
