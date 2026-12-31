/* Anonymous visit counts for the FN Squad site, sent to Umami. Only the owner can sign in to see them.
   No cookies, no names, nothing typed is sent. The site ID comes from "statsWebsiteId" in content/reference.json;
   it is a public address for the counts, not a password. The privacy notice (privacy() in build.py) lists
   everything sent from here, so change both together. */
(() => {
  const SITE = "__STATS_WEBSITE_ID__";
  const ENDPOINT = "https://gateway.umami.is/api/send";
  const HOST = "fnsquadofficial.github.io"; // previews and copies of the site are not counted
  const KEY = "fn-stats";
  /* Looking for help must stay private: nothing clicked in these sections, or on these sites, is counted. */
  const PRIVATE = "#safety, #report, #support, #age, [data-private]";
  const PRIVATE_SITES = ["befrienders.org.my", "malaysia.gov.my", "pdp.gov.my", "mcmc.gov.my"];
  const page = location.pathname;

  function optedOut() {
    try {
      return localStorage.getItem(KEY) === "off";
    } catch {
      return false;
    }
  }
  /* Global Privacy Control and Do Not Track are browser settings that ask sites not to track. */
  const browserSaysNo = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";

  let session;
  let stopped = false;
  async function send(name, data) {
    if (stopped || browserSaysNo || location.hostname !== HOST || optedOut()) return;
    let referrer = "";
    try {
      const from = new URL(document.referrer);
      referrer = from.origin === location.origin ? from.pathname : from.origin;
    } catch {
      // Opened directly, or from an app that doesn't say where the visitor came from.
    }
    const payload = {
      website: SITE, hostname: HOST, url: page, title: document.title, referrer,
      language: navigator.language, screen: `${screen.width}x${screen.height}`, name, data,
    };
    const headers = { "Content-Type": "application/json", "x-umami-website-id": SITE, "x-umami-hostname": HOST };
    if (session) headers["x-umami-cache"] = session;
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
        headers, body: JSON.stringify({ type: "event", payload }),
      });
      const reply = await response.json();
      session = reply.cache || session;
      stopped = Boolean(reply.disabled);
    } catch {
      // Blocked or offline. The site works the same without counts.
    }
  }

  /* FN Wrapped reports its own actions through this. */
  window.fnStats = send;
  send();

  document.addEventListener("click", event => {
    const target = event.target.closest("a[href], button");
    if (!target || target.closest(PRIVATE)) return;
    if (target.matches("a")) {
      const url = new URL(target.href, location.href);
      if (!/^https?:$/.test(url.protocol) || url.origin === location.origin) return;
      const site = url.hostname.replace(/^www\./, "");
      if (PRIVATE_SITES.some(name => site === name || site.endsWith(`.${name}`))) return;
      const story = target.closest(".story");
      const label = target.getAttribute("aria-label") || target.textContent;
      send("link-out", { site, link: label.trim().replace(/\s+/g, " ").slice(0, 80), page, ...(story && { story: story.id }) });
    } else if (target.dataset.filter) {
      send("news-topic", { topic: target.dataset.filter });
    } else if (target.id === "theme-button") {
      send("theme", { to: document.documentElement.dataset.theme });
    } else if (target.dataset.copy) {
      send("copy-address", { page });
    }
  });

  document.addEventListener("toggle", event => {
    const item = event.target;
    if (!item.matches("details[open]") || item.closest(PRIVATE)) return;
    send("question-open", { question: item.querySelector("summary").textContent.trim().slice(0, 80) });
  }, true);

  const search = document.querySelector("#news-search");
  if (search) search.addEventListener("change", () => search.value.trim() && send("news-search"));

  /* How long the page was open and how far it was read, sent once, the first time the visitor leaves it. */
  let deepest = 0;
  function measure() {
    const height = document.documentElement.scrollHeight;
    deepest = Math.max(deepest, Math.min(100, Math.round((scrollY + innerHeight) / height * 100)));
  }
  let waiting = false;
  addEventListener("scroll", () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      measure();
    });
  }, { passive: true });

  let opened = document.visibilityState === "visible" ? performance.now() : undefined;
  let left = false;
  function leave() {
    if (left || opened === undefined) return;
    left = true;
    measure();
    const seconds = (performance.now() - opened) / 1000;
    const time = [[10, "under 10 s"], [30, "10 to 30 s"], [60, "30 to 60 s"], [180, "1 to 3 min"], [600, "3 to 10 min"]]
      .find(([limit]) => seconds < limit)?.[1] ?? "over 10 min";
    /* FN Wrapped doesn't scroll. It says which slide was open instead. */
    const where = window.fnStatsPlace ? { slide: window.fnStatsPlace() } : { read: `${Math.ceil(deepest / 25) * 25}%` };
    send("leave", { page, time, ...where });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") leave();
    else opened ??= performance.now();
  });
  addEventListener("pagehide", leave);

  /* The switch on the privacy page. It works even when the browser setting already says no. */
  const toggle = document.querySelector("#stats-toggle");
  if (toggle) {
    const status = document.querySelector("#stats-status");
    const show = () => {
      const off = optedOut();
      toggle.textContent = off ? "Count my visits again" : "Don’t count my visits";
      status.textContent = off ? "Your visits from this browser are not counted."
        : browserSaysNo ? "Your browser asks sites not to track, so your visits are not counted."
          : "Your visits from this browser are counted anonymously.";
    };
    toggle.addEventListener("click", () => {
      try {
        if (optedOut()) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, "off");
        show();
      } catch {
        status.textContent = "Your browser blocks saved settings, so this choice can’t be kept.";
      }
    });
    show();
    toggle.hidden = false;
  }
})();
