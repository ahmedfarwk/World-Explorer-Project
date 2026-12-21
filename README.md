# World Explorer – Country & Travel Dashboard

An interactive, API-driven web application for exploring the countries of the world, checking the weather in any city, planning trips and keeping a list of favorite countries.

Web Programming Course Project – Dr. Rasha Montaser

Built with **HTML5, CSS3 and Vanilla JavaScript only** (no frameworks, no libraries, no backend).

---

## Team Members

| # | Name | Page | Files |
|---|------|------|-------|
| 1 | Ahmed Farouk | Country Explorer | `index.html`, `css/explore.css`, `js/explore.js` |
| 2 | Dalia Mostafa | Country Comparison | `compare.html`, `css/compare.css`, `js/compare.js` |
| 3 | Asmaa Khamis | Weather Dashboard | `weather.html`, `css/weather.css`, `js/weather.js` |
| 4 | Abuelmagd | Travel Planner | `planner.html`, `css/planner.css`, `js/planner.js` |
| 5 | Khaled Elsawy | Favorites & Saved Countries | `favorites.html`, `css/favorites.css`, `js/favorites.js` |

Shared files: `css/global.css` (colors, typography, navigation bar, footer, buttons, inputs, dark mode) and `js/common.js` (dark mode toggle).

---

## The Idea

World Explorer lets a user:

- discover countries and their information (capital, population, area, languages, currencies, flag),
- compare countries side by side,
- check the current weather and a 7-day forecast for any city,
- plan trips with dates and activities,
- save favorite countries, mark them as *Want to Visit* or *Visited* and add notes.

The five pages work together through the browser's LocalStorage. For example, a country added to the favorites on the Explore page appears on the Favorites page and as a quick choice in the Travel Planner, and the dark mode chosen on one page is used on all pages.

---

## Main Features

### 1. Country Explorer (`index.html`)
- Country cards with flags, shown 12 per page with *Previous / Next* buttons.
- Search by country name (validated) and filter by region.
- Sort by name (A-Z, Z-A), population or area.
- Details window (dialog) with the full information about a country.
- Add or remove a country from the favorites.
- Table of the countries in the current results.
- Ordered list of the five largest countries by area.
- World statistics: number of countries, regions, total population and favorites.
- Loading, error and empty states.

### 2. Country Comparison (`compare.html`)
- Add countries with a form: type a name (suggestions come from a `datalist` filled by the API) and press *Add*.
- Validation with friendly messages: at least 2 letters, no result, more than one match, country already added, and a maximum of 4 countries.
- Dynamic comparison table with flag, capital, region, population and area; countries can be removed one by one or all at once.
- The highest population and area are highlighted, and three summary cards show the selected countries, their combined population and the largest country.
- Quick-pick buttons for the countries saved in the favorites; countries that are in the favorites get a *Favorite* badge in the table.
- The selected countries are saved in LocalStorage, so they stay after reloading the page.
- Sort the table by any column (ascending or descending).
- Check boxes to show or hide table columns.
- Same header, dark mode, page heading, footer and notifications as the other pages.
- Loading, error (with a *Try Again* button) and empty states.

### 3. Weather Dashboard (`weather.html`)
- Search for a city (validated); the city is found with the Open-Meteo Geocoding API.
- Current conditions and a seven-day forecast table.
- Weather icons and animations.
- Recent searches and a list of saved cities (add, remove, clear).
- "Use my location" button that uses the browser Geolocation API.
- Loading, error (for example no network) and empty states.

### 4. Travel Planner (`planner.html`)
- Search for a destination and see its flag and information.
- Choose start and end dates (the end date cannot be before the start date).
- Add, edit, remove and reorder activities (drag the handle with mouse or finger, or use the arrow buttons).
- Trips are shown in a table; trips can be edited and deleted (with a confirmation window), and the activities of each trip can be opened.
- Trip overview: number of trips, countries, activities and travel days.
- Quick-pick buttons for the countries saved in the favorites, and a button to add the selected country to the favorites.
- Loading, error and empty states.

