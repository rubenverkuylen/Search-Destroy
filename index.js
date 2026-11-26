const AUDIO_DIR = "assets/audio/";
const EXTENSIONS = /\.(mp3|wav)$/i;

const listEl = document.getElementById("tracks");
const audio = document.getElementById("audio");
const seek = document.getElementById("seek");
const timeEl = document.getElementById("time");

let tracks = []; // [{ title, src }] – order is fixed once loaded
let current = -1;
let seeking = false;

/* ---------- Load the audio folder (async) ---------- */
async function loadTracks() {
  // Reads the folder's directory listing (works on a local server,
  // e.g. `python3 -m http.server`, which lists the folder's files).
  const res = await fetch(AUDIO_DIR);
  if (!res.ok) throw new Error(`Could not read "${AUDIO_DIR}" (${res.status})`);

  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, "text/html");

  const files = [...doc.querySelectorAll("a")]
    .map((a) => a.getAttribute("href") || "")
    .map((href) => decodeURIComponent(href.split("?")[0].split("/").pop()))
    .filter((name) => EXTENSIONS.test(name));

  const unique = [...new Set(files)].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
  );

  return unique.map((name) => {
    const base = name.replace(EXTENSIONS, "");
    const dash = base.indexOf("—");

    return {
      title: dash === -1 ? base : base.slice(0, dash).trim(),
      student: dash === -1 ? "" : base.slice(dash + 1).trim(),
      src: AUDIO_DIR + encodeURIComponent(name),
    };
  });
}
/* ---------- Read a track's length without playing it ---------- */
function getDuration(src) {
  return new Promise((resolve) => {
    const a = new Audio();
    a.preload = "metadata";
    a.addEventListener("loadedmetadata", () => resolve(a.duration), {
      once: true,
    });
    a.addEventListener("error", () => resolve(NaN), { once: true });
    a.src = src;
  });
}

/* ---------- Build the track list ---------- */
function renderTracks() {
  listEl.innerHTML = "";
  tracks.forEach((track, i) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "track";

    const label = document.createElement("span");
    label.append(track.title);

    if (track.student) {
      const em = document.createElement("em");
      em.textContent = track.student;
      label.append(" — ", em);
    }

    const time = document.createElement("time");
    btn.append(label, time);

    // Fill in the length once the file's metadata has loaded
    getDuration(track.src).then((d) => {
      if (!isFinite(d)) return;
      time.textContent = fmt(d);
      time.dateTime = `PT${Math.round(d)}S`; // machine-readable, e.g. PT62S
    });

    btn.addEventListener("click", () => play(i));
    li.appendChild(btn);
    listEl.appendChild(li);
  });
}

function rotateTracks(delay = 20, max = 3) {
  void listEl.offsetHeight; // commit the current state so the change animates

  [...listEl.querySelectorAll(".track")].reverse().forEach((el, i) => {
    const deg = (Math.random() * 2 - 1) * max;
    el.style.setProperty("--rotate", `${deg.toFixed(1)}deg`);
    el.style.setProperty("--delay", `${Math.min(delay * i, 800)}ms`);
  });
}

function showStatus(message) {
  listEl.innerHTML = "";
  const li = document.createElement("li");
  li.className = "status";
  li.textContent = message;
  listEl.appendChild(li);
}

/* ---------- Playback ---------- */
function play(index) {
  current = (index + tracks.length) % tracks.length; // wraps → endless loop
  audio.src = tracks[current].src;
  audio.play().catch(() => {}); // autoplay may be blocked until first click

  [...listEl.querySelectorAll(".track")].forEach((b, i) =>
    b.classList.toggle("active", i === current),
  );
  rotateTracks();
}

// When a track ends, go straight to the next line (and back to the first at the end)
audio.addEventListener("ended", () => play(current + 1));

/* ---------- Seek bar + time ---------- */
function fmt(t) {
  if (!isFinite(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

function updateTime() {
  timeEl.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
}

audio.addEventListener("timeupdate", () => {
  if (!seeking && audio.duration) {
    seek.value = (audio.currentTime / audio.duration) * 100;
  }
  updateTime();
});
audio.addEventListener("loadedmetadata", updateTime);

seek.addEventListener("input", () => {
  seeking = true;
  if (audio.duration) {
    audio.currentTime = (seek.value / 100) * audio.duration;
  }
  updateTime();
});
seek.addEventListener("change", () => {
  seeking = false;
});

// The player never pauses: if something interrupts it, resume.
audio.addEventListener("pause", () => {
  if (!audio.ended && current !== -1) audio.play().catch(() => {});
});

/* ---------- Init ---------- */
(async function init() {
  try {
    tracks = await loadTracks();
  } catch (err) {
    showStatus(
      "Couldn't load the audio folder. Run this site from a local server (see README).",
    );
    console.error(err);
    return;
  }

  if (!tracks.length) {
    showStatus('No .mp3 or .wav files found in the "audio" folder.');
    return;
  }

  renderTracks();

  // Prepare the first track; browsers only allow sound after a user gesture,
  // so try to start now and otherwise start on the first click/key press.
  play(0);
  const startOnGesture = () => {
    if (audio.paused) audio.play().catch(() => {});
    window.removeEventListener("pointerdown", startOnGesture);
    window.removeEventListener("keydown", startOnGesture);
  };
  window.addEventListener("pointerdown", startOnGesture);
  window.addEventListener("keydown", startOnGesture);
})();
