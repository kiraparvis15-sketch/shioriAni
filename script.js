const ANILIST_URL = "https://graphql.anilist.co";
const WATCHLIST_KEY = "shioriAniWatchlist";

const FALLBACK_ANIME = [
  {
    id: 37786,
    title: { english: "Bloom Into You", romaji: "Yagate Kimi ni Naru" },
    coverImage: { large: "https://cdn.myanimelist.net/images/anime/1783/96153l.jpg", medium: "https://cdn.myanimelist.net/images/anime/1783/96153.jpg" },
    genres: ["Drama", "Romance"],
    averageScore: 79,
    seasonYear: 2018,
    format: "TV"
  },
  {
    id: 34633,
    title: { english: "Given", romaji: "Given" },
    coverImage: { large: "https://cdn.myanimelist.net/images/anime/1666/102238l.jpg", medium: "https://cdn.myanimelist.net/images/anime/1666/102238.jpg" },
    genres: ["Drama", "Music"],
    averageScore: 82,
    seasonYear: 2019,
    format: "TV"
  },
  {
    id: 52991,
    title: { english: "Frieren: Beyond Journey's End", romaji: "Sousou no Frieren" },
    coverImage: { large: "https://cdn.myanimelist.net/images/anime/1015/138006l.jpg", medium: "https://cdn.myanimelist.net/images/anime/1015/138006.jpg" },
    genres: ["Adventure", "Drama", "Fantasy"],
    averageScore: 93,
    seasonYear: 2023,
    format: "TV"
  },
  {
    id: 20583,
    title: { english: "Haikyu!!", romaji: "Haikyuu!!" },
    coverImage: { large: "https://cdn.myanimelist.net/images/anime/7/76014l.jpg", medium: "https://cdn.myanimelist.net/images/anime/7/76014.jpg" },
    genres: ["Comedy", "Sports"],
    averageScore: 84,
    seasonYear: 2014,
    format: "TV"
  }
];

function getAnimeId(item) {
  return Number(item?.id ?? item?.mal_id ?? 0);
}

function getAnimeTitle(item) {
  if (!item) return "Untitled Anime";
  if (typeof item.title === "string") return item.title;
  return item.title?.english || item.title?.romaji || "Untitled Anime";
}

function getAnimeCover(item) {
  return (
    item?.coverImage?.large ||
    item?.coverImage?.medium ||
    item?.images?.jpg?.large_image_url ||
    item?.images?.jpg?.image_url ||
    "https://placehold.co/300x420/1C1528/E9D5FF?text=ShioriAni"
  );
}

function loadSavedWatchlist() {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY) || localStorage.getItem("animeWatchlist");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(item => getAnimeId(item) > 0);
  } catch (e) {
    return [];
  }
}

let watchlist = loadSavedWatchlist();
let currentFranchiseList = [];
let isWatchlistView = false;

document.addEventListener("DOMContentLoaded", () => {
  updateWatchlistCount();

  const animeContainer = document.getElementById("anime-container");
  const detailsContainer = document.getElementById("details-container");

  if (animeContainer) {
    displayAnimeCards(FALLBACK_ANIME);
    fetchAnimeFromAniList({});

    const searchInput = document.getElementById("search-input");
    const autoList = document.getElementById("autocomplete-list");
    let debounceTimer;

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        clearTimeout(debounceTimer);
        const query = e.target.value.trim();
        if (query.length < 2) {
          if (autoList) autoList.style.display = "none";
          return;
        }
        debounceTimer = setTimeout(() => fetchAutoSuggest(query), 350);
      });

      searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
          if (autoList) autoList.style.display = "none";
          searchAnime();
        }
      });

      document.addEventListener("click", (e) => {
        if (autoList && !e.target.closest(".search-wrapper")) {
          autoList.style.display = "none";
        }
      });
    }
  }

  if (detailsContainer) {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("id"));
    if (id) {
      loadChiakiWatchOrder(id);
    } else {
      detailsContainer.innerHTML = `<p>No anime selected.</p><a href="index.html" class="back-button">← Back to ShioriAni</a>`;
    }
  }
});

