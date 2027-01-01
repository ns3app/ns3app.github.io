(function () {
  const root = document.documentElement;
  const themeButton = document.getElementById("theme");
  const themeIcon = document.getElementById("themeIcon");
  const themeModes = ["auto", "light", "dark"];
  const themeIcons = { auto: "brightness_auto", light: "light_mode", dark: "dark_mode" };

  function savedTheme() {
    try {
      const value = localStorage.getItem("ns3-theme");
      return themeModes.includes(value) ? value : "auto";
    } catch (_) {
      return "auto";
    }
  }

  let mode = savedTheme();
  function applyTheme() {
    if (mode === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", mode);
    if (themeIcon) themeIcon.textContent = themeIcons[mode];
    const next = themeModes[(themeModes.indexOf(mode) + 1) % themeModes.length];
    if (themeButton) {
      themeButton.setAttribute("aria-label", "Switch to " + next + " theme");
      themeButton.title = "Switch to " + next + " theme";
    }
    const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll(".brand-logo").forEach(function (logo) {
      const source = dark ? logo.dataset.dark : logo.dataset.light;
      if (source) logo.src = source;
    });
    const favicon = document.getElementById("theme-favicon");
    if (favicon) favicon.href = dark ? "assets/ns3-logo-dark.png" : "assets/ns3-logo-light.png";
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.content = dark ? "#11140f" : "#f8faf0";
    });
  }

  applyTheme();
  if (themeButton) themeButton.addEventListener("click", function () {
    mode = themeModes[(themeModes.indexOf(mode) + 1) % themeModes.length];
    try { localStorage.setItem("ns3-theme", mode); } catch (_) {}
    applyTheme();
  });

  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  systemTheme.addEventListener?.("change", function () { if (mode === "auto") applyTheme(); });

  const bar = document.getElementById("bar");
  function updateBar() {
    if (bar) bar.classList.toggle("scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", updateBar, { passive: true });
  updateBar();

  const menuButton = document.getElementById("menuBtn");
  const menu = document.getElementById("menuSheet");
  if (menuButton && menu) {
    menuButton.addEventListener("click", function () {
      menu.hidden = !menu.hidden;
      menuButton.setAttribute("aria-expanded", String(!menu.hidden));
      menuButton.querySelector(".ms").textContent = menu.hidden ? "menu" : "close";
    });
    menu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        menu.hidden = true;
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.querySelector(".ms").textContent = "menu";
      });
    });
  }

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  const releaseList = document.getElementById("getList");
  const heroDownload = document.getElementById("heroDownload");
  const releaseStatus = document.getElementById("releaseStatus");
  const releaseTitle = document.getElementById("getTitle");
  const releaseMeta = document.getElementById("getMeta");
  const launchAtMs = Date.parse("2027-01-01T12:00:00+05:30");
  const releaseTag = "v1.0.0";
  const directApkName = "ns3-" + releaseTag + "-arm64.apk";
  const directApkUrl = "https://github.com/ns3app/ns3/releases/download/" + releaseTag + "/" + directApkName;
  const latestUrl = "https://api.github.com/repos/ns3app/ns3/releases/latest";

  let countdownTimer = null;
  let pollTimer = null;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }
  function formatSize(bytes) {
    return bytes >= 1048576 ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }
  function apkRank(name) {
    const value = name.toLowerCase();
    if (/arm64|aarch64/.test(value)) return 0;
    if (/universal|all-arch/.test(value)) return 1;
    if (/arm32|armeabi/.test(value)) return 2;
    return 3;
  }
  function apkLabel(name) {
    const value = name.toLowerCase();
    if (/arm64|aarch64/.test(value)) return "arm64 APK";
    if (/arm32|armeabi/.test(value)) return "arm32 APK";
    if (/universal|all-arch/.test(value)) return "Universal APK";
    return "Android APK";
  }
  function formatDate(value) {
    if (!value) return "Latest release";
    return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));
  }
  function pad2(n) { return String(Math.max(0, n)).padStart(2, "0"); }
  function splitRemaining(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return { days: days, hours: hours, minutes: minutes, seconds: seconds };
  }
  function renderCountdown(ms) {
    const p = splitRemaining(ms);
    const inline = p.days > 0 ? p.days + "d " + pad2(p.hours) + ":" + pad2(p.minutes) + ":" + pad2(p.seconds) : pad2(p.hours) + ":" + pad2(p.minutes) + ":" + pad2(p.seconds);
    if (heroDownload) {
      heroDownload.href = "#download";
      heroDownload.removeAttribute("download");
      heroDownload.removeAttribute("target");
      heroDownload.classList.add("is-waiting");
      heroDownload.innerHTML = '<span class="ms">schedule</span>Live in ' + escapeHtml(inline);
    }
    if (releaseTitle) releaseTitle.textContent = "Launching " + releaseTag + " today";
    if (releaseMeta) releaseMeta.textContent = "Goes live automatically at 12:00 PM IST · Direct signed APK download";
    if (releaseStatus) releaseStatus.textContent = "Release unlocks at 12:00 PM IST (" + inline + " left).";
    if (releaseList) {
      const daysBox = p.days > 0 ? '<div class="cd-box"><span class="cd-num">' + pad2(p.days) + '</span><span class="cd-lbl">Days</span></div>' : "";
      releaseList.innerHTML =
        '<li class="countdown" role="timer" aria-live="off">' +
          '<div class="cd-grid' + (p.days > 0 ? " has-days" : "") + '">' +
            daysBox +
            '<div class="cd-box"><span class="cd-num">' + pad2(p.hours) + '</span><span class="cd-lbl">Hours</span></div>' +
            '<div class="cd-box"><span class="cd-num">' + pad2(p.minutes) + '</span><span class="cd-lbl">Minutes</span></div>' +
            '<div class="cd-box"><span class="cd-num">' + pad2(p.seconds) + '</span><span class="cd-lbl">Seconds</span></div>' +
          '</div>' +
          '<p class="cd-note">Signed arm64 Android APK will unlock right here for direct download at 12:00 PM IST.</p>' +
        '</li>';
    }
  }
  function setDirectHero(url, filename, labelText) {
    if (!heroDownload) return;
    heroDownload.href = url;
    heroDownload.setAttribute("download", filename);
    heroDownload.removeAttribute("target");
    heroDownload.classList.remove("is-waiting");
    heroDownload.innerHTML = '<span class="ms">download</span>' + escapeHtml(labelText);
  }
  function triggerDirectDownload(url, filename) {
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(function () { link.remove(); }, 0);
  }
  if (releaseList) {
    releaseList.addEventListener("click", function (event) {
      const anchor = event.target.closest("a[data-direct-apk]");
      if (!anchor) return;
      event.preventDefault();
      triggerDirectDownload(anchor.href, anchor.getAttribute("download") || directApkName);
    });
  }
  if (heroDownload) {
    heroDownload.addEventListener("click", function (event) {
      if (!heroDownload.hasAttribute("download")) return;
      event.preventDefault();
      triggerDirectDownload(heroDownload.href, heroDownload.getAttribute("download") || directApkName);
    });
  }

  function renderPublishing() {
    if (heroDownload) {
      heroDownload.href = "#download";
      heroDownload.removeAttribute("download");
      heroDownload.removeAttribute("target");
      heroDownload.classList.add("is-waiting");
      heroDownload.innerHTML = '<span class="ms">schedule</span>Going live…';
    }
    if (releaseTitle) releaseTitle.textContent = "Going live with " + releaseTag;
    if (releaseMeta) releaseMeta.textContent = "Publishing release automatically · Direct signed APK download unlocks momentarily";
    if (releaseStatus) releaseStatus.textContent = "Publishing " + releaseTag + " — direct APK download unlocks automatically.";
    if (releaseList) {
      releaseList.innerHTML = '<li class="loading">Publishing ' + escapeHtml(releaseTag) + ' — checking automatically every 10 seconds…</li>';
    }
  }

  async function loadHomeRelease() {
    if (!releaseList) return;
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 6500);
    let notPublishedYet = false;
    try {
      const response = await fetch(latestUrl, { headers: { Accept: "application/vnd.github+json" }, signal: controller.signal });
      if (response.status === 404) {
        notPublishedYet = true;
        throw new Error("not published yet");
      }
      if (!response.ok) throw new Error("status " + response.status);
      const release = await response.json();
      const assets = (release.assets || []).filter(function (asset) { return /\.apk$/i.test(asset.name); });
      assets.sort(function (a, b) { return apkRank(a.name) - apkRank(b.name) || a.name.localeCompare(b.name); });
      if (!assets.length) {
        notPublishedYet = true;
        throw new Error("no apk asset");
      }
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      const ver = String(release.tag_name || releaseTag).replace(/^v/i, "");
      if (releaseTitle) releaseTitle.textContent = "Get ns3 " + ver;
      if (releaseMeta) releaseMeta.textContent = "Released " + formatDate(release.published_at) + " · Direct signed APK download";
      const rows = assets.map(function (asset) {
        return '<li><a href="' + escapeHtml(asset.browser_download_url) + '" download="' + escapeHtml(asset.name) + '" data-direct-apk="1"><span class="ms">android</span><span><b>' + escapeHtml(apkLabel(asset.name)) + '</b><small>' + escapeHtml(formatSize(asset.size)) + " · " + escapeHtml(asset.name) + '</small></span><span class="ms go">download</span></a></li>';
      }).join("");
      releaseList.innerHTML = '<li class="os"><span class="os-name">Android</span><ul>' + rows + "</ul></li>";
      setDirectHero(assets[0].browser_download_url, assets[0].name, "Download ns3 " + ver);
      if (releaseStatus) releaseStatus.textContent = "Direct download ready · " + String(release.tag_name || releaseTag) + " (signed arm64 APK).";
    } catch (_) {
      if (notPublishedYet) {
        // Avoid showing a dead link while the scheduled publish action flips the draft live.
        renderPublishing();
        if (!pollTimer) {
          pollTimer = setTimeout(function () { pollTimer = null; loadHomeRelease(); }, 10000);
        }
      } else {
        // Rate-limited or offline past launch time: offer deterministic direct APK link and retry softly.
        if (releaseTitle) releaseTitle.textContent = "Get ns3 " + releaseTag.replace(/^v/i, "");
        if (releaseMeta) releaseMeta.textContent = "Live now · Direct signed APK download";
        releaseList.innerHTML = '<li class="os"><span class="os-name">Android</span><ul><li><a href="' + escapeHtml(directApkUrl) + '" download="' + escapeHtml(directApkName) + '" data-direct-apk="1"><span class="ms">android</span><span><b>arm64 APK</b><small>Direct download · ' + escapeHtml(directApkName) + '</small></span><span class="ms go">download</span></a></li></ul></li>';
        setDirectHero(directApkUrl, directApkName, "Download ns3 " + releaseTag.replace(/^v/i, ""));
        if (releaseStatus) releaseStatus.textContent = "Direct download ready · " + releaseTag + " (signed arm64 APK).";
        if (!pollTimer) {
          pollTimer = setTimeout(function () { pollTimer = null; loadHomeRelease(); }, 15000);
        }
      }
    } finally {
      clearTimeout(timer);
    }
  }

  function startSchedule() {
    if (!releaseList && !heroDownload) return;
    const remaining = launchAtMs - Date.now();
    if (remaining > 0) {
      renderCountdown(remaining);
      countdownTimer = setInterval(function () {
        const left = launchAtMs - Date.now();
        if (left <= 0) {
          clearInterval(countdownTimer);
          countdownTimer = null;
          loadHomeRelease();
          return;
        }
        renderCountdown(left);
      }, 1000);
    } else {
      loadHomeRelease();
    }
  }

  startSchedule();
})();