### 5. Favorites & Saved Countries (`favorites.html`)
- Search a new country from the API and add it.
- Saved countries as cards with flag, capital and note.
- Filter by name and by status (*Want to Visit* / *Visited*).
- Edit the status and a note of a country (dialog) or remove it.
- Status overview table and a list of the countries that were visited.
- Counters for the total, *Want to Visit* and *Visited* countries.
- Loading, error and empty states.

---

## APIs Used

| API | Used for | Link |
|-----|----------|------|
| REST Countries | Countries, flags, capitals, populations, languages, currencies (Explore, Travel Planner, Favorites) | https://restcountries.com/ |
| Countries.dev | Country list for the comparison table (Compare), no key needed | https://countries.dev/ |
| FlagCDN | Flag images (Compare) | https://flagcdn.com/ |
| Open-Meteo Geocoding | Finding a city and its coordinates (Weather) | https://open-meteo.com/en/docs/geocoding-api |
| Open-Meteo Forecast | Current weather and 7-day forecast (Weather) | https://open-meteo.com/en/docs |
| Geolocation API (browser) | Current location (Weather) | https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API |

The REST Countries pages send a GET request with query parameters:

```
GET https://api.restcountries.com/countries/v5?limit=100&offset=0&response_fields=names,codes,capitals,region,...
Authorization: Bearer <API_KEY>
```

The Compare page sends a GET request to Countries.dev with the `fields` query parameter, and the Weather page sends GET requests to the Open-Meteo APIs (neither needs a key).

**API key:** the REST Countries API needs a key. The key is kept in `js/config.js`, which is listed in `.gitignore` and is **not** uploaded to the repository.

---

## Project Structure

```
World-Explorer-Project/
│
├── index.html            Country Explorer
├── compare.html          Country Comparison
├── weather.html          Weather Dashboard
├── planner.html          Travel Planner
├── favorites.html        Favorites & Saved Countries
│
├── css/
│   ├── global.css        Shared theme, navigation, footer, buttons, forms
│   ├── explore.css
│   ├── compare.css
│   ├── weather.css
│   ├── planner.css
│   └── favorites.css
│
├── js/
│   ├── config.js         API key (NOT uploaded, see "How to Run")
│   ├── common.js         Shared code (dark mode)
│   ├── explore.js
│   ├── compare.js
│   ├── weather.js
│   ├── planner.js
│   └── favorites.js
│
├── README.md
└── .gitignore
```

---

## How to Run

1. Download or clone the project:
   ```bash
   git clone https://github.com/ahmedfarwk/World-Explorer-Project.git
   ```
2. Create the file `js/config.js` and add your REST Countries API key:
   ```js
   const API_KEY = "YOUR_API_KEY";
   ```
   (This file is ignored by Git, so every team member creates it on their own computer.)
3. Open the project folder with a local server, for example the **Live Server** extension of VS Code, and open `index.html`.

Without `js/config.js` the pages that use REST Countries show the error state ("API key not found"). The Weather and Compare pages do not need a key.

---

## LocalStorage

The pages share data through LocalStorage, so the key names are fixed:

| Key | Used by | Content |
|-----|---------|---------|
| `theme` | All pages (`common.js`) | `"dark"` or `"light"` |
| `favorites` | Explore, Favorites, Travel Planner, Compare (read only) | Array of countries. Each country has `code`, `name`, `officialName`, `capital`, `region`, `subregion`, `population`, `area`, `flag`, `flagAlt`, `languages`, `currencies`, and the Favorites page adds `status` (`"want"` or `"visited"`) and `note` |
| `trips` | Travel Planner | Array of trips (see below) |
| `compareCountries` | Compare | Array of the country codes (`alpha2Code`) in the comparison table |
| `recentCities` | Weather | Recently searched cities |
| `savedCities` | Weather | Saved cities |
| `planner.countries` (sessionStorage) | Travel Planner | Cached country list for the current tab |

Structure of a trip:

