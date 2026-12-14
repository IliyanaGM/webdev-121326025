export function currentTheme(stored, systemPrefersDark) {
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  return systemPrefersDark ? 'dark' : 'light';
}

export function nextTheme(theme) {
  return theme === 'dark' ? 'light' : 'dark';
}

function setup() {
  let stored = null;
  try {
    stored = localStorage.getItem('theme');
  } catch (e) {
    stored = null;
  }

  const systemDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const current = currentTheme(stored, systemDark);

  if (stored === 'light' || stored === 'dark') {
    document.documentElement.dataset.theme = stored;
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-toggle';

  function updateButton(theme) {
    if (theme === 'dark') {
      btn.textContent = '☀️';
      btn.setAttribute('aria-label', 'Switch to light theme');
    } else {
      btn.textContent = '🌙';
      btn.setAttribute('aria-label', 'Switch to dark theme');
    }
  }

  let activeTheme = current;
  updateButton(activeTheme);

  btn.addEventListener('click', () => {
    activeTheme = nextTheme(activeTheme);
    document.documentElement.dataset.theme = activeTheme;
    try {
      localStorage.setItem('theme', activeTheme);
    } catch (e) {}
    updateButton(activeTheme);
  });

  const header = document.querySelector('header');
  if (header) {
    const target = header.children.length > 1 ? header.lastElementChild : header;
    target.appendChild(btn);
  }
}

if (typeof document !== 'undefined') {
  setup();
}
