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
  function select(index) {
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
    $("songs").append(button);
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
  $("previousSong").onclick = () =>
    select((current + queue.length - 1) % queue.length);
  $("nextSong").onclick = () => select((current + 1) % queue.length);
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
    if (current + 1 < queue.length) select(current + 1);
    else sync();
  };
  audio.onplay = audio.onpause = sync;
  audio.ontimeupdate = audio.ondurationchange = updateTime;
  sync();
})();