async function fetchAnimeFromAniList({ search = null, genre = null, tag = null }) {
  isWatchlistView = false;
  const container = document.getElementById("anime-container");
  if (!container) return;

  const query = `
    query ($search: String, $genre: String, $tag: String) {
      Page(page: 1, perPage: 24) {
        media(type: ANIME, sort: POPULARITY_DESC, search: $search, genre: $genre, tag: $tag, isAdult: false) {
          id
          title { romaji english }
          coverImage { large medium }
          genres
          averageScore
          seasonYear
          format
        }
      }
    }
  `;

  try {
    const res = await fetch(ANILIST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        query,
        variables: {
          search: search || undefined,
          genre: genre || undefined,
          tag: tag || undefined
        }
      })
    });

    const json = await res.json();
    const list = json.data?.Page?.media;

    if (Array.isArray(list) && list.length > 0) {
      displayAnimeCards(list);
    } else if (!search && !genre && !tag) {
      displayAnimeCards(FALLBACK_ANIME);
    } else {
      displayAnimeCards([]);
    }
  } catch (err) {
    if (!search && !genre && !tag) {
      displayAnimeCards(FALLBACK_ANIME);
    } else {
      container.innerHTML = "<p>Unable to connect to AniList right now. Check your connection and try again.</p>";
    }
  }
}

async function fetchAutoSuggest(search) {
  const autoList = document.getElementById("autocomplete-list");
  if (!autoList) return;

  const query = `
    query ($search: String) {
      Page(page: 1, perPage: 6) {
        media(type: ANIME, search: $search, isAdult: false) {
          id
          title { romaji english }
          coverImage { medium }
          seasonYear
          format
        }
      }
    }
  `;

  try {
    const res = await fetch(ANILIST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { search } })
    });
    const json = await res.json();
    const results = json.data?.Page?.media || [];

    if (results.length === 0) {
      autoList.style.display = "none";
      return;
    }

    autoList.innerHTML = results.map(anime => `
      <div class="autocomplete-item" onclick="viewDetails(${getAnimeId(anime)})">
        <img src="${getAnimeCover(anime)}" alt="">
        <div>
          <strong>${getAnimeTitle(anime)}</strong>
          <div style="font-size:12px; color:#BCA9CE;">${anime.format || "TV"} • ${anime.seasonYear || "TBA"}</div>
        </div>
      </div>
    `).join("");
    autoList.style.display = "block";
  } catch (e) {
    autoList.style.display = "none";
  }
}

function displayAnimeCards(list) {
  const container = document.getElementById("anime-container");
  if (!container) return;
  container.innerHTML = "";

  if (!Array.isArray(list) || list.length === 0) {
    container.innerHTML = `<p>${isWatchlistView ? "Your watchlist is empty. Add some anime!" : "No anime found."}</p>`;
    return;
  }

  list.forEach(anime => {
    const id = getAnimeId(anime);
    if (!id) return;

    const title = getAnimeTitle(anime);
    const cover = getAnimeCover(anime);
    const genres = Array.isArray(anime.genres) && anime.genres.length > 0
      ? anime.genres.slice(0, 2).map(g => typeof g === "string" ? g : g.name).join(" • ")
      : "Anime";
    const score = anime.averageScore
      ? `★ ${(anime.averageScore > 10 ? anime.averageScore / 10 : anime.averageScore).toFixed(2)}`
      : (anime.score ? `★ ${anime.score}` : "");
    const isSaved = watchlist.some(i => getAnimeId(i) === id);

    const card = document.createElement("div");
    card.className = "anime-card";
    card.innerHTML = `
      <div>
        <img src="${cover}" alt="${title}" onerror="this.onerror=null;this.src='https://placehold.co/300x420/1C1528/E9D5FF?text=ShioriAni';">
        <h3 title="${title}">${title}</h3>
        <p>${genres} ${score ? "• " + score : ""}</p>
      </div>
      <div>
        <button onclick="viewDetails(${id})">View Watch Order</button>
        <button class="watchlist-btn" id="wl-${id}">
          ${isSaved ? "✓ In Watchlist" : "+ Add to Watchlist"}
        </button>
      </div>
    `;
    card.querySelector(`#wl-${id}`).addEventListener("click", () => toggleWatchlist(anime));
    container.appendChild(card);
  });
}

function searchAnime() {
  const q = document.getElementById("search-input")?.value.trim() || "";
  if (!q) return resetHome();
  const titleEl = document.getElementById("section-title");
  if (titleEl) titleEl.innerText = `Search Results for "${q}"`;
  fetchAnimeFromAniList({ search: q });
}

