const navigation = document.querySelector("#navigation");
const menu = document.querySelector("#menu-button");
const compactViewport = matchMedia("(max-width: 820px)");

function toggleMenu(open, returnFocus = false) {
  navigation.dataset.open = String(open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  if (returnFocus) menu.focus();
}

if (menu && navigation) {
  function syncMenu() {
    toggleMenu(false);
    menu.hidden = !compactViewport.matches;
  }
  syncMenu();
  compactViewport.addEventListener("change", syncMenu);
  menu.addEventListener("click", () => toggleMenu(navigation.dataset.open !== "true"));
  navigation.addEventListener("click", event => {
    if (compactViewport.matches && event.target.closest("a")) toggleMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && navigation.dataset.open === "true") toggleMenu(false, true);
  });
  document.addEventListener("click", event => {
    if (navigation.dataset.open === "true" && !event.target.closest(".header")) toggleMenu(false);
  });
}

for (const button of document.querySelectorAll("[data-copy]")) {
  if (!navigator.clipboard) continue;
  button.hidden = false;
  const status = button.closest(".notice").querySelector(".status-copy");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = button.closest("#share") ? "Link copied." : "Address copied.";
    } catch {
      status.textContent = "Select the address and copy it manually.";
    }
  });
}

const controls = document.querySelector("#news-controls");
if (controls) {
  const filters = [...controls.querySelectorAll("[data-filter]")];
  const search = controls.querySelector("#news-search");
  const count = controls.querySelector("#story-count");
  const empty = document.querySelector("#no-stories");
  const stories = [...document.querySelectorAll(".story")].map(card => {
    const topics = card.dataset.topics.split(" ");
    const content = card.textContent.toLocaleLowerCase();
    return { card, topics, content };
  });
  // Show a dozen stories at a time. styles.css hides the rest from the first paint, so nothing jumps.
  const batch = 12;
  const more = document.querySelector("#more-stories");
  let shown = batch;
  let topic = "all";

  function filterStories() {
    const terms = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const { card, topics, content } of stories) {
      const visible = (topic === "all" || topics.includes(topic)) && terms.every(term => content.includes(term));
      if (visible) matches += 1;
      card.hidden = !visible || matches > shown;
    }
    more.hidden = matches <= shown;
    count.textContent = `${matches} ${matches === 1 ? "story" : "stories"}`;
    empty.hidden = matches !== 0;
  }

  function selectTopic(nextTopic) {
    topic = nextTopic;
    shown = batch;
    for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === topic));
    filterStories();
  }

  for (const button of filters) {
    button.addEventListener("click", () => selectTopic(button.dataset.filter));
  }
  search.addEventListener("input", () => {
    shown = batch;
    filterStories();
  });
  more.addEventListener("click", () => {
    const next = stories.filter(({ card }) => !card.hidden).length;
    shown += batch;
    filterStories();
    // Carry on from the first new story, for keyboards and screen readers.
    stories.filter(({ card }) => !card.hidden)[next]?.card.querySelector("h3 a").focus({ preventScroll: true });
  });
  document.querySelector("#clear-news").addEventListener("click", () => {
    search.value = "";
    selectTopic("all");
    search.focus();
  });

  // Older links point at a story inside the feed (/freakynews/#story-id), so make sure that one is showing.
  function openLinked() {
    const place = stories.findIndex(({ card }) => `#${card.id}` === location.hash);
    if (place < 0) return;
    search.value = "";
    selectTopic("all");
    shown = Math.max(shown, place + 1);
    filterStories();
    stories[place].card.scrollIntoView();
  }
  addEventListener("hashchange", openLinked);

  filterStories();
  document.querySelector("#stories").dataset.ready = "";
  controls.hidden = false;
  openLinked();
}

/* The install page shows the steps for the visitor's device first, and offers one button where the browser supports it. */
const devices = document.querySelector("#device-controls");
if (devices) {
  const chips = [...devices.querySelectorAll("[data-device]")];
  const guides = [...document.querySelectorAll("[data-device-steps]")];

  function showDevice(name) {
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.device === name));
    for (const guide of guides) guide.hidden = name !== "all" && guide.dataset.deviceSteps !== name;
  }

  function thisDevice() {
    const agent = navigator.userAgent;
    // iPads say they are Macs, but no Mac has a touchscreen.
    if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "iphone";
    if (/Android/.test(agent)) return "android";
    if (/Macintosh/.test(agent)) return "mac";
    return /Windows|CrOS/.test(agent) ? "windows" : "all";
  }

  function followLink() {
    const target = guides.find(guide => `#${guide.id}` === location.hash);
    if (!target) return false;
    showDevice(target.id);
    target.scrollIntoView();
    return true;
  }

  for (const chip of chips) chip.addEventListener("click", () => showDevice(chip.dataset.device));
  addEventListener("hashchange", followLink);
  devices.hidden = false;
  if (!followLink()) showDevice(thisDevice());

  // Browsers inside social apps often can't install websites, so say that before the steps.
  if (/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance/i.test(navigator.userAgent)) {
    document.querySelector("#steps").before(document.querySelector("#other-apps"));
  }

  const offer = document.querySelector("#install-now");
  const button = offer.querySelector("#install-button");
  function installed(title, text) {
    offer.querySelector("h2").textContent = title;
    offer.querySelector("#install-now-text").textContent = text;
    offer.querySelector("[role=status]").textContent = "";
    button.hidden = true;
    offer.hidden = false;
  }

  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
    installed("You’re using the web app", "FN Squad is already installed on this device. Nothing else to do.");
  }
  // Chrome, Edge and Samsung's browser send this when the site can be installed. Safari and Firefox never do.
  let prompt;
  addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
    offer.hidden = false;
  });
  button.addEventListener("click", async () => {
    if (!prompt) return;
    const asked = prompt;
    prompt = undefined; // each offer can be used once
    asked.prompt();
    const { outcome } = await asked.userChoice;
    if (outcome === "dismissed") {
      button.hidden = true;
      offer.querySelector("[role=status]").textContent = "Not installed. Follow the steps below whenever you’re ready.";
    }
  });
  addEventListener("appinstalled", () => installed("FN Squad is installed", "Look for the FN icon with your other apps."));
}

