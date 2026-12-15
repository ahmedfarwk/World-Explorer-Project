
const API_URL = "https://api.restcountries.com/countries/v5";
const PAGE_SIZE = 12;

let allCountries = [];
let filteredCountries = [];
let currentPage = 1;
let searchTerm = "";
let toastTimer;

let favorites = JSON.parse(
    localStorage.getItem("favorites") || "[]"
);

const countriesGrid = document.getElementById("countries-grid");
const cardTemplate = document.getElementById("country-card-template");
const tableBody = document.getElementById("countries-table-body");

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("country-search");
const searchError = document.getElementById("search-error");
const regionFilter = document.getElementById("region-filter");
const sortFilter = document.getElementById("sort-filter");

const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const emptyState = document.getElementById("empty-state");
const resultsCount = document.getElementById("results-count");

const pagination = document.getElementById("pagination");
const prevPage = document.getElementById("prev-page");
const nextPage = document.getElementById("next-page");
const pageInfo = document.getElementById("page-info");

const gridView = document.getElementById("grid-view");
const listView = document.getElementById("list-view");

const modal = document.getElementById("country-modal");
const modalContent = document.getElementById("modal-content");


// Fetch all countries
async function fetchCountries() {
    showState("loading");

    countriesGrid.replaceChildren();
    tableBody.replaceChildren();

    resultsCount.textContent = "Loading countries...";

    try {
        let offset = 0;
        let hasMore = true;

        const countries = [];

        while (hasMore) {
            const params = new URLSearchParams({
                limit: "100",
                offset: String(offset),
                response_fields:
                    "names,codes,capitals,region,subregion," +
                    "continents,population,area,flag,languages,currencies"
            });

            const response = await fetch(
                API_URL + "?" + params.toString(),
                {
                    headers: {
                        "Authorization": "Bearer " + API_KEY
                    }
                }
            );

            const result = await response.json();

            if (!response.ok || result.success === false) {
                throw new Error(
                    result.errors?.[0]?.message ||
                    "Failed to load countries"
                );
            }

            const items = result.data.objects;

            if (!Array.isArray(items)) {
                throw new Error("Invalid API response");
            }

            countries.push(...items);

            hasMore = result.data.meta.more;

            offset += items.length;

            if (items.length === 0) {
                break;
            }
        }

        allCountries = countries.map(normalizeCountry);

        updateStatistics();
        displayLargestCountries();
        applyFilters();

    } catch (error) {
        console.error(error);

        resultsCount.textContent = "Unable to load countries";

        document.getElementById("api-error-message").textContent =
            error.message;

        showState("error");
    }
}


// Convert API data into a simpler structure
function normalizeCountry(country) {
    const code = country.codes.alpha_2.toLowerCase();

    let region = country.region;

    if (!region) {
        region = country.continents?.[0] || "Unknown";
    }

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
        flag: "https://flags.restcountries.com/v5/w320/" +
            code + ".png",
        flagAlt: "Flag of " + country.names.common,
        languages: getNames(country.languages),
        currencies: getNames(country.currencies)
    };
}


// Extract names from API arrays
function getNames(items) {
    if (!items) {
        return "N/A";
    }

    const values = Array.isArray(items)
        ? items
        : Object.values(items);

    const names = values.map(function (item) {
        if (typeof item === "string") {
            return item;
        }

        return item.name || item.english_name ||
            item.name_en || item.code || "";
    });

    return names.filter(Boolean).join(", ") || "N/A";
}


// Manage loading, error and empty states
function showState(state) {
    loadingState.hidden = state !== "loading";
    errorState.hidden = state !== "error";
    emptyState.hidden = state !== "empty";

    countriesGrid.hidden = state !== "success";
    pagination.hidden = true;
}


// Search, filter and sort countries
function applyFilters() {
    const region = regionFilter.value;
    const sortBy = sortFilter.value;

    filteredCountries = allCountries.filter(function (country) {
        const matchesSearch = country.name
            .toLowerCase()
            .includes(searchTerm.toLowerCase());

        const matchesRegion =
            region === "all" || country.region === region;

        return matchesSearch && matchesRegion;
    });

    filteredCountries.sort(function (a, b) {
        if (sortBy === "name-desc") {
            return b.name.localeCompare(a.name);
        }

        if (sortBy === "population") {
            return b.population - a.population;
        }

        if (sortBy === "area") {
            return b.area - a.area;
        }

        return a.name.localeCompare(b.name);
    });

    currentPage = 1;

    renderResults();
}


