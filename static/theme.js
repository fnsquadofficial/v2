(() => {
  const root = document.documentElement;
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const key = "fn-theme";
  let preference;

  try {
    preference = localStorage.getItem(key);
  } catch {
    preference = null;
  }

  function setTheme(theme) {
    root.dataset.theme = theme;
    const dark = theme === "dark";
    const color = dark ? "#111214" : "#f4f5f1";
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.content = color;
    }
    const button = document.querySelector("#theme-button");
    if (button) button.setAttribute("aria-label", dark ? "Use light theme" : "Use dark theme");
  }

  const systemChoice = () => systemTheme.matches ? "dark" : "light";

  root.classList.add("js");

  // The seasonal homepage card (homeCard in content/reference.json) shows itself between two dates in Malaysian time.
  // The build fills these in. Deciding here, before the page is drawn, means nothing jumps when the card appears.
  const now = Date.now();
  if (now >= Date.parse("__HOME_CARD_FROM__") && now < Date.parse("__HOME_CARD_END__")) root.classList.add("show-home-card");
  // Until FN Wrapped launches (wrappedLaunch), the homepage shows the launch time and teaser. app.js switches it over.
  if (now < Date.parse("__WRAPPED_LAUNCH__")) root.classList.add("before-wrapped");
  // The launch card's second video (nextVideo) replaces the first once it is public.
  if (now >= Date.parse("__NEXT_VIDEO__")) root.classList.add("next-video");

  // FN Grand Prix stays off the homepage until its release (gameLaunch). A page left open shows it on time too.
  const wait = Date.parse("__GAME_LAUNCH__") - now;
  if (wait <= 0) root.classList.add("show-game");
  else if (wait < 864e5) setTimeout(() => root.classList.add("show-game"), wait);

  setTheme(preference === "dark" || preference === "light" ? preference : systemChoice());
  systemTheme.addEventListener("change", () => {
    if (preference !== "dark" && preference !== "light") setTheme(systemChoice());
  });

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#theme-button");
    if (!button) return;
    setTheme(root.dataset.theme);
    button.hidden = false;
    button.addEventListener("click", () => {
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(key, preference);
      } catch {
        // The current page can still apply the requested appearance.
      }
      setTheme(preference);
    });
  });
})();