/* Count down to the FN Wrapped launch. Then the homepage switches over without a reload, and the launch page opens
   FN Wrapped. The time comes from the page itself, so an older cached theme.js can't bounce people between the two. */
const countdowns = document.querySelectorAll("[data-countdown]");
if (countdowns.length) {
  const launch = Date.parse(countdowns[0].dataset.countdown);
  let timer;
  const tick = () => {
    clearTimeout(timer);
    const left = launch - Date.now();
    if (Date.now() >= Date.parse(countdowns[0].dataset.nextVideo)) document.documentElement.classList.add("next-video");
    if (left <= 0) {
      document.documentElement.classList.remove("before-wrapped");
      const open = document.querySelector("#open-wrapped");
      if (open) location.replace(open.href);
      return;
    }
    const minutes = Math.ceil(left / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor(minutes / 60) % 24;
    const text = days ? `${days}d ${hours}h ${minutes % 60}m` : hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
    for (const countdown of countdowns) countdown.textContent = text;
    timer = setTimeout(tick, left % 60000 || 60000);
  };
  tick();
  // Phones pause timers in the background, so catch up when the page is opened again.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
}

/* Search on /sitemap/. The index is downloaded on the first keystroke, and the words typed never leave the browser. */
const finder = document.querySelector("#site-search");
if (finder) {
  const query = finder.querySelector("#site-query");
  const list = finder.querySelector("#site-results");
  const status = finder.querySelector("#site-count");
  const fold = text => text.toLocaleLowerCase().replace(/[’‘]/g, "'");
  const most = 20;
  let index;

  async function load() {
    const response = await fetch(new URL("../search.json", location.href));
    if (!response.ok) throw new Error(response.status);
    let entries = await response.json();
    // Until the game is out (gameLaunch), search leaves out the sentences that name it.
    if (!document.documentElement.classList.contains("show-game")) {
      entries = entries.filter(([title]) => !title.includes("FN Grand Prix"))
        .map(([title, place, url, text]) => [title, place, url, text.replace(/[^.!?]*FN Grand Prix[^.!?]*[.!?]\s*/g, "")]);
    }
    return entries.map(([title, place, url, text]) => ({ title, place, url, text, inTitle: fold(title), all: fold(`${title} ${place} ${text}`) }));
  }

  /* The words around the first match, so people can tell why a result is there. */
  function snippet(text, word) {
    const at = Math.max(0, fold(text).indexOf(word));
    const from = at < 50 ? 0 : text.lastIndexOf(" ", at - 30) + 1;
    return (from ? "… " : "") + text.slice(from, from + 130).trim() + (text.length > from + 130 ? " …" : "");
  }

  async function find() {
    const words = fold(query.value).trim().split(/\s+/).filter(Boolean);
    if (words.join("").length < 2) {
      list.replaceChildren();
      status.textContent = "";
      return;
    }
    try {
      index ??= load();
      const entries = await index;
      if (words.join(" ") !== fold(query.value).trim().split(/\s+/).join(" ")) return; // typed on while loading
      const score = entry => words.filter(word => entry.inTitle.includes(word)).length * 2 + (entry.place === "Page");
      const found = entries.filter(entry => words.every(word => entry.all.includes(word))).sort((a, b) => score(b) - score(a));
      status.textContent = !found.length ? "No results. Try fewer or different words."
        : found.length > most ? `Showing ${most} of ${found.length} results` : `${found.length} ${found.length === 1 ? "result" : "results"}`;
      list.replaceChildren(...found.slice(0, most).map(({ title, place, url, text }) => {
        const item = document.createElement("li");
        const anchor = document.createElement("a");
        const name = document.createElement("strong");
        const detail = document.createElement("small");
        anchor.href = url;
        name.textContent = title;
        detail.textContent = `${place} · ${snippet(text, words[0])}`;
        anchor.append(name, detail);
        if (url.endsWith("#bm")) anchor.lang = "ms-MY";
        item.append(anchor);
        return item;
      }));
    } catch {
      index = undefined;
      status.textContent = "Search couldn’t load. Check your connection, or use the list below.";
    }
  }
  query.addEventListener("input", find);
  finder.hidden = false;
  if (query.value) find(); // kept by the browser when coming back from a result
  if (location.hash === "#search") query.focus({ preventScroll: true });
}