// Display the current page
function renderResults() {
    countriesGrid.replaceChildren();
    tableBody.replaceChildren();

    resultsCount.textContent =
        filteredCountries.length + " countries found";

    if (filteredCountries.length === 0) {
        showState("empty");
        return;
    }

    showState("success");

    const start = (currentPage - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;

    const countries = filteredCountries.slice(start, end);

    displayCountries(countries);
    displayTable(countries);
    updatePagination();
}


// Create country cards
function displayCountries(countries) {
    countries.forEach(function (country) {
        const card = cardTemplate.content.cloneNode(true);

        const flag = card.querySelector(".country-flag");

        flag.src = country.flag;
        flag.alt = country.flagAlt;
        flag.loading = "lazy";

        card.querySelector(".country-name").textContent =
            country.name;

        card.querySelector(".country-region").textContent =
            country.region;

        card.querySelector(".country-capital").textContent =
            country.capital;

        card.querySelector(".country-population").textContent =
            formatNumber(country.population);

        card.querySelector(".country-area").textContent =
            formatNumber(country.area) + " km²";

        const detailsButton = card.querySelector(".details-btn");

        detailsButton.addEventListener("click", function () {
            showCountryDetails(country);
        });

        const favoriteButton = card.querySelector(".favorite-btn");

        updateFavoriteButton(favoriteButton, country);

        favoriteButton.addEventListener("click", function () {
            toggleFavorite(country);
            updateFavoriteButton(favoriteButton, country);
        });

        countriesGrid.appendChild(card);
    });
}


// Create table rows
function displayTable(countries) {
    countries.forEach(function (country) {
        const row = document.createElement("tr");

        const flagCell = document.createElement("td");
        const flag = document.createElement("img");

        flag.src = country.flag;
        flag.alt = country.flagAlt;
        flag.loading = "lazy";

        flagCell.appendChild(flag);
        row.appendChild(flagCell);

        const values = [
            country.name,
            country.capital,
            country.region,
            formatNumber(country.population),
            formatNumber(country.area)
        ];

        values.forEach(function (value) {
            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });
}


// Calculate world statistics
function updateStatistics() {
    const regions = new Set(
        allCountries.map(function (country) {
            return country.region;
        })
    );

    const population = allCountries.reduce(
        function (total, country) {
            return total + country.population;
        },
        0
    );

    document.getElementById("total-countries").textContent =
        allCountries.length;

    document.getElementById("total-regions").textContent =
        regions.size;

    document.getElementById("total-population").textContent =
        (population / 1000000000).toFixed(2) + "B";

    updateFavoritesCount();
}


// Display largest countries
function displayLargestCountries() {
    const list = document.getElementById("largest-countries-list");

    list.replaceChildren();

    const largest = [...allCountries]
        .sort(function (a, b) {
            return b.area - a.area;
        })
        .slice(0, 5);

    largest.forEach(function (country) {
        const item = document.createElement("li");

        item.textContent =
            country.name + " - " +
            formatNumber(country.area) + " km²";

        list.appendChild(item);
    });
}


// Update pagination controls
function updatePagination() {
    const totalPages = Math.ceil(
        filteredCountries.length / PAGE_SIZE
    );

    pagination.hidden = totalPages <= 1;

    pageInfo.textContent =
        "Page " + currentPage + " of " + totalPages;

    prevPage.disabled = currentPage === 1;
    nextPage.disabled = currentPage === totalPages;
}


// Display country details
function showCountryDetails(country) {
    modalContent.replaceChildren();

    document.getElementById("modal-title").textContent =
        country.name;

    const flag = document.createElement("img");

    flag.src = country.flag;
    flag.alt = country.flagAlt;

    modalContent.appendChild(flag);

    const details = [
        ["Official Name", country.officialName],
        ["Capital", country.capital],
        ["Region", country.region],
        ["Subregion", country.subregion],
        ["Population", formatNumber(country.population)],
        ["Area", formatNumber(country.area) + " km²"],
        ["Languages", country.languages],
        ["Currencies", country.currencies],
        ["Country Code", country.code]
    ];

    const list = document.createElement("ul");

    details.forEach(function (detail) {
        const item = document.createElement("li");
        const label = document.createElement("strong");

        label.textContent = detail[0] + ": ";

        item.appendChild(label);

        item.appendChild(
            document.createTextNode(detail[1] || "N/A")
        );

        list.appendChild(item);
    });

    modalContent.appendChild(list);

    modal.showModal();
}


// Check whether a country is saved
function isFavorite(country) {
    return favorites.some(function (item) {
        return item.code === country.code;
    });
}


// Add or remove a favorite
function toggleFavorite(country) {
    if (isFavorite(country)) {
        favorites = favorites.filter(function (item) {
            return item.code !== country.code;
        });

        showToast(country.name + " removed from favorites");

    } else {
        favorites.push(country);

        showToast(country.name + " added to favorites");
    }

    localStorage.setItem(
        "favorites",
        JSON.stringify(favorites)
    );

    updateFavoritesCount();
}


// Update favorite button appearance
function updateFavoriteButton(button, country) {
    const saved = isFavorite(country);

    button.classList.toggle("saved", saved);

    button.textContent = saved
        ? "Remove Favorite"
        : "Add to Favorites";

    button.setAttribute("aria-pressed", String(saved));
}


function updateFavoritesCount() {
    document.getElementById("total-favorites").textContent =
        favorites.length;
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


// Format numbers
function formatNumber(number) {
    return Number(number).toLocaleString("en-US");
}


// Clear validation errors
function clearSearchError() {
    searchError.textContent = "";
    searchInput.classList.remove("invalid");
    searchInput.removeAttribute("aria-invalid");
}


// Search form validation
searchForm.addEventListener("submit", function (event) {
    event.preventDefault();

    clearSearchError();

    const value = searchInput.value.trim();

    if (value.length === 0) {
        searchError.textContent =
            "Please enter a country name.";

    } else if (value.length < 2) {
        searchError.textContent =
            "Enter at least two characters.";

    } else if (value.length > 60) {
        searchError.textContent =
            "Country name is too long.";

    } else if (!/^[\p{L}\s.'’\-]+$/u.test(value)) {
        searchError.textContent =
            "Please enter a valid country name.";
    }

    if (searchError.textContent !== "") {
        searchInput.classList.add("invalid");
        searchInput.setAttribute("aria-invalid", "true");
        searchInput.focus();
        return;
    }

    searchTerm = value;

    applyFilters();
});


// Clear errors while typing
searchInput.addEventListener("input", clearSearchError);


// Region and sorting events
regionFilter.addEventListener("change", applyFilters);
sortFilter.addEventListener("change", applyFilters);


// Reset search and filters
searchForm.addEventListener("reset", function () {
    searchTerm = "";

    clearSearchError();

    setTimeout(applyFilters, 0);
});


// Previous page
prevPage.addEventListener("click", function () {
    if (currentPage > 1) {
        currentPage--;

        renderResults();

        countriesGrid.scrollIntoView({
            behavior: "smooth"
        });
    }
});


// Next page
nextPage.addEventListener("click", function () {
    const totalPages = Math.ceil(
        filteredCountries.length / PAGE_SIZE
    );

    if (currentPage < totalPages) {
        currentPage++;

        renderResults();

        countriesGrid.scrollIntoView({
            behavior: "smooth"
        });
    }
});


// Switch to grid view
gridView.addEventListener("click", function () {
    countriesGrid.classList.remove("list-layout");

    gridView.classList.add("active");
    listView.classList.remove("active");

    gridView.setAttribute("aria-pressed", "true");
    listView.setAttribute("aria-pressed", "false");
});


// Switch to list view
listView.addEventListener("click", function () {
    countriesGrid.classList.add("list-layout");

    listView.classList.add("active");
    gridView.classList.remove("active");

    listView.setAttribute("aria-pressed", "true");
    gridView.setAttribute("aria-pressed", "false");
});


// Close country details
document.getElementById("close-modal")
    .addEventListener("click", function () {
        modal.close();
    });


// Retry failed request
document.getElementById("retry-btn")
    .addEventListener("click", fetchCountries);


// Initialize the page
updateFavoritesCount();
fetchCountries();
