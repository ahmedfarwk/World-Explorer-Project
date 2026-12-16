// Get the page elements
const form = document.querySelector('#addForm');
const input = document.querySelector('#countryName');
const addButton = document.querySelector('#addButton');
const errorText = document.querySelector('#error');
const statusText = document.querySelector('#status');

let countries = []; // all countries from the API
let selected = [];  // countries chosen by the user

// Get the countries from the API (GET request with a query parameter)
async function loadCountries() {
  addButton.disabled = true;
  try {
    const response = await fetch('https://countries.dev/countries?fields=name,alpha2Code,capital,region,population,area');
    countries = await response.json();
    if (countries.length > 0) {
      statusText.textContent = '';
      addButton.disabled = false;
      for (let i = 0; i < countries.length; i++) {
        const option = document.createElement('option');
        option.value = countries[i].name;
        document.querySelector('#options').appendChild(option);
      }
    } else {
      statusText.textContent = 'No results found.';
    }
  } catch (error) {
    statusText.textContent = 'Unable to connect. Please refresh and try again.';
  }
}

// Return all countries whose name matches the text
function findCountries(text) {
  let matches = [];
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

// Check the input, then add the country
function addCountry(event) {
  event.preventDefault(); // do not reload the page
  const text = input.value.trim().toLowerCase();

  if (text.length < 2) {
    errorText.textContent = 'Please type at least 2 letters.';
    return;
  }
  const matches = findCountries(text);
  if (matches.length === 0) {
    errorText.textContent = 'No results found.';
  } else if (matches.length > 1) {
    errorText.textContent = 'More than one country matches. Type the full name.';
  } else if (selected.includes(matches[0])) {
    errorText.textContent = 'This country is already added.';
  } else if (selected.length === 4) {
    errorText.textContent = 'You can compare 4 countries only.';
  } else {
    selected.push(matches[0]);
    errorText.textContent = '';
    form.reset();
    input.focus();
    showCountries();
  }
}

// Create an element that contains text
function makeElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

// Create a table cell with a class name (used to hide columns)
function makeCell(className, text) {
  const cell = makeElement('td', text);
  cell.classList.add(className);
  return cell;
}

// Format a number, or show N/A if it is missing
function formatNumber(value) {
  return value ? value.toLocaleString('en-US') : 'N/A';
}

// Redraw the table rows
function showCountries() {
  const body = document.querySelector('#tableBody');
  body.innerHTML = '';

  for (let i = 0; i < selected.length; i++) {
    const country = selected[i];
    const row = document.createElement('tr');
    const flagCell = makeCell('flag', '');
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = 'https://flagcdn.com/w160/' + country.alpha2Code.toLowerCase() + '.png';
    image.alt = 'Flag of ' + country.name;
    image.width = 80;
    figure.appendChild(image);
    figure.appendChild(makeElement('figcaption', country.alpha2Code));
    flagCell.appendChild(figure);
    row.appendChild(flagCell);
    row.appendChild(makeCell('name', country.name));

    row.appendChild(makeCell('capital', country.capital || 'N/A'));
    row.appendChild(makeCell('region', country.region || 'N/A'));
    row.appendChild(makeCell('population', formatNumber(country.population)));
    row.appendChild(makeCell('area', country.area ? formatNumber(country.area) + ' km²' : 'N/A'));

    const removeCell = makeCell('remove', '');
    const removeButton = makeElement('button', '✕');
    removeButton.setAttribute('aria-label', 'Remove ' + country.name);
    removeButton.addEventListener('click', function () {
      selected.splice(i, 1);
      errorText.textContent = '';
      showCountries();
    });
    removeCell.appendChild(removeButton);
    row.appendChild(removeCell);
    body.appendChild(row);
  }

  if (selected.length === 0) {
    document.querySelector('#empty').classList.remove('hidden');
  } else {
    document.querySelector('#empty').classList.add('hidden');
  }
  showColumns();
}

// Hide the columns that are not checked
function showColumns() {
  const boxes = document.querySelectorAll('.toggles input');
  for (let i = 0; i < boxes.length; i++) {
    const cells = document.querySelectorAll('th.' + boxes[i].value + ', td.' + boxes[i].value);
    for (let j = 0; j < cells.length; j++) {
      if (boxes[i].checked) {
        cells[j].classList.remove('hidden');
      } else {
        cells[j].classList.add('hidden');
      }
    }
  }
}

// Sort the selected countries (order: 1 ascending, -1 descending)
function sortCountries(event) {
  const key = event.currentTarget.getAttribute('data-key');
  const order = Number(event.currentTarget.getAttribute('data-order'));
  selected.sort(function (a, b) {
    const first = a[key] || '';
    const second = b[key] || '';
    if (first > second) {
      return order;
    }
    if (first < second) {
      return -order;
    }
    return 0;
  });
  showCountries();
}

const sortButtons = document.querySelectorAll('th button');
for (let i = 0; i < sortButtons.length; i++) {
  sortButtons[i].addEventListener('click', sortCountries);
}
const checkBoxes = document.querySelectorAll('.toggles input');
for (let i = 0; i < checkBoxes.length; i++) {
  checkBoxes[i].addEventListener('change', showColumns);
}

form.addEventListener('submit', addCountry);
loadCountries();
