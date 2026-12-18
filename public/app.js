const state = {
  letters: [],
  stats: { total: 0, pendiente: 0, aprobada: 0, en_trineo: 0, carbon: 0 },
  model: '',
  searchQuery: '',
  statusFilter: 'all',
};

const STATUS_OPTIONS = [
  { value: 'pendiente', label: '📋 En auditoría' },
  { value: 'aprobada', label: '✅ Aprobada' },
  { value: 'en_trineo', label: '🛷 En el trineo' },
  { value: 'carbon', label: '🪨 Revisión carbón' },
];

const letterForm = document.getElementById('letter-form');
const senderNameInput = document.getElementById('sender-name');
const senderCityInput = document.getElementById('sender-city');
const senderBehaviorSelect = document.getElementById('sender-behavior');
const letterMessageInput = document.getElementById('letter-message');
const charCount = document.getElementById('char-count');
const formFeedback = document.getElementById('form-feedback');
const submitBtn = document.getElementById('submit-btn');
const latestReplyBox = document.getElementById('latest-reply-box');
const latestReplyModel = document.getElementById('latest-reply-model');
const latestReplyText = document.getElementById('latest-reply-text');
const lettersList = document.getElementById('letters-list');
const lettersCounter = document.getElementById('letters-counter');
const searchInput = document.getElementById('search-input');
const statusFilterSelect = document.getElementById('status-filter');
const refreshBtn = document.getElementById('refresh-btn');
const healthDot = document.getElementById('health-dot');
const cloudStatus = document.getElementById('cloud-status');
const projectIdEl = document.getElementById('project-id');

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDateTime(iso) {
  try {
    return new Intl.DateTimeFormat('es', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function renderStats() {
  const s = state.stats;
  lettersCounter.textContent = `${s.total} ${s.total === 1 ? 'carta' : 'cartas'}`;
  for (const key of ['pendiente', 'aprobada', 'en_trineo', 'carbon']) {
    const el = document.getElementById(`stat-${key}`);
    if (el) el.textContent = String(s[key] ?? 0);
  }
}

function renderLetters() {
  renderStats();

  if (state.letters.length === 0) {
    const msg =
      state.stats.total > 0
        ? 'Ninguna carta coincide con el filtro actual.'
        : 'El buzón en Cloud Firestore está listo. ¡Envía la primera carta para Santa!';
    lettersList.innerHTML = `<p class="empty-state">${msg}</p>`;
    return;
  }

  lettersList.innerHTML = state.letters
    .map((item) => {
      const currentStatus = item.status || 'pendiente';
      const optionsHtml = STATUS_OPTIONS.map(
        (opt) =>
          `<option value="${opt.value}" ${opt.value === currentStatus ? 'selected' : ''}>${opt.label}</option>`
      ).join('');

      return `
      <article class="letter-item" data-letter-id="${escapeHtml(item.id)}">
        <div class="letter-meta">
          <div>
            <span class="letter-author">${escapeHtml(item.name)}</span>
            ${
              item.city
                ? `<span class="letter-city">· ${escapeHtml(item.city)}</span>`
                : ''
            }
          </div>
          <span class="stamp-badge">${escapeHtml(item.id)}</span>
        </div>
        ${
          item.behavior
            ? `<p class="behavior-pill">Comportamiento: ${escapeHtml(item.behavior)}</p>`
            : ''
        }
        <p class="letter-body">${escapeHtml(item.message)}</p>
        <div class="santa-reply">
          <div class="santa-reply-header">
            <span>🎅 Santa (${escapeHtml(item.model || state.model || 'Gemini')})</span>
            <span>${formatDateTime(item.createdAt)}</span>
          </div>
          <p class="santa-reply-text">${escapeHtml(item.reply)}</p>
        </div>
        <div class="letter-admin-bar">
          <label class="status-control">
            <span>Estado:</span>
            <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}">
              ${optionsHtml}
            </select>
          </label>
          <button
            type="button"
            class="delete-btn"
            data-action="delete"
            data-id="${escapeHtml(item.id)}"
            title="Eliminar carta de Cloud Firestore"
          >
            🗑️ Eliminar
          </button>
        </div>
      </article>
    `;
    })
    .join('');
}

async function fetchLetters() {
  const params = new URLSearchParams();
  if (state.statusFilter && state.statusFilter !== 'all') {
    params.set('status', state.statusFilter);
  }
  if (state.searchQuery) {
    params.set('q', state.searchQuery);
  }

  const qs = params.toString();
  const res = await fetch(`/api/letters${qs ? `?${qs}` : ''}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Error consultando Cloud Firestore.');
  }

  state.letters = data.letters || [];
  state.stats = data.stats || {
    total: state.letters.length,
    pendiente: 0,
    aprobada: 0,
    en_trineo: 0,
    carbon: 0,
  };
  renderLetters();
}

letterMessageInput.addEventListener('input', () => {
  charCount.textContent = `${letterMessageInput.value.length} / 1200`;
});

letterForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formFeedback.classList.remove('is-error');

  const nombre = senderNameInput.value.trim();
  const ciudad = senderCityInput.value.trim();
  const comportamiento = senderBehaviorSelect.value;
  const mensaje = letterMessageInput.value.trim();

  if (!nombre || !mensaje) {
    formFeedback.textContent = 'Completa tu nombre y tu mensaje para Santa.';
    formFeedback.classList.add('is-error');
    return;
  }

  submitBtn.disabled = true;
  formFeedback.textContent = 'Consultando a Santa en Vertex AI y guardando en Cloud Firestore...';

  try {
    const res = await fetch('/api/carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre,
        ciudad,
        comportamiento,
        mensaje,
      }),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'No pudimos entregar tu carta a Santa.');
    }

    latestReplyText.textContent = data.respuesta || '';
    latestReplyModel.textContent = `${data.model || state.model || 'Gemini'} · Cloud Firestore`;
    latestReplyBox.classList.remove('is-hidden');

    await fetchLetters();
    letterMessageInput.value = '';
    charCount.textContent = '0 / 1200';
    formFeedback.textContent = `¡Carta sellada (${data.letter?.id || 'OK'}) y persistida en Cloud Firestore!`;
  } catch (err) {
    formFeedback.textContent = err.message;
    formFeedback.classList.add('is-error');
  } finally {
    submitBtn.disabled = false;
  }
});

lettersList.addEventListener('change', async (event) => {
  const select = event.target.closest('select[data-action="status"]');
  if (!select) return;
  const id = select.dataset.id;
  const status = select.value;
  select.disabled = true;
  try {
    const res = await fetch(`/api/letters/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'No se pudo actualizar el estado.');
    }
    await fetchLetters();
  } catch (err) {
    formFeedback.textContent = err.message;
    formFeedback.classList.add('is-error');
  } finally {
    select.disabled = false;
  }
});

