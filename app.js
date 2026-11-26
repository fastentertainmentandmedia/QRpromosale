(function () {
  // ── 1. Определяем клиента ───────────────────────────────
  const host = location.hostname;
  const parts = host.split('.');

  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host);

  const hostClient = isLocal
    ? 'default'
    : parts.length >= 3
      ? parts[0]
      : 'default';

  const paramClient = new URLSearchParams(location.search).get('client');
  const clientId = paramClient || hostClient;

  // ── 2. Загружаем конфиг ─────────────────────────────────
  const script = document.createElement('script');
  script.src = `./config-${clientId}.js`;

  script.onload = () => {
    if (window.SITE_CONFIG) render(window.SITE_CONFIG);
    else showError();
  };
  script.onerror = showError;
  document.head.appendChild(script);

  function showError() {
    document.body.innerHTML =
      '<p style="padding:20px;font-family:sans-serif">' +
      'Конфигурация для этого заведения не найдена' +
      '</p>';
  }

  // ── 3. Рендер ───────────────────────────────────────────
  function render(cfg) {
    document.title = cfg.brand.name + ' — Акции';
    document.getElementById('brand-name').textContent = cfg.brand.name;

    const logo = document.getElementById('logo');
    logo.src = cfg.brand.logo;
    logo.alt = cfg.brand.name;

    document.getElementById('favicon').href = cfg.brand.favicon;

    const root = document.documentElement;
    root.style.setProperty('--primary', cfg.brand.primaryColor);
    root.style.setProperty('--accent', cfg.brand.accentColor);

    // Фильтрация акций по дате
    const now = new Date();
    const activePromos = cfg.promos.filter((p) => new Date(p.expires) > now);

    const wrap = document.querySelector('.carousel-wrap');
    const container = document.getElementById('promo-3d');
    container.innerHTML = '';

    if (activePromos.length === 0) {
      container.innerHTML =
        '<p class="empty" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)">' +
        'Сейчас нет активных акций 😔</p>';
      return;
    }

    // ── 3D-карусель: всегда 10 карточек ───────────────────
    const TOTAL = 10;
    for (let i = 0; i < TOTAL; i++) {
      const promo = activePromos[i % activePromos.length];
      const isPlaceholder = i >= activePromos.length;

      const card = document.createElement('div');
      card.className = 'card-3d-item';

      const emoji = isPlaceholder ? '🎁' : (promo.emoji || '🎁');
      const title = isPlaceholder ? 'Скоро' : promo.title;
      const text = isPlaceholder ? 'Новая акция уже готовится' : promo.text;

      card.innerHTML = `
        <div>
          <div class="promo-emoji">${emoji}</div>
          <h3 class="promo-title"></h3>
        </div>
        <p class="promo-text"></p>
      `;
      card.querySelector('.promo-title').textContent = title;
      card.querySelector('.promo-text').textContent = text;

      container.appendChild(card);
    }

    // ── Вращение с инерцией ───────────────────────────────
    //
    // BASE_SPEED   — градусов в секунду при свободном вращении
    //                положительное — слева-направо (против часовой)
    // DRAG_FACTOR  — насколько сильно свайп поворачивает
    // FRICTION     — затухание «толчка»
    // MIN_SPEED    — ниже этой скорости инерция считается законченной
    const BASE_SPEED = 9;         // слева-направо
    const DRAG_FACTOR = 0.4;
    const FRICTION = 0.94;
    const MIN_SPEED = 0.05;

    let angle = 0;
    let speed = BASE_SPEED;
    let velocity = 0;
    let isDragging = false;
    let lastX = 0;
    let lastTime = performance.now();

    function applyAngle() {
      container.style.transform =
        `perspective(800px) rotateY(${angle}deg)`;
    }

    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (!isDragging) {
        velocity *= Math.pow(FRICTION, dt * 60);

        if (Math.abs(velocity) > MIN_SPEED) {
          angle += velocity * dt;
        } else {
          angle += speed * dt;
        }

        applyAngle();
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);

    // ── Свайп ─────────────────────────────────────────────
    wrap.addEventListener('pointerdown', (e) => {
      isDragging = true;
      lastX = e.clientX;
      velocity = 0;
      wrap.setPointerCapture(e.pointerId);
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;

      // dx > 0 (тянем вправо) → angle растёт → карусель идёт вправо
      const deltaAngle = dx * DRAG_FACTOR;
      angle += deltaAngle;

      const now = performance.now();
      const dt = Math.max((now - lastTime) / 1000, 0.001);
      velocity = deltaAngle / dt * 0.3;

      applyAngle();
    });

    function endDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      lastTime = performance.now();
      try { wrap.releasePointerCapture(e.pointerId); } catch (_) {}
    }

    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);
    wrap.addEventListener('pointerleave', endDrag);
  }
})();