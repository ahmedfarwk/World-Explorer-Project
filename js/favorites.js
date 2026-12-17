const API_URL = "https://api.restcountries.com/countries/v5";

let favorites = JSON.parse(localStorage.getItem("favorites") || "[]");
let apiCountries = null; // cached API data, loaded on the first search
let lastSearch = "";
let editingCode = null;
let toastTimer;

const addForm = document.getElementById("add-form");
const addInput = document.getElementById("add-search");
const addError = document.getElementById("add-error");
const apiLoading = document.getElementById("api-loading");
const apiError = document.getElementById("api-error");
const apiEmpty = document.getElementById("api-empty");
const apiResults = document.getElementById("api-results");

const filterForm = document.getElementById("filter-form");
const favSearch = document.getElementById("fav-search");
const statusFilter = document.getElementById("status-filter");
const resultsCount = document.getElementById("results-count");
const favEmpty = document.getElementById("fav-empty");
const favGrid = document.getElementById("fav-grid");
const cardTemplate = document.getElementById("fav-card-template");
const tableBody = document.getElementById("fav-table-body");
const visitedList = document.getElementById("visited-list");
const visitedEmpty = document.getElementById("visited-empty");

const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const editStatus = document.getElementById("edit-status");
const editNote = document.getElementById("edit-note");
const editError = document.getElementById("edit-error");


// ---------- Storage ----------

// Make sure every saved country has a status and a note
favorites = favorites.map(function (country) {
    return Object.assign({ status: "want", note: "" }, country);
});

// Save the favorites list
function saveFavorites() {
    localStorage.setItem("favorites", JSON.stringify(favorites));
}

// Find a saved country by its code
function findFavorite(code) {
    return favorites.find(function (item) {
        return item.code === code;
    });
}


// ---------- API ----------

// Convert API data into the same structure used on the Explore page
function normalizeCountry(country) {
    const code2 = country.codes.alpha_2.toLowerCase();

    let region = country.region || country.continents?.[0] || "Unknown";

    if (region === "North America" || region === "South America") {
        region = "Americas";
    }

    if (region === "Antarctica") {
        region = "Antarctic";
    }

    return {
        code: country.codes.alpha_3,
        name: country.names.common,
        officialName: country.names.official,
        capital: getNames(country.capitals),
        region: region,
        subregion: country.subregion || "N/A",
        population: country.population || 0,
        area: country.area?.kilometers || 0,
        flag: "https://flags.restcountries.com/v5/w320/" + code2 + ".png",
        flagAlt: "Flag of " + country.names.common,
        languages: getNames(country.languages),
        currencies: getNames(country.currencies)
    };
}

// Extract names from API arrays or objects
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

// Load every country once (100 per request)
async function loadApiCountries() {
    if (apiCountries) {
        return apiCountries;
    }

    const countries = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
        const params = new URLSearchParams({
            limit: "100",
            offset: String(offset),
            response_fields:
                "names,codes,capitals,region,subregion," +
                "continents,population,area,flag,languages,currencies"
        });

        const response = await fetch(API_URL + "?" + params.toString(), {
            headers: { "Authorization": "Bearer " + API_KEY }
        });

        const result = await response.json();

        if (!response.ok || result.success === false) {
            throw new Error(result.errors?.[0]?.message || "Failed to load countries");
        }

        const items = result.data.objects;

        if (!Array.isArray(items) || items.length === 0) {
            break;
        }

        countries.push(...items);
        hasMore = result.data.meta.more;
        offset += items.length;
    }

    apiCountries = countries.map(normalizeCountry);

    return apiCountries;
}

// Show one API state: "loading", "error", "empty" or "success"
function showApiState(state) {
    apiLoading.hidden = state !== "loading";
    apiError.hidden = state !== "error";
    apiEmpty.hidden = state !== "empty";
    apiResults.hidden = state !== "success";
}

// Search the API and display matching countries
async function searchApi(term) {
    apiResults.replaceChildren();
    showApiState("loading");

    try {
        const countries = await loadApiCountries();

        const matches = countries
            .filter(function (country) {
                return country.name.toLowerCase().includes(term.toLowerCase());
            })
            .slice(0, 8);

        if (matches.length === 0) {
            showApiState("empty");
            return;
        }

        matches.forEach(displayApiResult);
        showApiState("success");

    } catch (error) {
        console.error(error);
        document.getElementById("api-error-message").textContent = error.message;
        showApiState("error");
    }
}

// Create one search result row
function displayApiResult(country) {
    const item = document.createElement("li");

    const flag = document.createElement("img");
    flag.src = country.flag;
    flag.alt = country.flagAlt;

    const info = document.createElement("div");
    info.className = "result-name";

    const name = document.createElement("strong");
    name.textContent = country.name;

    const detail = document.createElement("small");
    detail.textContent = country.capital + " - " + country.region;

    info.append(name, detail);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary-btn";

    function refreshButton() {
        const saved = Boolean(findFavorite(country.code));
        button.textContent = saved ? "Saved" : "Add to Favorites";
        button.disabled = saved;
    }

    refreshButton();

    button.addEventListener("click", function () {
        addFavorite(country);
        refreshButton();
    });

    item.append(flag, info, button);
    apiResults.appendChild(item);
}


// ---------- Add, edit, remove ----------

// Add a country to favorites
function addFavorite(country) {
    if (findFavorite(country.code)) {
        showToast(country.name + " is already saved");
        return;
    }

    favorites.push(Object.assign({ status: "want", note: "" }, country));
    saveFavorites();
    renderAll();
    showToast(country.name + " added to favorites");
}

// Remove a country from favorites
function removeFavorite(country) {
    favorites = favorites.filter(function (item) {
        return item.code !== country.code;
    });

    saveFavorites();
    renderAll();
    showToast(country.name + " removed from favorites");
}