```js
{
    id: 1797776328836,
    country: { code: "JPN", name: "Japan", capital: "Tokyo", flag: "...", ... },
    startDate: "2027-03-10",
    endDate: "2027-03-17",
    activities: ["Visit Senso-ji", "Eat ramen"]
}
```

All pages read LocalStorage safely: broken or missing data is ignored instead of crashing the page.

---

## Course Requirements (R1 – R7)

| Requirement | How the project meets it |
|-------------|--------------------------|
| **R1 Structure and content** | Semantic HTML (`header`, `nav`, `main`, `section`, `article`, `footer`); five pages with several sections each; the same navigation menu on every page; in-page links (for example "View My Trips", "Plan a Trip"); lists (`ul`, `ol`); tables (countries, forecast, status overview, trips); images with alt text; `figure` and `figcaption` for flags |
| **R2 Styling and layout** | External CSS files; `global.css` gives one color and typography theme (with dark mode); Flexbox for the main layouts; media queries for tablet and phone widths; tables scroll inside their own wrapper |
| **R3 JavaScript and DOM** | External scripts loaded with `defer`; elements are created (`createElement`, templates), updated and removed dynamically; `addEventListener`; `classList`; `let` and `const` only; `===` |
| **R4 Forms and validation** | Search, filter, add, edit and trip forms use constraint attributes (`required`, `minlength`, `maxlength`, `pattern`, `min`, `max`, input types) and JavaScript checks that show friendly messages on the page |
| **R5 Events and animation** | CSS transitions (buttons, cards, rows); `@keyframes` animations (`fadeIn`, `spin`, `slideOut`, `float`); pointer events in the Travel Planner to reorder activities with mouse or touch |
| **R6 API integration** | `fetch()` with `async/await`; GET requests with query parameters; results rendered dynamically; loading, error and empty states on every page that uses an API |
| **R7 Code quality and documentation** | Meaningful names, comments for the main functions, one folder per file type, this README |

Technical constraints: plain HTML, CSS and JavaScript only; no frameworks or libraries; no backend; no paid API; the API key is not published in the repository.

---

## Team Workflow

- One GitHub repository, one branch per member: `feature/explore`, `feature/compare`, `feature/weather`, `feature/planner`, `feature/favorites`.
- A finished and tested page is merged into `main` through a Pull Request.
- Shared decisions: the common design (`global.css`), the same navigation menu on every page, and the LocalStorage key names and data structures listed above.

---

## Testing

Each member tested their own page by hand at desktop and phone widths (using the browser's device mode) and checked the loading, error and empty states, valid and invalid form input, and the shared LocalStorage data between pages.

The Travel Planner page was additionally tested with automated browser tests (Chromium, mocked API responses) and together with the Favorites page.

---

## Contributions

| Member | Contribution |
|--------|--------------|
| Ahmed Farouk | Country Explorer page: country cards and paging, search, region filter and sorting, details dialog, statistics, results table, largest countries list, favorites button |
| Dalia Mostafa | Country Comparison page: add-country form with suggestions and validation, comparison table, removing countries, sorting, show / hide columns |
| Asmaa Khamis | Weather Dashboard page: city search, current conditions, seven-day forecast table, recent and saved cities, geolocation |
| Abuelmagd | Travel Planner page: destination search and country card, trip form and validation, activities (add, edit, remove, reorder), trips table with create / edit / delete, LocalStorage saving, connection with the shared favorites |
| Khaled Elsawy | Favorites page: add countries from the API, cards, filtering, status and notes, status overview table, visited list |

---

## Known Limitations

- Data is stored in the browser only, so it is not shared between devices or browsers.
- The REST Countries API needs a key, so the project needs `js/config.js` on each computer (and a published version on GitHub Pages would need another way to provide the key).
- The Compare page compares at most 4 countries, and it finds the favorite countries by name because Countries.dev does not return the 3-letter code used in the favorites.
- All pages need an internet connection to load data from the APIs.

---

## Credits

- Country data: [REST Countries](https://restcountries.com/)
- Weather data: [Open-Meteo](https://open-meteo.com/)
