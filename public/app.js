"use strict";
const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog"),
  list = $("list");
const paths = {
  search: "M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  heart:
    "M12 21S2 15 2 8.5A5.4 5.4 0 0 1 12 5.7 5.4 5.4 0 0 1 22 8.5Q22 14 12 21Z",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const spotify =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12"/><g stroke="white" stroke-linecap="round" fill="none"><path stroke-width="2.1" d="M5 8Q13 5.6 19 9.3"/><path stroke-width="1.8" d="M6 12Q12 10 18 13"/><path stroke-width="1.5" d="M7 15.5Q12 14 17 16.5"/></g></svg>';
const films = [
  ["Interstellar", 2014, "Hans Zimmer", "gEU2QniE6E77NI6lCU6MxlNBvIx"],
  ["Dune", 2021, "Hans Zimmer", "d5NXSklXo0qyIYkgV94XAgMIckC"],
  ["La La Land", 2016, "Justin Hurwitz", "uDO8zWDhfWwoFdKS4fzkUJt0Rf0"],
  [
    "Blade Runner 2049",
    2017,
    "Hans Zimmer & Benjamin Wallfisch",
    "gajva2L0rPYkEWjzgFlBXCAVBE5",
  ],
  ["Whiplash", 2014, "Justin Hurwitz", "7fn624j5lj3xTme2SgiLCeuedmO"],
  ["Oppenheimer", 2023, "Ludwig Göransson", "8Gxv8gSFCU0XGDykEGv7zR1n2ua"],
  ["Inception", 2010, "Hans Zimmer", "oYuLEt3zVCKq57qu2F8dT7NIa6f"],
  [
    "The Dark Knight",
    2008,
    "Hans Zimmer & James Newton Howard",
    "qJ2tW6WMUDux911r6m7haRef0WH",
  ],
].map(([title, year, artist, id]) => ({
  title,
  year,
  artist,
  img: "https://image.tmdb.org/t/p/w500/" + id + ".jpg",
}));
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const key = (m) => m.title.toLowerCase() + " " + m.year;
const session = sessionStorage;
let saved = JSON.parse(localStorage.films || "[]"),
  seq = 0,
  view = 0,
  token = "",
  busy = false;
function render(items = films, mode = "discover", message = "") {
  seq++;
  $("hero").hidden = mode === "saved";
  $("discover").classList.toggle("active", mode !== "saved");
  $("saved").classList.toggle("active", mode === "saved");
  $("heading").textContent = {
    saved: "Saved movies",
    discover: "Featured soundtracks",
    search: "Search results",
  }[mode];
  $("controls").hidden = mode !== "discover";
  $("reset").hidden = mode === "discover";
  $("notice").textContent = message;
  list.className = mode === "discover" ? "" : "grid";
  list.innerHTML = items
    .map(
      (m, i) =>
        '<article style="animation-delay:' +
        i * 28 +
        'ms"><button class="card"><div class="cover">' +
        (m.img ? '<img src="' + esc(m.img) + '" alt="">' : icon("search")) +
        "</div><b>" +
        esc(m.title) +
        "</b><small>" +
        esc(m.artist || m.year) +
        '</small></button><button class="heart" aria-label="Save ' +
        esc(m.title) +
        '" aria-pressed="' +
        saved.some((x) => key(x) === key(m)) +
        '">' +
        icon("heart") +
        "</button></article>",
    )
    .join("");
  Array.from(list.children).forEach((card, i) => {
    const m = items[i];
    card.firstChild.onclick = () => openFilm(m);
    card.lastChild.onclick = (e) => {
      const add = !saved.some((x) => key(x) === key(m));
      saved = add ? [m, ...saved] : saved.filter((x) => key(x) !== key(m));
      localStorage.films = JSON.stringify(saved);
      e.currentTarget.setAttribute("aria-pressed", add);
      if (mode === "saved") showSaved();
    };
  });
  list.scrollLeft = 0;
  arrows();
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.tagName === "IMG" && !e.target.src.endsWith("logo.svg"))
      e.target.src = "/logo.svg";
  },
  true,
);
function arrows() {
  $("prev").disabled = list.scrollLeft < 2;
  $("next").disabled =
    list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
}
list.onscroll = window.onresize = arrows;
for (const [id, d] of [
  ["next", 1],
  ["prev", -1],
])
  $(id).onclick = () =>
    list.scrollBy({
      left: d * list.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
function showSaved() {
  render(
    saved,
    "saved",
    saved.length
      ? "Saved on this device"
      : "Tap a heart on Discover to save a movie here.",
  );
}
$("saved").onclick = showSaved;
$("discover").onclick = $("reset").onclick = () => {
  $("query").value = "";
  render();
};
document
  .querySelectorAll(".try button")
  .forEach(
    (b) =>
      (b.onclick = () =>
        openFilm(films.find((m) => m.title === b.textContent))),
  );
$("search").onsubmit = async (e) => {
  e.preventDefault();
  const term = $("query").value.trim();
  if (!term) return;
  const local = films.filter((m) =>
    m.title.toLowerCase().includes(term.toLowerCase()),
  );
  render(local, "search", "Searching…");
  const n = seq;
  $("shelf").scrollIntoView();
  let extra = [];
  try {
    extra = await (
      await fetch("/api/movies?q=" + encodeURIComponent(term))
    ).json();
  } catch {}
  if (n !== seq) return;
  const items = [
    ...local,
    ...extra.filter((m) => !local.some((l) => key(l) === key(m))),
  ];
  if (!items.length) {
    render(
      [],
      "search",
      "No movie listings available. Try another title or search directly on Spotify.",
    );
    return openFilm({ title: term });
  }
  render(items, "search");
};
function modal(title, body) {
  view++;
  $("panel").innerHTML = '<h2 id="modalTitle">' + esc(title) + "</h2>" + body;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  return view;
}
$("close").onclick = () => {
  if (!busy) dialog.close();
};
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
dialog.onclose = () => view++;
$("help").onclick = () =>
  modal(
    "How it works",
    '<p>Play originals or select audio files in Listen here. Your files stay on this device.</p><p>1. Search for a film or choose a poster. Hearts save movies on this device.</p><p>2. Log in with Spotify and choose a soundtrack edition. Check the artist and year before saving.</p><p>3. Tap Play to control your active Spotify Premium device or tap a song title to open Spotify. Check the songs you want and create a private playlist.</p><p>Signing out clears your connection here. You can also <a href="https://www.spotify.com/account/apps/">revoke access on Spotify</a>.</p>',
  );
const redirect = location.origin + "/callback";
const config = fetch("/api/config")
  .then((r) => r.json())
  .catch(() => ({}));
const b64 = (arr) =>
  btoa(String.fromCharCode(...new Uint8Array(arr)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const random = () => b64(crypto.getRandomValues(new Uint8Array(48)));
function label() {
  $("login").innerHTML = spotify + (token ? "Sign out" : "Log in with Spotify");
}
async function login(movie) {
  const client = (await config).client || session.client;
  if (!client) {
    modal(
      "Connect Spotify",
      '<p>The site owner hasn’t connected a Spotify app yet. You can use your own app from the <a target="_blank" rel="noopener" href="https://developer.spotify.com/dashboard">Spotify dashboard</a>.</p><p>Register this redirect URI</p><p style="overflow-wrap:anywhere">' +
        esc(redirect) +
        '</p><input id="client" aria-label="Spotify Client ID" placeholder="Public Client ID" maxlength="32"><button class="action" id="go">Continue to Spotify</button><small id="error"></small>',
    );
    $("go").onclick = () => {
      const id = $("client").value.trim();
      if (!/^[0-9a-f]{32}$/i.test(id))
        return ($("error").textContent =
          "Enter the 32-character public Client ID.");
      session.client = id;
      login(movie);
    };
    return;
  }
  const verifier = random(),
    state = random();
  const challenge = b64(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  session.oauth = JSON.stringify({ client, verifier, state, movie });
  location.assign(
    "https://accounts.spotify.com/authorize?" +
      new URLSearchParams({
        client_id: client,
        response_type: "code",
        scope:
          "playlist-modify-private playlist-read-private playlist-modify-public user-modify-playback-state",
        state,
        redirect_uri: redirect,
        code_challenge_method: "S256",
        code_challenge: challenge,
      }),
  );
}
$("login").onclick = () => {
  if (!token) return login();
  token = "";
  session.removeItem("auth");
  session.removeItem("client");
  label();
};
async function init() {
  render();
  const auth = JSON.parse(session.auth || "{}");
  if (auth.expires > Date.now()) token = auth.token;
  label();
  if (location.pathname !== "/callback") return;
  const q = new URLSearchParams(location.search),
    flow = JSON.parse(session.oauth || "{}");
  history.replaceState(null, "", "/");
  session.removeItem("oauth");
  if (!flow.state || flow.state !== q.get("state") || !q.get("code"))
    return modal("Login cancelled", "<p>Start a new login from this tab.</p>");
  modal("Connecting to Spotify…", "");
  try {
    const r = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: q.get("code"),
        client_id: flow.client,
        redirect_uri: redirect,
        code_verifier: flow.verifier,
      }),
    });
    const data = await r.json();
    if (!r.ok || !data.access_token) throw Error();
    token = data.access_token;
    session.auth = JSON.stringify({
      token,
      scope: data.scope || "",
      expires: Date.now() + data.expires_in * 1000,
    });
    label();
    if (flow.movie) return openFilm(flow.movie);
    dialog.close();
  } catch {
    modal(
      "Couldn’t connect",
      "<p>Check the registered redirect URI and your Spotify app access, then try again.</p>",
    );
  }
}
async function api(path, body) {
  const r = await fetch("https://api.spotify.com/v1/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(18000),
  });
  if (r.status === 401) {
    token = "";
    session.removeItem("auth");
    label();
  }
  if (!r.ok)
    throw Error(
      {
        401: "Sign in again to continue.",
        403: "Check your Spotify permissions and developer app access.",
        404: "Spotify could not find this playlist or item.",
        429: "Spotify is busy. Try again later.",
      }[r.status] || "Spotify could not complete the request.",
    );
  return r.status === 204 ? {} : r.json();
}
const artists = (item) => esc(item.artists.map((a) => a.name).join(", "));
const direct = (m) =>
  '<p><a target="_blank" rel="noopener" href="https://open.spotify.com/search/' +
  encodeURIComponent(m.title + " soundtrack") +
  '">Search on Spotify ↗</a></p>';
