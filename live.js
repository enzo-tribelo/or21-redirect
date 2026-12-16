(function () {
  if (!window.fetch) return;

  function getText(url) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { return res.ok ? res.text() : ""; })
      .then(function (text) { clearTimeout(timer); return text; })
      .catch(function () { clearTimeout(timer); return ""; });
  }

  function usable(raw) {
    var t = String(raw || "").replace(/\s+/g, " ").trim();
    if (!t || t.length > 180 || /[<>]/.test(t)) return "";
    var low = t.toLowerCase();
    if (low.indexOf("error") !== -1 || low.indexOf("not found") !== -1 || low.indexOf("does not exist") !== -1 || low.indexOf("offline") !== -1 || low.indexOf("missing") !== -1 || low.indexOf("invalid") !== -1) return "";
    return t;
  }

  function showText(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    if (!value) { el.hidden = true; el.textContent = ""; return; }
    el.textContent = value;
    el.hidden = false;
  }

  var badge = document.getElementById("live-badge");
  var offline = document.getElementById("twitch-offline");
  var cta = document.getElementById("twitch-cta");
  Promise.all([
    getText("https://decapi.me/twitch/uptime/olly21r"),
    getText("https://decapi.me/twitch/title/olly21r"),
    getText("https://decapi.me/twitch/game/olly21r")
  ]).then(function (parts) {
    var uptime = String(parts[0] || "").trim().toLowerCase();
    var title = usable(parts[1]);
    var game = usable(parts[2]);
    var live = uptime && uptime.indexOf("<") === -1 && uptime.indexOf("offline") === -1 && uptime.indexOf("error") === -1 && /[0-9]/.test(uptime);
    var isOffline = uptime.indexOf("offline") !== -1;
    if (!live && !isOffline) return;
    if (live && badge) badge.hidden = false;
    if (isOffline && offline) offline.hidden = false;
    showText("twitch-title", title);
    showText("twitch-game", game);
    if (cta) cta.textContent = live ? "Watch on Twitch" : "Follow on Twitch";
  }).catch(function () {});

  var strip = document.getElementById("match-strip");
  if (!strip) return;
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function todayLondon() {
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function parseMatches(yaml) {
    var items = [];
    var cur = null;
    String(yaml || "").split(/\r?\n/).forEach(function (line) {
      if (line.indexOf("  - ") === 0) {
        if (cur) items.push(cur);
        cur = {};
        var rest = line.slice(4);
        var c = rest.indexOf(":");
        if (c > 0) cur[rest.slice(0, c).trim()] = rest.slice(c + 1).trim();
      } else if (cur && line.indexOf("    ") === 0) {
        var t = line.trim();
        var c2 = t.indexOf(":");
        if (c2 > 0) cur[t.slice(0, c2).trim()] = t.slice(c2 + 1).trim();
      }
    });
    if (cur) items.push(cur);
    return items;
  }
  function clean(value) { return String(value || "").replace(/^['"]|['"]$/g, "").trim(); }
  function scoreParts(score) {
    var m = /^(\d{1,2})\s*[-–]\s*(\d{1,2})$/.exec(clean(score));
    return m ? [m[1], m[2]] : null;
  }
  function validName(value) {
    var name = clean(value);
    return name.length > 1 && name.length < 80 ? name : "";
  }

  getText("https://raw.githubusercontent.com/enzo-tribelo/olly-football/main/src/content/matches/matches.yaml").then(function (yaml) {
    if (!yaml || (yaml.indexOf("matches:") !== 0 && yaml.indexOf("\nmatches:") === -1)) return;
    var today = todayLondon();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return;
    var next = null;
    var latest = null;
    parseMatches(yaml).forEach(function (raw) {
      var date = clean(raw.date);
      var team = validName(raw.team);
      var opponent = validName(raw.opponent);
      var venue = clean(raw.venue).toLowerCase();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !team || !opponent) return;
      if (venue !== "home" && venue !== "away") return;
      var parts = scoreParts(raw.score);
      var entry = { date: date, team: team, opponent: opponent, venue: venue, parts: parts };
      if (date > today) {
        if (!next || date < next.date) next = entry;
      } else if (parts && (!latest || date > latest.date)) {
        latest = entry;
      }
    });
    var pick = next || latest;
    if (!pick) return;
    var month = months[Number(pick.date.slice(5, 7)) - 1];
    if (!month) return;
    var when = pick.date.slice(8, 10).replace(/^0/, "") + " " + month + " " + pick.date.slice(0, 4);
    var home = pick.venue === "home" ? pick.team : pick.opponent;
    var away = pick.venue === "home" ? pick.opponent : pick.team;
    document.getElementById("match-kicker").textContent = next ? "Next match" : "Latest result";
    document.getElementById("match-home").textContent = home;
    document.getElementById("match-away").textContent = away;
    document.getElementById("match-date").textContent = when;
    var scoreText = pick.parts ? pick.parts[0] + "–" + pick.parts[1] : "vs";
    document.getElementById("match-score").textContent = scoreText;
    document.getElementById("match-score-text").textContent = pick.parts ? "Score " + scoreText + ", home team first." : "Versus.";
    strip.hidden = false;
  }).catch(function () {});
})();