function filterByGenre(genre, btn) {
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const titleEl = document.getElementById("section-title");
  if (titleEl) titleEl.innerText = genre ? `${genre} Anime` : "Popular Anime";
  fetchAnimeFromAniList({ genre: genre || null });
}

function filterByTag(tag, btn) {
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const titleEl = document.getElementById("section-title");
  if (titleEl) titleEl.innerText = `${tag} Anime`;
  fetchAnimeFromAniList({ tag });
}

function resetHome() {
  const titleEl = document.getElementById("section-title");
  const inputEl = document.getElementById("search-input");
  if (titleEl) titleEl.innerText = "Popular Anime";
  if (inputEl) inputEl.value = "";
  document.querySelectorAll(".filter-btn").forEach((b, i) => b.classList.toggle("active", i === 0));
  fetchAnimeFromAniList({});
}

function viewDetails(id) {
  window.location.href = `details.html?id=${id}`;
}

async function loadChiakiWatchOrder(id) {
  const detailsContainer = document.getElementById("details-container");
  if (!detailsContainer) return;

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        title { romaji english }
        coverImage { large medium }
        description(asHtml: false)
        averageScore
        status
        format
        episodes
        duration
        genres
        trailer { id site thumbnail }
        startDate { year month day }
        endDate { year month day }
        studios(isMain: true) { nodes { name } }
        characters(sort: ROLE, perPage: 6) {
          edges {
            node { name { full } }
            voiceActors(language: JAPANESE) { name { full } }
          }
        }
        relations {
          edges {
            relationType
            node {
              id
              type
              title { romaji english }
              coverImage { medium large }
              format
              episodes
              duration
              averageScore
              startDate { year month day }
              endDate { year month day }
            }
          }
        }
      }
    }
  `;

  try {
    const res = await fetch(ANILIST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { id } })
    });
    const json = await res.json();
    const anime = json.data?.Media;

    if (!anime) {
      detailsContainer.innerHTML = `<p>Anime not found.</p><a href="index.html" class="back-button">← Back to ShioriAni</a>`;
      return;
    }

    const mainTitle = getAnimeTitle(anime);
    const studio = anime.studios?.nodes?.[0]?.name || "Unknown Studio";
    const score = anime.averageScore ? (anime.averageScore / 10).toFixed(2) : "N/A";

    const trailer = anime.trailer;
    let trailerHTML = `<p class="trailer-empty">No official trailer / PV available for this title.</p>`;
    if (trailer && trailer.id && trailer.site === "youtube") {
      const safeYtId = encodeURIComponent(trailer.id);
      trailerHTML = `
        <div class="trailer-box">
          <div class="trailer-frame-wrap">
            <iframe
              src="https://www.youtube-nocookie.com/embed/${safeYtId}"
              title="${mainTitle} Official Trailer"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
              loading="lazy"
            ></iframe>
          </div>
          <div class="trailer-footer">
            <span>Source: YouTube (via AniList)</span>
            <a href="https://www.youtube.com/watch?v=${safeYtId}" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>
          </div>
        </div>
      `;
    }

    const castHTML = (anime.characters?.edges || []).map(edge => {
      const jpActor = edge.voiceActors?.[0]?.name?.full || "Unknown";
      return `
        <div class="cast-card">
          <h4>${edge.node.name.full}</h4>
          <p>${jpActor} (Japanese)</p>
        </div>
      `;
    }).join("");

    const relatedAnime = (anime.relations?.edges || [])
      .filter(e => e.node.type === "ANIME" && ["PREQUEL", "SEQUEL", "SIDE_STORY", "SUMMARY", "PARENT", "SPIN_OFF", "ALTERNATIVE"].includes(e.relationType))
      .map(e => ({ ...e.node, relation: e.relationType }));

    currentFranchiseList = [
      { ...anime, relation: "SELECTED" },
      ...relatedAnime
    ].sort((a, b) => (a.startDate?.year || 9999) - (b.startDate?.year || 9999));

    detailsContainer.innerHTML = `
      <div class="details-header">
        <img src="${getAnimeCover(anime)}" alt="${mainTitle}">
        <div>
          <h1>${mainTitle}</h1>
          <div class="meta-badges">
            <span class="badge">Rating: ★ ${score}</span>
            <span class="badge">Status: ${anime.status || "Unknown"}</span>
            <span class="badge">Studio: ${studio}</span>
          </div>
          <p class="description">${anime.description || "No description available."}</p>
        </div>
      </div>

      <h2>Official Trailer / PV</h2>
      ${trailerHTML}

      <h2>Japanese Voice Actors (Seiyuu)</h2>
      <div class="cast-grid">${castHTML || "<p>No voice actor info available.</p>"}</div>

      <h2>Series Watch Order (Chronological)</h2>
      <div class="format-filters">
        <label><input type="checkbox" checked onchange="renderFilteredWatchOrder()" value="TV"> TV</label>
        <label><input type="checkbox" checked onchange="renderFilteredWatchOrder()" value="MOVIE"> Movie</label>
        <label><input type="checkbox" checked onchange="renderFilteredWatchOrder()" value="SPECIAL"> Special / OVA</label>
      </div>
      <div id="watch-order-list"></div>

      <a href="index.html" class="back-button">← Back to ShioriAni</a>
    `;

    renderFilteredWatchOrder();
  } catch (err) {
    detailsContainer.innerHTML = `<p>Failed to load watch order.</p><a href="index.html" class="back-button">← Back to ShioriAni</a>`;
  }
}

function formatAirDate(start, end) {
  const months = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!start || !start.year) return "TBA";
  const sStr = `${months[start.month || 0]} ${start.day || ""}, ${start.year}`.replace(" ,", ",");
  if (!end || !end.year) return sStr;
  const eStr = `${months[end.month || 0]} ${end.day || ""}, ${end.year}`.replace(" ,", ",");
  return sStr === eStr ? sStr : `${sStr} – ${eStr}`;
}

function renderFilteredWatchOrder() {
  const listDiv = document.getElementById("watch-order-list");
  if (!listDiv) return;

  const checked = Array.from(document.querySelectorAll(".format-filters input:checked")).map(cb => cb.value);

  const filtered = currentFranchiseList.filter(item => {
    const fmt = item.format || "TV";
    if (fmt === "TV" || fmt === "TV_SHORT" || fmt === "ONA") return checked.includes("TV");
    if (fmt === "MOVIE") return checked.includes("MOVIE");
    return checked.includes("SPECIAL");
  });

  listDiv.innerHTML = filtered.map(item => {
    const isSpecial = ["SPECIAL", "OVA", "ONA"].includes(item.format);
    const title = item.title?.romaji || item.title?.english || "Untitled";
    const engSub = item.title?.english && item.title.english !== item.title.romaji ? item.title.english : "";
    const dates = formatAirDate(item.startDate, item.endDate);
    const eps = `${item.episodes || "?"}ep × ${item.duration || 24}min.`;
    const rating = item.averageScore ? `★ ${(item.averageScore / 10).toFixed(2)}` : "";

    return `
      <div class="chiaki-row ${isSpecial ? "special-row" : ""}" onclick="viewDetails(${getAnimeId(item)})">
        <img src="${getAnimeCover(item)}" alt="${title}">
        <div class="chiaki-info">
          <h3>${title}</h3>
          ${engSub ? `<div class="eng-sub">${engSub}</div>` : ""}
          <div class="meta-line">
            ${dates} | ${item.format || "TV"} | ${eps} ${rating ? `| <span class="star">${rating}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function toggleWatchlist(anime) {
  const id = getAnimeId(anime);
  if (!id) return;

  const idx = watchlist.findIndex(i => getAnimeId(i) === id);
  if (idx > -1) watchlist.splice(idx, 1);
  else watchlist.push(anime);

  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
  updateWatchlistCount();

  if (isWatchlistView) {
    showWatchlist();
    return;
  }

  const btn = document.getElementById(`wl-${id}`);
  if (btn) {
    const isSaved = watchlist.some(i => getAnimeId(i) === id);
    btn.innerText = isSaved ? "✓ In Watchlist" : "+ Add to Watchlist";
  }
}

function updateWatchlistCount() {
  const el = document.getElementById("watchlist-count");
  if (el) el.innerText = watchlist.length;
}

function showWatchlist() {
  isWatchlistView = true;
  const titleEl = document.getElementById("section-title");
  if (titleEl) titleEl.innerText = "My Watchlist";
  displayAnimeCards(watchlist);
}