async function openFilm(m) {
  const title = m.title + (m.year ? " (" + m.year + ")" : "");
  if (!token) {
    modal(
      title,
      (m.img
        ? '<div class="row"><img alt="" src="' +
          esc(m.img) +
          '">' +
          esc(m.artist || m.title) +
          "</div>"
        : "") +
        '<p>Connect Spotify to play songs on your active device, choose tracks and create a private playlist.</p><button class="spotify" id="connect">' +
        spotify +
        "Log in with Spotify</button>" +
        direct(m),
    );
    $("connect").onclick = () => login(m);
    return;
  }
  const v = modal(title, "<p>Finding soundtrack albums…</p>");
  try {
    const search = async (term) =>
      (await api("search?type=album&limit=10&q=" + encodeURIComponent(term)))
        .albums.items;
    let albums = await search(m.title + " soundtrack");
    if (!albums.length) albums = await search(m.title);
    if (v !== view) return;
    modal(
      title,
      albums.length
        ? "<p>Choose an album</p>" +
            albums
              .map(
                (a) =>
                  '<button class="row"><img alt="" src="' +
                  esc(a.images[0]?.url) +
                  '"><span>' +
                  esc(a.name) +
                  "<small>" +
                  artists(a) +
                  " · " +
                  esc(a.release_date?.slice(0, 4)) +
                  "</small></span></button>",
              )
              .join("") +
            direct(m)
        : "<p>No albums found.</p>" + direct(m),
    );
    document
      .querySelectorAll("#panel button")
      .forEach((b, i) => (b.onclick = () => tracks(m, albums[i])));
  } catch (e) {
    if (v === view) modal(title, "<p>" + esc(e.message) + "</p>" + direct(m));
  }
}
const playIcon =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3v18l15-9z"/></svg>';
const pauseIcon =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>';
function spotifyPicker(movie, uris, title) {
  if (!uris.length) return;
  const box = document.createElement("dialog");
  box.setAttribute("aria-label", "Add to Spotify playlist");
  document.body.append(box);
  let writing = false;
  box.onclose = () => box.remove();
  box.oncancel = (e) => {
    if (writing) e.preventDefault();
  };
  box.innerHTML =
    '<button class="dismiss" aria-label="Close picker">' +
    icon("close") +
    "</button><h2>Add to Spotify playlist</h2><p>" +
    esc(title) +
    '</p><button class="row newList">＋ New private playlist</button><small role="status">Loading your Spotify playlists…</small><div class="options"></div>';
  const find = (s) => box.querySelector(s);
  const note = find("small"),
    options = find(".options");
  find(".dismiss").onclick = () => box.close();
  box.showModal();
  const reconnect = () => {
    const b = document.createElement("button");
    b.textContent = "Reconnect Spotify";
    b.className = "row";
    b.onclick = () => login(movie);
    options.append(b);
  };
  async function save(list, checkOnly = false) {
    if (writing) return;
    writing = true;
    box.querySelectorAll("button").forEach((b) => (b.disabled = true));
    const fresh = !list;
    note.textContent = fresh
      ? "Creating private playlist…"
      : "Checking Spotify…";
    box.scrollTop = 0;
    try {
      if (fresh)
        list = await api("me/playlists", {
          name: find("input").value.trim(),
          public: false,
          description: "Created with Soundtrackify",
        });
      const { existing, added, total } = await syncPlaylist(
        api,
        list.id,
        uris,
        { checkOnly, fresh, progress: (msg) => (note.textContent = msg) },
      );
      if (checkOnly) {
        note.textContent =
          existing +
          " of " +
          total +
          " found in " +
          list.name +
          ". No changes made.";
      } else {
        note.textContent =
          (added
            ? "Verified on Spotify · " +
              added +
              " added" +
              (existing ? ", " + existing + " already present" : "")
            : "Already in Spotify · " + existing + " found") +
          " in " +
          list.name +
          ".";
      }
    } catch (e) {
      note.textContent =
        (checkOnly ? "Check failed. " : "Save unconfirmed. ") + e.message;
    } finally {
      box.querySelectorAll("button").forEach((b) => (b.disabled = false));
      if (!checkOnly || !token) {
        find(".newList").remove();
        options.replaceChildren();
        if (list?.id)
          options.innerHTML =
            '<a class="row" href="https://open.spotify.com/playlist/' +
            encodeURIComponent(list.id) +
            '" target="_blank" rel="noopener">Open in Spotify ↗</a>';
        if (!token) reconnect();
      }
      writing = false;
    }
  }
  function offer(list) {
    const row = document.createElement("div");
    row.className = "listEntry";
    const b = document.createElement("button");
    b.className = "row";
    b.innerHTML =
      "<span>" +
      esc(list.name) +
      "<small>" +
      (list.public === false ? "Private" : "Public") +
      " · Add here</small></span>";
    b.onclick = () => save(list);
    const check = document.createElement("button");
    check.textContent = "Check";
    check.setAttribute("aria-label", "Check " + list.name + " without adding");
    check.onclick = () => save(list, true);
    row.append(b, check);
    options.append(row);
  }
  let creating = false;
  find(".newList").onclick = () => {
    creating = true;
    find(".newList").hidden = true;
    note.textContent = "New private Spotify playlist";
    options.innerHTML =
      '<input class="listName" maxlength="90" aria-label="Playlist name"><button class="action">Create and add</button>';
    const field = find("input");
    field.value = movie.title.slice(0, 70) + " • Soundtrack";
    field.oninput = () => {
      find(".action").disabled = !field.value.trim();
    };
    field.select();
    find(".action").onclick = () => save(null);
  };
  const auth = JSON.parse(session.auth || "{}");
  if (!auth.scope?.includes("playlist-read-private")) {
    find(".newList").hidden = true;
    note.textContent = "Reconnect to see your existing Spotify playlists.";
    reconnect();
    return;
  }
  async function loadLists() {
    try {
      const me = await api("me");
      if (!me.id)
        throw Error(
          "Spotify did not return an account ID. Reconnect to continue.",
        );
      const identity = document.createElement("small");
      identity.textContent = "Spotify account · " + (me.display_name || me.id);
      note.before(identity);
      let offset = 0;
      while (box.open && !creating && !writing) {
        const page = await api("me/playlists?limit=50&offset=" + offset);
        if (!box.open || creating || writing || !find(".newList")) return;
        for (const list of page.items) {
          if (list?.owner?.id && list.owner.id === me.id) offer(list);
        }
        if (!page.next || !page.items.length) break;
        offset += page.items.length;
      }
      if (!creating && !writing && find(".newList"))
        note.textContent = options.children.length
          ? "Choose a Spotify playlist you own"
          : "No playlists of your own yet.";
    } catch (e) {
      if (creating || writing || !find(".newList")) return;
      note.textContent = e.message;
      reconnect();
    }
  }
  loadLists();
}