// Open the edit dialog
function openEdit(country) {
    editingCode = country.code;

    document.getElementById("edit-title").textContent = "Edit " + country.name;
    editStatus.value = country.status;
    editNote.value = country.note;
    clearEditError();

    editModal.showModal();
}

// Clear the edit form error
function clearEditError() {
    editError.textContent = "";
    editNote.classList.remove("invalid");
    editNote.removeAttribute("aria-invalid");
}

// Validate and save the edit form
editForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearEditError();

    const note = editNote.value.trim();
    const status = editStatus.value;

    if (status !== "want" && status !== "visited") {
        editError.textContent = "Please choose a valid status.";
    } else if (note.length > 200) {
        editError.textContent = "Note must be 200 characters or fewer.";
    }

    if (editError.textContent !== "") {
        editNote.classList.add("invalid");
        editNote.setAttribute("aria-invalid", "true");
        editNote.focus();
        return;
    }

    const country = findFavorite(editingCode);

    country.status = status;
    country.note = note;

    saveFavorites();
    renderAll();
    editModal.close();
    showToast(country.name + " updated");
});

editNote.addEventListener("input", clearEditError);

document.getElementById("edit-cancel").addEventListener("click", function () {
    editModal.close();
});


// ---------- Rendering ----------

// Return the favorites that match the search box and status filter
function getFilteredFavorites() {
    const term = favSearch.value.trim().toLowerCase();
    const status = statusFilter.value;

    return favorites.filter(function (country) {
        const matchesName = country.name.toLowerCase().includes(term);
        const matchesStatus = status === "all" || country.status === status;

        return matchesName && matchesStatus;
    });
}

// Convert a status value into readable text
function statusLabel(status) {
    return status === "visited" ? "Visited" : "Want to Visit";
}

// Render cards, table, visited list and counters
function renderAll() {
    const list = getFilteredFavorites();

    favGrid.replaceChildren();
    tableBody.replaceChildren();
    visitedList.replaceChildren();

    favEmpty.hidden = favorites.length !== 0;
    resultsCount.textContent =
        favorites.length === 0 ? "" : list.length + " of " + favorites.length + " countries shown";

    list.forEach(function (country) {
        displayCard(country);
        displayTableRow(country);
    });

    favorites
        .filter(function (country) {
            return country.status === "visited";
        })
        .forEach(function (country) {
            const item = document.createElement("li");
            item.textContent = country.name + " (" + country.capital + ")";
            visitedList.appendChild(item);
        });

    visitedEmpty.hidden = visitedList.children.length > 0;

    updateCounters();
}

// Create a favorite card
function displayCard(country) {
    const card = cardTemplate.content.cloneNode(true);

    const flag = card.querySelector(".fav-flag");
    flag.src = country.flag;
    flag.alt = country.flagAlt;
    flag.loading = "lazy";

    const status = card.querySelector(".fav-status");
    status.textContent = statusLabel(country.status);
    status.classList.toggle("visited", country.status === "visited");

    card.querySelector(".fav-name").textContent = country.name;
    card.querySelector(".fav-capital").textContent = "Capital: " + country.capital;
    card.querySelector(".fav-note").textContent = country.note || "No note yet.";

    card.querySelector(".edit-btn").addEventListener("click", function () {
        openEdit(country);
    });

    card.querySelector(".remove-btn").addEventListener("click", function () {
        removeFavorite(country);
    });

    favGrid.appendChild(card);
}

// Create a table row
function displayTableRow(country) {
    const row = document.createElement("tr");

    const flagCell = document.createElement("td");
    const flag = document.createElement("img");
    flag.src = country.flag;
    flag.alt = country.flagAlt;
    flag.loading = "lazy";
    flagCell.appendChild(flag);
    row.appendChild(flagCell);

    [country.name, country.capital, statusLabel(country.status), country.note || "-"]
        .forEach(function (value) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

    tableBody.appendChild(row);
}

// Update the summary counters
function updateCounters() {
    const visited = favorites.filter(function (country) {
        return country.status === "visited";
    }).length;

    document.getElementById("count-total").textContent = favorites.length;
    document.getElementById("count-visited").textContent = visited;
    document.getElementById("count-want").textContent = favorites.length - visited;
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


// ---------- Events ----------

// Clear the add-form error
function clearAddError() {
    addError.textContent = "";
    addInput.classList.remove("invalid");
    addInput.removeAttribute("aria-invalid");
}

// Validate the add form, then search the API
addForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearAddError();

    const value = addInput.value.trim();

    if (value.length === 0) {
        addError.textContent = "Please enter a country name.";
    } else if (value.length < 2) {
        addError.textContent = "Enter at least two characters.";
    } else if (value.length > 60) {
        addError.textContent = "Country name is too long.";
    } else if (!/^[\p{L}\s.'’\-]+$/u.test(value)) {
        addError.textContent = "Please enter a valid country name.";
    }

    if (addError.textContent !== "") {
        addInput.classList.add("invalid");
        addInput.setAttribute("aria-invalid", "true");
        addInput.focus();
        return;
    }

    lastSearch = value;
    searchApi(value);
});

addInput.addEventListener("input", clearAddError);

document.getElementById("api-retry").addEventListener("click", function () {
    searchApi(lastSearch);
});

// Filter saved countries
favSearch.addEventListener("input", renderAll);
statusFilter.addEventListener("change", renderAll);
filterForm.addEventListener("submit", function (event) {
    event.preventDefault();
});
filterForm.addEventListener("reset", function () {
    setTimeout(renderAll, 0);
});


// ---------- Start ----------

showApiState("none");
renderAll();
