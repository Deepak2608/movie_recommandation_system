const IMG_BASE = 'https://image.tmdb.org/t/p/';
const POSTER_SM = IMG_BASE + 'w342';
const POSTER_MD = IMG_BASE + 'w500';

// ── YOUR TMDB API KEY — replace with your key ──
const API_KEY = '6bff27f51cf26b23be8713f45e4bf0f3';

let genreMap = {};

// ── DOM References ──
const searchInput          = document.getElementById('searchInput');
const searchBtn            = document.getElementById('searchBtn');
const searchResultsSection = document.getElementById('searchResultsSection');
const searchResultsGrid    = document.getElementById('searchResultsGrid');
const searchCountTag       = document.getElementById('searchCountTag');
const welcomeState         = document.getElementById('welcomeState');
const selectedHero         = document.getElementById('selectedHero');
const heroPoster           = document.getElementById('heroPoster');
const heroTitle            = document.getElementById('heroTitle');
const heroYear             = document.getElementById('heroYear');
const heroRating           = document.getElementById('heroRating');
const heroGenres           = document.getElementById('heroGenres');
const heroOverview         = document.getElementById('heroOverview');
const recommendSection     = document.getElementById('recommendSection');
const recommendGrid        = document.getElementById('recommendGrid');

// ── TMDB Fetch Helper ──
async function tmdb(path, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set('api_key', API_KEY);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── Fetch Genre Map on load ──
async function fetchGenres() {
  try {
    const data = await tmdb('/genre/movie/list');
    data.genres.forEach(g => genreMap[g.id] = g.name);
  } catch (e) {}
}
fetchGenres();

// ── Poster URL Helper ──
function posterUrl(path, size = POSTER_SM) {
  return path ? `${size}${path}` : null;
}

// ── Create Movie Card ──
function createCard(movie, delay = 0) {
  const card = document.createElement('div');
  card.className = 'movie-card';
  card.style.animationDelay = `${delay}ms`;

  const poster = posterUrl(movie.poster_path);
  const year   = movie.release_date ? movie.release_date.slice(0, 4) : '—';
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : '—';

  card.innerHTML = `
    ${poster
      ? `<img class="card-poster" src="${poster}" alt="${movie.title}" loading="lazy" />`
      : `<div class="card-no-poster">🎬</div>`}
    <div class="card-overlay"></div>
    <div class="card-info">
      <div class="card-title">${movie.title}</div>
      <div class="card-year">${year}</div>
    </div>
    <div class="card-rating">★ ${rating}</div>
  `;

  card.addEventListener('click', () => selectMovie(movie));
  return card;
}

// ── Search Movies ──
async function doSearch() {
  const q = searchInput.value.trim();
  if (!q) return;

  welcomeState.style.display = 'none';
  searchResultsSection.style.display = 'block';
  searchResultsGrid.innerHTML = `<div class="loading-row"><div class="spinner"></div> Searching for "${q}"…</div>`;
  searchCountTag.textContent = '';

  try {
    const data    = await tmdb('/search/movie', { query: q, include_adult: false });
    const results = data.results || [];

    searchCountTag.textContent = `${results.length} found`;
    searchResultsGrid.innerHTML = '';

    if (results.length === 0) {
      searchResultsGrid.innerHTML = `
        <div class="state-msg">
          <div class="big">🔍</div>
          <strong>No results</strong> for "${q}"<br/>Try a different title or spelling.
        </div>`;
      return;
    }

    results.slice(0, 20).forEach((m, i) => {
      searchResultsGrid.appendChild(createCard(m, i * 30));
    });

  } catch (e) {
    searchResultsGrid.innerHTML = `
      <div class="state-msg">
        <div class="big">⚠️</div>
        Something went wrong: ${e.message}. Check your API key in script.js.
      </div>`;
  }
}

searchBtn.addEventListener('click', doSearch);
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch();
});

// ── Select Movie & Show Hero ──
async function selectMovie(movie) {
  let detail = movie;
  try {
    detail = await tmdb(`/movie/${movie.id}`, { append_to_response: 'credits' });
  } catch (e) {}

  const poster = posterUrl(movie.poster_path, POSTER_MD);
  if (poster) {
    heroPoster.src = poster;
    heroPoster.alt = movie.title;
    heroPoster.style.display = 'block';
  } else {
    heroPoster.style.display = 'none';
  }

  heroTitle.textContent    = detail.title || movie.title;
  heroYear.textContent     = (detail.release_date || movie.release_date || '').slice(0, 4);
  heroRating.textContent   = (detail.vote_average || movie.vote_average || 0).toFixed(1);
  heroOverview.textContent = detail.overview || movie.overview || 'No synopsis available.';

  heroGenres.innerHTML = '';
  const genres = detail.genres
    || (movie.genre_ids || []).map(id => ({ name: genreMap[id] })).filter(g => g.name);
  genres.slice(0, 5).forEach(g => {
    const pill = document.createElement('span');
    pill.className = 'genre-pill';
    pill.textContent = g.name;
    heroGenres.appendChild(pill);
  });

  selectedHero.classList.add('show');
  selectedHero.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  fetchRecommendations(movie.id);
}

// ── Fetch Recommendations ──
async function fetchRecommendations(movieId) {
  recommendSection.style.display = 'block';
  recommendGrid.innerHTML = `<div class="loading-row"><div class="spinner"></div> Finding recommendations…</div>`;

  try {
    const [recData, simData] = await Promise.all([
      tmdb(`/movie/${movieId}/recommendations`).catch(() => ({ results: [] })),
      tmdb(`/movie/${movieId}/similar`).catch(() => ({ results: [] }))
    ]);

    const seen = new Set();
    const all = [...(recData.results || []), ...(simData.results || [])].filter(m => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });

    recommendGrid.innerHTML = '';

    if (all.length === 0) {
      recommendGrid.innerHTML = `
        <div class="state-msg" style="padding:1.5rem 0;">
          <strong>No recommendations found</strong> for this title.
        </div>`;
      return;
    }

    all.slice(0, 20).forEach((m, i) => {
      recommendGrid.appendChild(createCard(m, i * 25));
    });

  } catch (e) {
    recommendGrid.innerHTML = `<div class="state-msg" style="padding:1rem 0;">Could not load recommendations.</div>`;
  }
}
