"use strict";
(() => {
  const audio = $("audio"),
    dock = $("dock"),
    files = $("musicFiles"),
    slider = $("position");
  const queue = [
    {
      title: "Solar Drift",
      subtitle: "Original · Cinematic",
      url: "/solar.mp3",
    },
    { title: "After Hours", subtitle: "Original · Jazz", url: "/hours.mp3" },
  ];
  let current = -1,
    objectUrl,
    revision = 0;
  function time(t) {
    const n = Math.floor(t || 0);
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  }
  function sync() {
    const playing = !audio.paused;
    $("toggleAudio").innerHTML = playing ? pauseIcon : playIcon;
    $("toggleAudio").setAttribute("aria-label", playing ? "Pause" : "Play");
    queue.forEach((track, i) => {
      const active = i === current && playing;
      track.button.classList.toggle("listening", active);
      track.button.setAttribute(
        "aria-label",
        (active ? "Pause " : "Play ") + track.title,
      );
      track.button.firstChild.innerHTML = active ? pauseIcon : playIcon;
    });
  }
  function updateTime() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    slider.disabled = !duration;
    slider.max = duration || 1;
    slider.value = audio.currentTime || 0;
    $("elapsed").textContent = time(audio.currentTime);
    $("duration").textContent = time(duration);
  }
  function clearSource() {
    revision++;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
  async function start() {
    const id = ++revision;
    $("nowStatus").textContent = queue[current].subtitle;
    try {
      await audio.play();
    } catch (e) {
      if (id === revision && e.name !== "AbortError")
        $("nowStatus").textContent =
          e.name === "NotAllowedError"
            ? "Tap Play to continue"
            : "Can’t play this file. Try another song.";
    }
  }
  function select(index, sequence = null) {
    order = sequence;
    clearSource();
    current = index;
    const song = queue[index];
    $("nowTitle").textContent = song.title;
    dock.hidden = false;
    document.body.classList.add("has-player");
    audio.src = song.url || (objectUrl = URL.createObjectURL(song.file));
    updateTime();
    start();
  }
  function toggle() {
    if (audio.paused) start();
    else audio.pause();
  }
  function add(song, i) {
    const button = document.createElement("button");
    button.className = "songTile";
    button.innerHTML =
      "<span></span><div><b>" +
      esc(song.title) +
      "</b><small>" +
      esc(song.subtitle) +
      "</small></div>";
    button.onclick = () => (current === i ? toggle() : select(i));
    song.button = button;
    const wrap = document.createElement("div");
    wrap.className = "tileWrap";
    const plus = document.createElement("button");
    plus.className = "plusSong";
    plus.textContent = "＋";
    plus.title = "Add to device playlist";
    plus.setAttribute(
      "aria-label",
      "Add " + song.title + " to device playlist",
    );
    plus.onclick = () => playlists(song);
    wrap.append(button, plus);
    $("songs").append(wrap);
  }
  queue.forEach(add);
  $("addFiles").onclick = () => files.click();
  files.onchange = () => {
    const first = queue.length;
    for (const file of files.files) {
      const song = {
        file,
        title: file.name.replace(/\.[^.]+$/, "") || file.name,
        subtitle: "On this device",
      };
      add(song, queue.length);
      queue.push(song);
    }
    files.value = "";
    if (queue.length > first) {
      sync();
      select(first);
    }
  };
  let order = null;
  function step(direction, auto = false) {
    const ids = order || queue.map((_, i) => i);
    const next = ids.indexOf(current) + direction;
    if (auto && next === ids.length) return sync();
    select(ids[(next + ids.length) % ids.length], order);
  }
  const identity = (s) =>
    s.file
      ? JSON.stringify([s.file.name, s.file.size, s.file.lastModified])
      : s.url;
  async function storage(mode, operation) {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("Soundtrackify", 1);
      req.onupgradeneeded = () =>
        req.result.createObjectStore("lists", { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("lists", mode);
        const result = operation(tx.objectStore("lists"));
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  function saveList(list) {
    return storage("readwrite", (store) =>
      list.tracks.length ? store.put(list) : store.delete(list.id),
    );
  }
  function storageError() {
    modal(
      "Couldn’t save playlists",
      "<p>Check available storage and browser permissions on this device.</p>",
    );
  }
  async function playlists(song) {
    const v = modal(
      song ? "Add to device playlist" : "My device playlists",
      "<p>Loading…</p>",
    );
    try {
      const lists = await storage("readonly", (store) => store.getAll());
      if (v !== view || !dialog.open) return;
      const intro = song
        ? "<p>" +
          esc(song.title) +
          '</p><button id="newLocal" class="row">＋ New playlist</button>'
        : "";
      modal(
        song ? "Add to device playlist" : "My device playlists",
        intro +
          "<small>Saved in this browser only. Adding a device song stores a local copy.</small>" +
          (!lists.length && !song
            ? "<p>Tap ＋ beside a song to start your first playlist.</p>"
            : "") +
          lists
            .map((list) => {
              const exists =
                song && list.tracks.some((t) => identity(t) === identity(song));
              return (
                '<button class="row localList" ' +
                (exists ? "disabled" : "") +
                "><span>" +
                esc(list.name) +
                "<small>" +
                (exists
                  ? "✓ Already added"
                  : list.tracks.length +
                    (list.tracks.length === 1 ? " song" : " songs")) +
                "</small></span></button>"
              );
            })
            .join(""),
      );
      let saving = false;
      async function addTo(list) {
        if (saving) return;
        saving = true;
        const { title, subtitle, file, url } = song;
        list.tracks.push({ title, subtitle, file, url });
        const id = view;
        try {
          await saveList(list);
          if (id !== view || !dialog.open) return;
          modal(
            "Saved on this device",
            "<p>" +
              esc(title) +
              " · " +
              esc(list.name) +
              '</p><button class="action" id="showList">View playlist</button>',
          );
          $("showList").onclick = () => openList(list);
        } catch {
          storageError();
        }
      }
      document
        .querySelectorAll(".localList")
        .forEach(
          (b, i) =>
            (b.onclick = () => (song ? addTo(lists[i]) : openList(lists[i]))),
        );
      if (song)
        $("newLocal").onclick = () => {
          modal(
            "New playlist",
            '<input id="deviceName" class="listName" maxlength="80" placeholder="Playlist name" aria-label="Playlist name"><button class="action" id="saveDevice" disabled>Create and add</button><small id="listMessage"></small>',
          );
          const field = $("deviceName");
          field.focus();
          field.oninput = () => {
            const duplicate = lists.some(
              (l) => l.name.toLowerCase() === field.value.trim().toLowerCase(),
            );
            $("listMessage").textContent = duplicate
              ? "That name is already taken."
              : "";
            $("saveDevice").disabled = duplicate || !field.value.trim();
          };
          field.onkeydown = (e) => {
            if (e.key === "Enter") $("saveDevice").click();
          };
          $("saveDevice").onclick = () =>
            addTo({
              id: crypto.randomUUID(),
              name: field.value.trim(),
              tracks: [],
            });
        };
    } catch {
      storageError();
    }
  }
  function openList(list) {
    modal(
      list.name,
      '<button class="row" id="allLists">← My device playlists</button><button id="playAll" class="action">▶ Play all</button>' +
        list.tracks
          .map(
            (t) =>
              '<div class="listEntry"><button class="row">' +
              playIcon +
              "<span>" +
              esc(t.title) +
              '</span></button><button aria-label="Remove ' +
              esc(t.title) +
              '">✕</button></div>',
          )
          .join(""),
    );
    $("allLists").onclick = () => playlists();
    function playFrom(i) {
      const ids = list.tracks.map((t) => {
        let index = queue.findIndex((q) => identity(q) === identity(t));
        if (index < 0) {
          index = queue.length;
          const item = { ...t };
          queue.push(item);
          add(item, index);
        }
        return index;
      });
      dialog.close();
      select(ids[i], ids);
    }
    $("playAll").onclick = () => playFrom(0);
    document.querySelectorAll(".listEntry").forEach((row, i) => {
      row.firstChild.onclick = () => playFrom(i);
      row.lastChild.onclick = async () => {
        if (
          !confirm(
            list.tracks.length === 1
              ? "Remove the last song and delete this playlist?"
              : "Remove this song from the playlist?",
          )
        )
          return;
        list.tracks.splice(i, 1);
        try {
          await saveList(list);
          if (list.tracks.length) openList(list);
          else playlists();
        } catch {
          storageError();
        }
      };
    });
  }
  $("myLists").onclick = () => playlists();
  $("previousSong").onclick = () => step(-1);
  $("nextSong").onclick = () => step(1);
  $("toggleAudio").onclick = toggle;
  $("stopAudio").onclick = () => {
    clearSource();
    current = -1;
    dock.hidden = true;
    document.body.classList.remove("has-player");
    sync();
  };
  slider.oninput = () => (audio.currentTime = Number(slider.value));
  audio.onended = () => {
    step(1, true);
  };
  audio.onplay = audio.onpause = sync;
  audio.ontimeupdate = audio.ondurationchange = updateTime;
  sync();
})();
