(() => {
  'use strict';

  const grid = document.getElementById('grid');
  const filters = document.getElementById('filters');
  const overlay = document.getElementById('overlay');
  const sheet = document.getElementById('sheet');
  const closeBtn = document.getElementById('closeBtn');
  const sheetImg = document.getElementById('sheetImg');
  const sheetTag = document.getElementById('sheetTag');
  const sheetTitle = document.getElementById('sheetTitle');
  const sheetMeta = document.getElementById('sheetMeta');
  const ingredientsList = document.getElementById('ingredientsList');
  const stepsList = document.getElementById('stepsList');
  const scalerCount = document.getElementById('scalerCount');
  const minusBtn = document.getElementById('minusBtn');
  const plusBtn = document.getElementById('plusBtn');
  const toast = document.getElementById('toast');
  const installBtn = document.getElementById('installBtn');

  let recetas = [];
  let currentCat = 'todas';
  let currentRecipe = null;
  let currentServings = 4;
  let checkedState = loadChecked();

  const iconMap = {
    'Entrada': '◐',
    'Plato fuerte': '●',
    'Sopa': '◒'
  };

  fetch('data/recetas.json')
    .then(r => r.json())
    .then(data => {
      recetas = data;
      render();
    })
    .catch(() => {
      grid.innerHTML = '<p class="empty">No se pudieron cargar las recetas. Revisa tu conexión e intenta de nuevo.</p>';
    });

  function render() {
    const list = currentCat === 'todas'
      ? recetas
      : recetas.filter(r => r.categoria === currentCat);

    if (!list.length) {
      grid.innerHTML = '<p class="empty">No hay recetas en esta categoría todavía.</p>';
      return;
    }

    grid.innerHTML = '';
    list.forEach(r => {
      const card = document.createElement('button');
      card.className = 'card';
      card.setAttribute('aria-label', `Ver receta: ${r.nombre}`);
      card.innerHTML = `
        <span class="card-hole"></span>
        <div class="card-img"><img src="images/${r.imagen}" alt="Ilustración de ${r.nombre}" loading="lazy"></div>
        <span class="card-tag">${iconMap[r.categoria] || ''} ${r.categoria}</span>
        <h3>${r.nombre}</h3>
        <div class="card-meta"><span>${r.tiempo}</span><span>·</span><span>${r.dificultad}</span></div>
      `;
      card.addEventListener('click', () => openRecipe(r));
      grid.appendChild(card);
    });
  }

  filters.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    filters.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentCat = chip.dataset.cat;
    render();
  });

  function openRecipe(r) {
    currentRecipe = r;
    currentServings = r.porciones;

    sheetImg.src = `images/${r.imagen}`;
    sheetImg.alt = `Ilustración de ${r.nombre}`;
    sheetTag.textContent = r.categoria;
    sheetTitle.textContent = r.nombre;
    sheetMeta.innerHTML = `
      <span>⏱ ${r.tiempo}</span>
      <span>◆ ${r.dificultad}</span>
      <span>🍽 base: ${r.porciones} porciones</span>
    `;

    renderScaler();
    renderIngredients();
    renderSteps();

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function closeRecipe() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    currentRecipe = null;
  }

  closeBtn.addEventListener('click', closeRecipe);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeRecipe(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) closeRecipe(); });

  function renderScaler() {
    scalerCount.textContent = currentServings;
  }

  minusBtn.addEventListener('click', () => {
    if (currentServings <= 1) return;
    currentServings -= 1;
    renderScaler();
    renderIngredients();
  });

  plusBtn.addEventListener('click', () => {
    if (currentServings >= 20) return;
    currentServings += 1;
    renderScaler();
    renderIngredients();
  });

  function renderIngredients() {
    if (!currentRecipe) return;
    const factor = currentServings / currentRecipe.porciones;
    const key = currentRecipe.id;
    const checked = checkedState[key] || {};

    ingredientsList.innerHTML = '';
    currentRecipe.ingredientes.forEach((ing, i) => {
      const scaled = ing.cantidad * factor;
      const qtyText = formatQty(scaled);
      const li = document.createElement('li');
      const isChecked = !!checked[i];
      if (isChecked) li.classList.add('checked');
      li.innerHTML = `
        <button class="ing-row" data-idx="${i}">
          <span class="punch"></span>
          <span class="ing-qty">${qtyText}${ing.unidad ? ' ' + ing.unidad : ''}</span>
          <span class="ing-name">${ing.nombre}</span>
        </button>
      `;
      ingredientsList.appendChild(li);
    });
  }

  ingredientsList.addEventListener('click', (e) => {
    const btn = e.target.closest('.ing-row');
    if (!btn || !currentRecipe) return;
    const idx = btn.dataset.idx;
    const key = currentRecipe.id;
    checkedState[key] = checkedState[key] || {};
    checkedState[key][idx] = !checkedState[key][idx];
    saveChecked();
    btn.closest('li').classList.toggle('checked');
  });

  function renderSteps() {
    stepsList.innerHTML = '';
    currentRecipe.pasos.forEach(p => {
      const li = document.createElement('li');
      li.textContent = p;
      stepsList.appendChild(li);
    });
  }

  function formatQty(n) {
    const rounded = Math.round(n * 100) / 100;
    const whole = Math.floor(rounded);
    const frac = rounded - whole;
    const fractions = [
      [0.25, '¼'], [0.33, '⅓'], [0.5, '½'], [0.67, '⅔'], [0.75, '¾']
    ];
    for (const [val, sym] of fractions) {
      if (Math.abs(frac - val) < 0.06) {
        return whole > 0 ? `${whole}${sym}` : sym;
      }
    }
    if (Math.abs(frac) < 0.06) return `${whole}`;
    return rounded.toString().replace(/\.?0+$/, '');
  }

  function loadChecked() {
    try {
      return JSON.parse(localStorage.getItem('recetario_checked') || '{}');
    } catch {
      return {};
    }
  }

  function saveChecked() {
    try {
      localStorage.setItem('recetario_checked', JSON.stringify(checkedState));
    } catch { /* almacenamiento no disponible */ }
  }

  // ---------- Instalación PWA ----------
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.classList.add('visible');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') showToast('¡Instalada! Búscala en tu pantalla de inicio.');
    deferredPrompt = null;
    installBtn.classList.remove('visible');
  });

  window.addEventListener('appinstalled', () => {
    installBtn.classList.remove('visible');
  });

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2600);
  }

  // ---------- Service worker ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(() => {
        /* el modo offline no estará disponible, pero la app sigue funcionando */
      });
    });
  }
})();
