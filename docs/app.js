const RELEASES_URL = 'https://github.com/ns3app/ns3/releases';
const API_URL = 'https://api.github.com/repos/ns3app/ns3/releases/latest';

const primaryButton = document.querySelector('#download-button');
const cardButton = document.querySelector('#card-download');
const status = document.querySelector('#release-status');
const themeToggle = document.querySelector('#theme-toggle');

function readSavedTheme() {
  try {
    const theme = localStorage.getItem('ns3-theme');
    return theme === 'dark' || theme === 'light' ? theme : null;
  } catch (_) {
    return null;
  }
}

function setTheme(theme, persist = false) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111812' : '#f4f3ed');
  document.querySelector('#theme-favicon')?.setAttribute('href', theme === 'dark' ? 'assets/ns3-logo-dark.png' : 'assets/ns3-logo-light.png');
  document.querySelectorAll('.brand-logo').forEach((logo) => {
    const nextSource = theme === 'dark' ? logo.dataset.dark : logo.dataset.light;
    if (nextSource && logo.getAttribute('src') !== nextSource) logo.setAttribute('src', nextSource);
  });
  if (themeToggle) {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    themeToggle.setAttribute('aria-label', `Switch to ${nextTheme} theme`);
    themeToggle.title = `Switch to ${nextTheme} theme`;
    themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  if (persist) {
    try { localStorage.setItem('ns3-theme', theme); } catch (_) {}
  }
}

function setupTheme() {
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  setTheme(readSavedTheme() || (systemTheme.matches ? 'dark' : 'light'));
  themeToggle?.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });
  systemTheme.addEventListener?.('change', (event) => {
    if (!readSavedTheme()) setTheme(event.matches ? 'dark' : 'light');
  });
}

function addMotion() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const revealGroups = [
    ['.hero-copy > *', 'reveal-up'],
    ['.hero-art', 'reveal-scale'],
    ['.section-heading', 'reveal-left'],
    ['.features .feature', 'reveal-up'],
    ['.download-inner > div:first-child', 'reveal-left'],
    ['.download-card', 'reveal-right'],
    ['.faq-intro', 'reveal-left'],
    ['.faq-list details', 'reveal-up'],
    ['.footer > *', 'reveal-up'],
  ];

  for (const [selector, direction] of revealGroups) {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.classList.add('reveal', direction);
      element.style.setProperty('--reveal-delay', `${Math.min(index * 95, 380)}ms`);
    });
  }

  document.body.classList.add('motion-ready');
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.14, rootMargin: '0px 0px -35px 0px' });
    revealItems.forEach((element) => observer.observe(element));
  } else {
    revealItems.forEach((element) => element.classList.add('is-visible'));
  }

  document.querySelectorAll('.download-button, .card-download').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      const bounds = button.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'tap-ripple';
      ripple.style.left = `${event.clientX - bounds.left}px`;
      ripple.style.top = `${event.clientY - bounds.top}px`;
      button.append(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    });
  });

  const heroArt = document.querySelector('.hero-art');
  const phone = document.querySelector('.phone');
  if (heroArt && phone && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    heroArt.addEventListener('pointermove', (event) => {
      const bounds = heroArt.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      phone.style.setProperty('--pointer-x', `${(x * 7).toFixed(1)}px`);
      phone.style.setProperty('--pointer-y', `${(y * 6).toFixed(1)}px`);
    });
    heroArt.addEventListener('pointerleave', () => {
      phone.style.setProperty('--pointer-x', '0px');
      phone.style.setProperty('--pointer-y', '0px');
    });
  }
}

function setupSectionNav() {
  const sections = ['features', 'faq', 'about']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const links = new Map([...document.querySelectorAll('.topbar nav a[href^="#"]')]
    .map((link) => [link.hash.slice(1), link]));
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    links.forEach((link) => link.removeAttribute('aria-current'));
    links.get(visible.target.id)?.setAttribute('aria-current', 'location');
  }, { rootMargin: '-20% 0px -62% 0px', threshold: [0, .2, .5, .8] });
  sections.forEach((section) => observer.observe(section));
}

function formatDate(value) {
  if (!value) return 'Latest stable release';
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    .format(new Date(value));
}

function connectButton(button, url, external = false) {
  button.href = url;
  if (external) {
    button.target = '_blank';
    button.rel = 'noreferrer';
  }
}

async function loadRelease() {
  try {
    const response = await fetch(API_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const release = await response.json();
    const apkAssets = (release.assets || []).filter((asset) => asset.name.toLowerCase().endsWith('.apk'));
    const apk = apkAssets.find((asset) => /ns3/i.test(asset.name) && /arm64/i.test(asset.name))
      || apkAssets.find((asset) => /ns3/i.test(asset.name))
      || apkAssets[0];
    const version = release.tag_name || 'Latest stable release';

    document.querySelector('#version-label').textContent = version;
    document.querySelector('#release-date').textContent = formatDate(release.published_at);
    document.querySelector('#download-detail').textContent = apk
      ? `${version} · ${(apk.size / (1024 * 1024)).toFixed(1)} MB`
      : `${version} · APK not attached yet`;
    document.querySelector('#card-download-label').textContent = apk ? 'Download APK' : 'View release';
    connectButton(cardButton, apk ? apk.browser_download_url : release.html_url, true);
    status.textContent = apk
      ? `Latest release: ${version}. APK hosted on GitHub.`
      : `Latest release ${version} does not include an APK yet.`;

    if (apk) {
      connectButton(primaryButton, apk.browser_download_url);
      document.querySelector('#download-label').textContent = 'Download ns3 APK';
    } else {
      connectButton(primaryButton, release.html_url, true);
      document.querySelector('#download-label').textContent = 'Open latest release';
    }
  } catch (error) {
    console.warn('Could not load the latest ns3 release:', error);
    document.querySelector('#download-detail').textContent = 'Open GitHub Releases';
    document.querySelector('#card-download-label').textContent = 'View releases';
    document.querySelector('#release-date').textContent = 'See GitHub Releases';
    document.querySelector('#version-label').textContent = 'Latest stable release';
    document.querySelector('#download-label').textContent = 'Browse ns3 releases';
    connectButton(primaryButton, RELEASES_URL, true);
    connectButton(cardButton, RELEASES_URL, true);
    status.textContent = 'GitHub release details are unavailable right now. Browse all releases to download ns3.';
  }
}

setupTheme();
addMotion();
setupSectionNav();
loadRelease();
