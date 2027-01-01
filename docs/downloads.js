(function () {
  const repo = "ns3app/ns3";
  const latestEl = document.getElementById("latest");
  const olderSection = document.getElementById("older");
  const olderList = document.getElementById("olderList");
  const launchAtMs = Date.parse("2027-01-01T12:00:00+05:30");
  const releaseTag = "v1.0.0";
  const directApkName = "ns3-" + releaseTag + "-arm64.apk";
  const directApkUrl = "https://github.com/ns3app/ns3/releases/download/" + releaseTag + "/" + directApkName;
  let countdownTimer = null;
  let pollTimer = null;

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }
  function date(value) {
    if (!value) return "Date unavailable";
    return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));
  }
  function size(bytes) {
    return bytes >= 1048576 ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }
  function count(value) {
    return Number(value || 0).toLocaleString();
  }
  function rank(name) {
    const value = name.toLowerCase();
    if (/arm64|aarch64/.test(value)) return 0;
    if (/universal|all-arch/.test(value)) return 1;
    if (/arm32|armeabi/.test(value)) return 2;
    return 3;
  }
  function label(name) {
    const value = name.toLowerCase();
    if (/arm64|aarch64/.test(value)) return "arm64 APK";
    if (/arm32|armeabi/.test(value)) return "arm32 APK";
    if (/universal|all-arch/.test(value)) return "Universal APK";
    if (/\.apk$/i.test(name)) return "Android APK";
    return name;
  }
  function isApk(asset) { return /\.apk$/i.test(asset.name); }
  function isVerify(asset) { return /(\.sha256|\.sha256sum|sha256sums\.txt)$/i.test(asset.name); }
  function sortedApks(release) {
    return (release.assets || []).filter(isApk).sort(function (a, b) {
      return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name);
    });
  }
  function renderFiles(assets, detailed) {
    if (!assets.length) return '<p class="loading">No APK files are attached to this release.</p>';
    const rows = assets.map(function (asset) {
      const detail = detailed ? size(asset.size) + " · " + count(asset.download_count) + " downloads · " + asset.name : size(asset.size);
      return '<li><a href="' + esc(asset.browser_download_url) + '" download="' + esc(asset.name) + '" data-direct-apk="1"><span class="ms">download</span>' + esc(label(asset.name)) + ' <small>' + esc(detail) + "</small></a></li>";
    }).join("");
    return '<ul class="files">' + rows + "</ul>";
  }
  function inline(markdown) {
    return esc(markdown)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
  }
  function markdown(source) {
    const output = [];
    let listOpen = false;
    String(source || "").replace(/\r/g, "").split("\n").forEach(function (raw) {
      const line = raw.trim();
      if (!line) {
        if (listOpen) { output.push("</ul>"); listOpen = false; }
        return;
      }
      const heading = line.match(/^#{1,2}\s+(.*)$/);
      const item = line.match(/^[-*]\s+(.*)$/);
      if (!item && listOpen) { output.push("</ul>"); listOpen = false; }
      if (heading) { output.push("<h3>" + inline(heading[1]) + "</h3>"); return; }
      if (item) {
        if (!listOpen) { output.push("<ul>"); listOpen = true; }
        output.push("<li>" + inline(item[1]) + "</li>");
        return;
      }
      output.push("<p>" + inline(line) + "</p>");
    });
    if (listOpen) output.push("</ul>");
    return output.join("");
  }
  function renderDownloadRows(assets) {
    if (!assets.length) return '<ul><li><a href="' + esc(directApkUrl) + '" download="' + esc(directApkName) + '" data-direct-apk="1"><span class="ms">android</span><span><b>arm64 APK</b><small>Direct download · ' + esc(directApkName) + '</small></span><span class="ms go">download</span></a></li></ul>';
    return '<ul>' + assets.map(function (asset) {
      return '<li><a href="' + esc(asset.browser_download_url) + '" download="' + esc(asset.name) + '" data-direct-apk="1"><span class="ms">android</span><span><b>' + esc(label(asset.name)) + '</b><small>' + esc(size(asset.size)) + " · " + esc(count(asset.download_count)) + " downloads · " + esc(asset.name) + '</small></span><span class="ms go">download</span></a></li>';
    }).join("") + "</ul>";
  }
  function renderLatest(release) {
    const assets = sortedApks(release);
    const verify = (release.assets || []).filter(isVerify);
    latestEl.innerHTML =
      '<div class="latest">' +
        '<div class="latest-top"><h2>' + esc(release.tag_name || "Latest release") + "</h2>" +
        '<span class="pill' + (release.prerelease ? " pre" : "") + '">' + (release.prerelease ? "Pre-release" : "Latest release") + "</span>" +
        '<time datetime="' + esc(release.published_at || "") + '">' + date(release.published_at) + "</time></div>" +
        '<ul class="dl grouped"><li class="os"><span class="os-name">Android</span>' + renderDownloadRows(assets) + "</li></ul>" +
        (verify.length ? '<p class="verify"><span>Verify your download:</span>' + verify.map(function (asset) {
          return '<a href="' + esc(asset.browser_download_url) + '">' + esc(asset.name) + "</a>";
        }).join("") + "</p>" : "") +
        (release.body ? '<div class="log"><button class="btn tonal small" type="button" id="logBtn" aria-expanded="false" aria-controls="logBody"><span class="ms">notes</span>Show changelog</button><div class="log-body md" id="logBody" hidden>' + markdown(release.body) + "</div></div>" : "") +
      "</div>";
    const button = document.getElementById("logBtn");
    if (button) button.addEventListener("click", function () {
      const body = document.getElementById("logBody");
      body.hidden = !body.hidden;
      button.setAttribute("aria-expanded", String(!body.hidden));
      button.lastChild.textContent = body.hidden ? "Show changelog" : "Hide changelog";
    });
  }
  function renderOlder(releases) {
    if (!releases.length) return;
    olderSection.hidden = false;
    olderList.innerHTML = releases.map(function (release) {
      const assets = sortedApks(release);
      return '<details><summary><b>' + esc(release.tag_name || "Release") + '</b>' +
        (release.prerelease ? '<span class="pill pre">Pre-release</span>' : "") +
        '<time datetime="' + esc(release.published_at || "") + '">' + date(release.published_at) + '</time><span class="ms">expand_more</span></summary>' +
        '<div class="inner">' + renderFiles(assets, false) +
        (release.body ? '<div class="md">' + markdown(release.body) + "</div>" : "") + "</div></details>";
    }).join("");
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
  if (latestEl) {
    latestEl.addEventListener("click", function (event) {
      const anchor = event.target.closest("a[data-direct-apk]");
      if (!anchor) return;
      event.preventDefault();
      triggerDirectDownload(anchor.href, anchor.getAttribute("download") || directApkName);
    });
  }
  if (olderList) {
    olderList.addEventListener("click", function (event) {
      const anchor = event.target.closest("a[data-direct-apk]");
      if (!anchor) return;
      event.preventDefault();
      triggerDirectDownload(anchor.href, anchor.getAttribute("download") || directApkName);
    });
  }
  function pad2(n) { return String(Math.max(0, n)).padStart(2, "0"); }
  function renderCountdown(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const daysBox = days > 0 ? '<div class="cd-box"><span class="cd-num">' + pad2(days) + '</span><span class="cd-lbl">Days</span></div>' : "";
    latestEl.innerHTML =
      '<div class="latest">' +
        '<div class="latest-top"><h2>' + esc(releaseTag) + '</h2><span class="pill pre">Launching at 12:00 PM IST</span></div>' +
        '<div class="countdown" role="timer" aria-live="off">' +
          '<div class="cd-grid' + (days > 0 ? " has-days" : "") + '">' +
            daysBox +
            '<div class="cd-box"><span class="cd-num">' + pad2(hours) + '</span><span class="cd-lbl">Hours</span></div>' +
            '<div class="cd-box"><span class="cd-num">' + pad2(minutes) + '</span><span class="cd-lbl">Minutes</span></div>' +
            '<div class="cd-box"><span class="cd-num">' + pad2(seconds) + '</span><span class="cd-lbl">Seconds</span></div>' +
          '</div>' +
          '<p class="cd-note">Signed arm64 Android APK unlocks automatically here for direct download at 12:00 PM IST.</p>' +
        '</div>' +
      '</div>';
  }
  async function load() {
    try {
      const response = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=12", {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!response.ok) return { error: response.status, releases: null };
      return { error: null, releases: await response.json() };
    } catch (_) {
      return { error: "network", releases: null };
    }
  }
  function fetchAndRender() {
    load().then(function (result) {
      if (result.releases && result.releases.length) {
        if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
        renderLatest(result.releases[0]);
        renderOlder(result.releases.slice(1));
        return;
      }
      if (result.releases && result.releases.length === 0) {
        // Draft release has not been flipped live yet; avoid showing a 404 link.
        latestEl.innerHTML =
          '<div class="latest">' +
            '<div class="latest-top"><h2>' + esc(releaseTag) + '</h2><span class="pill pre">Going live…</span></div>' +
            '<p class="loading">Publishing ' + esc(releaseTag) + ' — direct signed APK download unlocks automatically in a moment.</p>' +
          '</div>';
        if (!pollTimer) {
          pollTimer = setTimeout(function () { pollTimer = null; fetchAndRender(); }, 10000);
        }
        return;
      }
      latestEl.innerHTML =
        '<div class="latest">' +
          '<div class="latest-top"><h2>' + esc(releaseTag) + '</h2><span class="pill pre">Going live</span></div>' +
          '<ul class="dl grouped"><li class="os"><span class="os-name">Android</span>' + renderDownloadRows([]) + '</li></ul>' +
          '<p class="cd-note">Checking release status automatically…</p>' +
        '</div>';
      if (!pollTimer) {
        pollTimer = setTimeout(function () { pollTimer = null; fetchAndRender(); }, 15000);
      }
    });
  }
  if (launchAtMs - Date.now() > 0) {
    renderCountdown(launchAtMs - Date.now());
    countdownTimer = setInterval(function () {
      const left = launchAtMs - Date.now();
      if (left <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        fetchAndRender();
        return;
      }
      renderCountdown(left);
    }, 1000);
  } else {
    fetchAndRender();
  }
})();