function trackRow(t) {
  const id = t.uri.split(":")[2];
  return `<div class="row song">
    <button class="play" aria-label="Play ${esc(t.name)}">${playIcon}</button>
    <div class="details"><a href="https://open.spotify.com/track/${encodeURIComponent(id)}" target="_blank" rel="noopener">${esc(t.name)} ↗</a><small>${artists(t)}</small></div>
    <button class="plusSong" title="Add to Spotify playlist" aria-label="Add ${esc(t.name)} to playlist">＋</button>
    <label><input type="checkbox" checked aria-label="Include ${esc(t.name)} in playlist"></label>
  </div>`;
}
function enablePlayer(items, m) {
  const controls = [...document.querySelectorAll("#panel .play")];
  const status = $("playStatus");
  let current = -1,
    paused = false;
  function draw() {
    controls.forEach((button, i) => {
      const active = current === i && !paused;
      button.innerHTML = active ? pauseIcon : playIcon;
      button.classList.toggle("playing", active);
      button.setAttribute(
        "aria-label",
        (active ? "Pause " : current === i ? "Resume " : "Play ") +
          items[i].name,
      );
    });
  }
  controls.forEach(
    (button, i) =>
      (button.onclick = async () => {
        const track = items[i];
        const pause = i === current && !paused;
        const resume = i === current && paused;
        const action = pause ? "pause" : "play";
        controls.forEach((b) => (b.disabled = true));
        status.textContent = "Connecting to Spotify…";
        try {
          const response = await fetch(
            "https://api.spotify.com/v1/me/player/" + action,
            {
              method: "PUT",
              headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
              },
              body:
                pause || resume
                  ? undefined
                  : JSON.stringify({ uris: [track.uri] }),
              signal: AbortSignal.timeout(10000),
            },
          );
          if (response.ok) {
            current = i;
            paused = pause;
            status.textContent =
              (pause ? "Paused · " : "Playing on Spotify · ") + track.name;
            draw();
            return;
          }
          const reason =
            {
              401: "Your session expired. Log in to Spotify again.",
              403: "Playback requires Premium and permission to control Spotify.",
              404: "No active device. Start playback in Spotify, then try again.",
              429: "Spotify is busy. Wait a moment before retrying.",
            }[response.status] || "Playback unavailable on this device.";
          status.textContent = reason + " Tap the title to open Spotify.";
          if (response.status === 401 || response.status === 403) {
            const reconnect = document.createElement("button");
            reconnect.textContent = "Reconnect Spotify";
            reconnect.onclick = () => login(m);
            status.append(" ", reconnect);
          }
        } catch {
          status.textContent =
            "Could not reach Spotify. Tap the song title to open it directly.";
        } finally {
          controls.forEach((b) => (b.disabled = false));
        }
      }),
  );
}