lettersList.addEventListener('click', async (event) => {
  const btn = event.target.closest('button[data-action="delete"]');
  if (!btn) return;
  const id = btn.dataset.id;
  btn.disabled = true;
  btn.textContent = 'Eliminando...';
  try {
    const res = await fetch(`/api/letters/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'No se pudo eliminar la carta.');
    }
    await fetchLetters();
  } catch (err) {
    formFeedback.textContent = err.message;
    formFeedback.classList.add('is-error');
    btn.disabled = false;
    btn.textContent = '🗑️ Eliminar';
  }
});

let searchTimer = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = searchInput.value.trim();
    fetchLetters().catch(() => {});
  }, 220);
});

statusFilterSelect.addEventListener('change', () => {
  state.statusFilter = statusFilterSelect.value;
  fetchLetters().catch(() => {});
});

refreshBtn.addEventListener('click', () => {
  fetchLetters().catch(() => {});
});

// Selector de temas visuales
const themeButtons = document.querySelectorAll('[data-theme-target]');
function applyTheme(target) {
  document.documentElement.dataset.theme = target;
  localStorage.setItem('buzon-santa-theme', target);
  themeButtons.forEach((b) => {
    const active = b.dataset.themeTarget === target;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

const savedTheme = localStorage.getItem('buzon-santa-theme');
if (savedTheme) {
  applyTheme(savedTheme);
}

themeButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.themeTarget));
});

// Nieve sutil en canvas
function initSnow() {
  const canvas = document.getElementById('snow-canvas');
  const ctx = canvas.getContext('2d');
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  const flakes = Array.from({ length: 55 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1 + Math.random() * 2.4,
    vy: 0.4 + Math.random() * 0.9,
    vx: (Math.random() - 0.5) * 0.4,
  }));

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const snowColor =
      getComputedStyle(document.documentElement).getPropertyValue('--snow-color').trim() ||
      'rgba(255,255,255,0.75)';
    ctx.fillStyle = snowColor;

    for (const f of flakes) {
      f.y += f.vy;
      f.x += f.vx;
      if (f.y > height + 5) {
        f.y = -5;
        f.x = Math.random() * width;
      }
      if (f.x > width + 5) f.x = -5;
      if (f.x < -5) f.x = width + 5;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  draw();
}

async function bootstrap() {
  initSnow();
  try {
    const healthRes = await fetch('/api/health');
    const health = await healthRes.json();

    state.model = health.model || '';
    healthDot.classList.add('is-online');
    cloudStatus.textContent = `${health.database} + ${health.model} (${health.location})`;
    projectIdEl.textContent = health.projectId;

    await fetchLetters();
  } catch (err) {
    cloudStatus.textContent = 'Sin conexión con el servidor o Cloud Firestore';
    lettersList.innerHTML =
      `<p class="empty-state">Error cargando buzón: ${escapeHtml(err.message)}</p>`;
  }
}

bootstrap();