async function tracks(m, a) {
  const v = modal(a.name, "<p>Loading tracks…</p>");
  try {
    const all = [];
    let page;
    do {
      page = await api(
        "albums/" + a.id + "/tracks?limit=50&offset=" + all.length,
      );
      all.push(...page.items);
    } while (page.next && page.items.length);
    if (v !== view) return;
    const items = all.filter((t) => t?.uri && t.is_playable !== false);
    modal(
      a.name,
      '<button id="back">← Albums</button><p><a href="https://open.spotify.com/album/' +
        a.id +
        '" target="_blank" rel="noopener">View on Spotify ↗</a></p>' +
        '<small id="playStatus" role="status">Play on your active Spotify Premium device or tap a song title to open Spotify.</small>' +
        items.map(trackRow).join("") +
        '<div class="bottom"><button id="chooseList" class="row">＋ Add selection to Spotify playlist</button><button id="create" class="action">Create private playlist</button></div>',
    );
    $("back").onclick = () => openFilm(m);
    enablePlayer(items, m);
    document
      .querySelectorAll("#panel .plusSong")
      .forEach(
        (b, i) =>
          (b.onclick = () => spotifyPicker(m, [items[i].uri], items[i].name)),
      );
    $("chooseList").onclick = () => {
      const uris = items.filter((_, i) => checks[i].checked).map((t) => t.uri);
      spotifyPicker(m, uris, uris.length + " selected");
    };
    const checks = [...document.querySelectorAll("#panel input")];
    function update() {
      const count = checks.filter((c) => c.checked).length;
      $("chooseList").disabled = $("create").disabled = !count;
      $("create").textContent = count
        ? "Create private playlist · " + count
        : "No tracks selected";
    }
    checks.forEach((c) => (c.onchange = update));
    update();
    $("create").onclick = () =>
      publish(
        m,
        items.filter((_, i) => checks[i].checked).map((t) => t.uri),
      );
  } catch (e) {
    if (v === view) modal(a.name, "<p>" + esc(e.message) + "</p>");
  }
}
async function publish(m, uris) {
  if (busy || !uris.length) return;
  if (
    !JSON.parse(session.auth || "{}").scope?.includes("playlist-read-private")
  )
    return spotifyPicker(m, uris, m.title);
  busy = true;
  $("close").disabled = true;
  modal("Creating playlist…", "<p>Keep this tab open.</p>");
  let link = "";
  try {
    const p = await api("me/playlists", {
      name:
        m.title.slice(0, 75) +
        (m.year ? " (" + m.year + ")" : "") +
        " • Soundtrack",
      public: false,
      description: "Created with Soundtrackify",
    });
    link =
      '<a class="action" target="_blank" rel="noopener" href="https://open.spotify.com/playlist/' +
      p.id +
      '">Open in Spotify ↗</a>';
    const result = await syncPlaylist(api, p.id, uris, {
      fresh: true,
      progress: (msg) => ($("panel").querySelector("p").textContent = msg),
    });
    modal(
      "Verified on Spotify",
      "<p>" + result.added + " saved to your private playlist.</p>" + link,
    );
  } catch (e) {
    modal(
      "Save interrupted",
      "<p>" +
        esc(e.message) +
        " Check your Spotify library before retrying to avoid duplicates.</p>" +
        link,
    );
  } finally {
    busy = false;
    $("close").disabled = false;
  }
}
init();
