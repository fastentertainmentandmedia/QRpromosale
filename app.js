(function () {
  // ── 1. Определяем клиента ───────────────────────────────
  const host = location.hostname;
  const parts = host.split('.');

  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host);

  const isGitHubPages = host.endsWith('.github.io');

  const hostClient = (isLocal || isGitHubPages)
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

  function plural(n, forms) {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  // ── Карусель акций: drag + snap + «резина» на краях ──────
  function setupCarouselDrag(carousel, track) {
    const SNAP_TRANSITION = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
    const RUBBER_COEFFICIENT = 0.55;
    const MAX_RUBBER_RATIO = 0.35;

    let minX = 0;
    let x = 0;
    let isDragging = false;
    let pointerId = null;
    let startPointerX = 0;
    let startX = 0;
    let lastPointerX = 0;
    let lastTime = 0;
    let velocity = 0;

    function getGap() {
      const styles = getComputedStyle(track);
      return parseFloat(styles.columnGap || styles.gap) || 0;
    }

    function getStep() {
      const card = track.querySelector('.carousel-card');
      return card ? card.offsetWidth + getGap() : 0;
    }

    function getSnapPoints() {
      const step = getStep();
      if (!step) return [0];

      const points = [0];
      for (let point = -step; point > minX + 1; point -= step) {
        points.push(point);
      }

      const lastPoint = points[points.length - 1];
      if (lastPoint > minX + 1) points.push(minX);
      else points[points.length - 1] = minX;

      return points;
    }

    function nearestSnap(value) {
      const points = getSnapPoints();
      let nearest = points[0];
      let bestDistance = Infinity;

      points.forEach((point) => {
        const distance = Math.abs(point - value);
        if (distance < bestDistance) {
          bestDistance = distance;
          nearest = point;
        }
      });

      return nearest;
    }

    function rubberBand(over, dimension) {
      if (!dimension) return 0;

      const distance = Math.abs(over);
      const resisted =
        (1 - 1 / ((distance * RUBBER_COEFFICIENT / dimension) + 1)) * dimension;
      const max = dimension * MAX_RUBBER_RATIO;

      return Math.sign(over) * Math.min(max, resisted);
    }

    function applyX(value, animate) {
      x = value;
      track.style.transition = animate ? SNAP_TRANSITION : 'none';
      track.style.transform = `translate3d(${value}px, 0, 0)`;
    }

    function measure() {
      if (!carousel.clientWidth) return;

      minX = Math.min(0, carousel.clientWidth - track.scrollWidth);

      if (!isDragging) {
        applyX(Math.max(minX, Math.min(0, x)), false);
      }
    }

    function startDrag(e) {
      if (isDragging) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      isDragging = true;
      pointerId = e.pointerId;
      startPointerX = lastPointerX = e.clientX;
      lastTime = performance.now();
      velocity = 0;

      // Если snap-анимация ещё доигрывает — подхватываем текущую позицию.
      try {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(track).transform);
        x = matrix.m41;
      } catch (_) {}

      startX = x;
      track.style.transition = 'none';

      try {
        carousel.setPointerCapture(e.pointerId);
      } catch (_) {}
    }

    function moveDrag(e) {
      if (!isDragging || e.pointerId !== pointerId) return;

      const now = performance.now();
      const dt = now - lastTime;
      if (dt > 0) {
        const instantVelocity = (e.clientX - lastPointerX) / dt;
        velocity = velocity * 0.75 + instantVelocity * 0.25;
      }
      lastPointerX = e.clientX;
      lastTime = now;

      const rawX = startX + (e.clientX - startPointerX);
      let displayX = rawX;

      if (rawX > 0) {
        displayX = rubberBand(rawX, carousel.clientWidth);
      } else if (rawX < minX) {
        displayX = minX + rubberBand(rawX - minX, carousel.clientWidth);
      }

      applyX(displayX, false);

      if (e.cancelable) e.preventDefault();
    }

    function endDrag(e) {
      if (!isDragging) return;
      if (
        e &&
        e.pointerId !== undefined &&
        pointerId !== null &&
        e.pointerId !== pointerId
      ) {
        return;
      }

      isDragging = false;
      pointerId = null;

      if (x > 0) {
        applyX(0, true);
        return;
      }
      if (x < minX) {
        applyX(minX, true);
        return;
      }

      const projected = Math.max(minX, Math.min(0, x + velocity * 220));
      applyX(nearestSnap(projected), true);
    }

    carousel.addEventListener('pointerdown', startDrag);
    carousel.addEventListener('pointermove', moveDrag, { passive: false });
    carousel.addEventListener('pointerup', endDrag);
    carousel.addEventListener('pointercancel', endDrag);
    carousel.addEventListener('lostpointercapture', endDrag);

    measure();
    requestAnimationFrame(measure);

    window.addEventListener('resize', () => {
      requestAnimationFrame(measure);
    });

    if (window.ResizeObserver) {
      new ResizeObserver(measure).observe(carousel);
    }
  }

  // ── Логотип: URL картинки или inline SVG/HTML ───────────
  // brand.logo может быть путём к png/svg/... либо разметкой (<svg>, <img>, <picture>).
  // Если в конфиге логотипа нет — сохраняем то, что положили в HTML вручную.
  function setupLogo(brand) {
    const box = document.getElementById('logo-box');
    const source = typeof brand.logo === 'string' ? brand.logo.trim() : '';

    if (source) {
      if (source.charAt(0) === '<') {
        const template = document.createElement('template');
        template.innerHTML = source;

        const nodes = Array.from(template.content.children).filter((node) => {
          const tag = node.tagName.toLowerCase();
          return tag === 'img' || tag === 'svg' || tag === 'picture';
        });

        nodes.forEach((node) => {
          node.querySelectorAll('script').forEach((script) => script.remove());
        });

        box.innerHTML = '';
        nodes.forEach((node) => box.appendChild(node));
      } else {
        let img = box.querySelector('img');
        if (!img || box.children.length !== 1) {
          img = document.createElement('img');
          box.innerHTML = '';
          box.appendChild(img);
        }
        img.removeAttribute('alt');
        img.src = source;
      }
    }

    const img = box.querySelector('img');
    if (img) img.alt = brand.name || '';

    box.hidden = box.children.length === 0;
  }

  // ── Рендер медиафайла: img, video, inline SVG ────────────
  function renderMedia(source) {
    const src = typeof source === 'string' ? source.trim() : '';
    if (!src) return '';

    const lower = src.toLowerCase();

    // SVG inline
    if (lower.endsWith('.svg') || lower.startsWith('<svg')) {
      let svgContent = src;
      if (!lower.startsWith('<svg')) {
        // Загружаем SVG по URL
        return `<div class="tinder-card__media-inline carousel-card__media-inline" aria-hidden="true"><img src="${src}" alt="" /></div>`;
      }
      return `<div class="tinder-card__media-inline carousel-card__media-inline" aria-hidden="true">${svgContent}</div>`;
    }

    // Видео
    if (/\.(mp4|webm|ogg)$/i.test(src)) {
      return `<video class="tinder-card__media-video carousel-card__media-video" src="${src}" autoplay muted loop playsinline></video>`;
    }

    // Изображение
    return `<img class="tinder-card__media carousel-card__media" src="${src}" alt="" loading="lazy" />`;
  }

  // ── 3. Рендер ───────────────────────────────────────────
  function render(cfg) {
    // Лимит выбора подарков задаётся в конфиге заведения: maxLikes (по умолчанию 2).
    const configuredLimit = Number(cfg.maxLikes);
    const MAX_LIKES =
      Number.isFinite(configuredLimit) && configuredLimit > 0
        ? Math.floor(configuredLimit)
        : 2;

    document.title = cfg.brand.name + ' — Акции';
    document.getElementById('brand-name').textContent = cfg.brand.name;

    setupLogo(cfg.brand);

    document.getElementById('favicon').href = cfg.brand.favicon;

    const root = document.documentElement;
    root.style.setProperty('--primary', cfg.brand.primaryColor);
    root.style.setProperty('--accent', cfg.brand.accentColor);

    const now = new Date();

    // Акции для карусели
    const seenPromos = new Set();
    const activePromos = (cfg.promos || [])
      .filter((p) => new Date(p.expires) > now)
      .filter((p) => {
        if (seenPromos.has(p.id)) return false;
        seenPromos.add(p.id);
        return true;
      });

    // Подарки для Tinder-режима
    const seenGifts = new Set();
    const activeGifts = (cfg.gifts || [])
      .filter((p) => new Date(p.expires) > now)
      .filter((p) => {
        if (seenGifts.has(p.id)) return false;
        seenGifts.add(p.id);
        return true;
      });

    // ── Обычная карусель ──────────────────────────────────
    const carousel = document.getElementById('carousel');
    carousel.innerHTML = '';

    if (activePromos.length === 0) {
      carousel.innerHTML =
        '<p class="carousel-empty">Сейчас нет активных акций 😔</p>';
    } else {
      const track = document.createElement('div');
      track.className = 'carousel-track';

      activePromos.forEach((promo) => {
        const card = document.createElement('div');
        card.className = 'carousel-card';

        const mediaHtml = renderMedia(promo.media);

        card.innerHTML = `
          ${mediaHtml}
          <div class="carousel-card__body">
            <div>
              <div class="promo-emoji">${promo.emoji || '🎁'}</div>
              <h3 class="promo-title"></h3>
            </div>
            <p class="promo-text"></p>
          </div>
        `;
        card.querySelector('.promo-title').textContent = promo.title;
        card.querySelector('.promo-text').textContent = promo.text;
        track.appendChild(card);
      });

      carousel.appendChild(track);
      setupCarouselDrag(carousel, track);
    }

    // ── Элементы Tinder-режима ────────────────────────────
    const giftBtn = document.getElementById('gift-btn');
    const overlay = document.getElementById('tinder-overlay');
    const closeBtn = document.getElementById('tinder-close');
    const tinderHead = document.getElementById('tinder-head');
    const tinderTitle = document.getElementById('tinder-title');
    const counter = document.getElementById('limit-counter');
    const countEl = document.getElementById('limit-count');
    const maxEl = document.getElementById('limit-max');
    const dotsEl = document.getElementById('limit-dots');
    const deck = document.getElementById('deck');
    const result = document.getElementById('result');
    const limitModal = document.getElementById('limit-modal');
    const limitTitle = document.getElementById('limit-modal-title');
    const limitText = document.getElementById('limit-modal-text');
    const limitStart = document.getElementById('limit-modal-start');
    const limitCancel = document.getElementById('limit-modal-cancel');

    // ── Счётчик лимита ────────────────────────────────────
    maxEl.textContent = String(MAX_LIKES);
    dotsEl.innerHTML = '';
    const dots = [];
    for (let i = 0; i < MAX_LIKES; i++) {
      const dot = document.createElement('span');
      dot.className = 'limit-dot';
      dotsEl.appendChild(dot);
      dots.push(dot);
    }

    const giftWord = plural(MAX_LIKES, ['подарок', 'подарка', 'подарков']);
    limitTitle.textContent = MAX_LIKES === 1
      ? 'Можно выбрать 1 подарок'
      : `Можно выбрать до ${MAX_LIKES} подарков`;
    limitText.textContent =
      'Свайпай вправо, чтобы выбрать подарок, а влево — чтобы пропустить. ' +
      `Как только выберешь ${MAX_LIKES} ${giftWord}, сразу откроется экран с подарками.`;

    let storageKey = '';
    let dragController = null;

    function resetCounter() {
      countEl.textContent = '0';
      dots.forEach((dot) => dot.classList.remove('is-filled'));
      counter.classList.remove('is-full', 'bump');
    }

    function updateCounter(selected, animate) {
      countEl.textContent = String(selected);
      dots.forEach((dot, i) => dot.classList.toggle('is-filled', i < selected));
      counter.classList.toggle('is-full', selected >= MAX_LIKES);

      if (animate) {
        counter.classList.remove('bump');
        void counter.offsetWidth;
        counter.classList.add('bump');
      }
    }

    function showLimitModal() {
      limitModal.hidden = false;
      requestAnimationFrame(() => {
        limitModal.classList.add('is-visible');
      });
    }

    function hideLimitModal() {
      limitModal.classList.remove('is-visible');
      limitModal.hidden = true;
    }

    function saveState(liked, disliked) {
      if (!storageKey) return;
      try {
        if (liked.length === 0) {
          localStorage.removeItem(storageKey);
          return;
        }
        localStorage.setItem(
          storageKey,
          JSON.stringify({ liked, disliked, ts: Date.now() })
        );
      } catch (_) {}
    }

    function closeOverlay() {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }

      hideLimitModal();
      overlay.hidden = true;

      // Если ничего не выбрано — не запоминаем пустой результат.
      if (storageKey) {
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const saved = JSON.parse(raw);
            if (!saved || !Array.isArray(saved.liked) || saved.liked.length === 0) {
              localStorage.removeItem(storageKey);
            }
          }
        } catch (_) {}
      }

      deck.innerHTML = '';
      deck.hidden = false;
      deck.style.display = '';
      result.innerHTML = '';
      result.hidden = true;
      result.style.display = '';
      tinderHead.hidden = false;
      tinderTitle.textContent = 'Выбери подарок';
      counter.hidden = false;
      resetCounter();
      storageKey = '';
    }

    function renderResultItem(promo) {
      const el = document.createElement('div');
      el.className = 'result-item is-liked';

      const wrap = document.createElement('div');
      wrap.className = 'result-item__text';

      const title = document.createElement('p');
      title.className = 'promo-title';
      title.textContent = promo.title;

      const text = document.createElement('p');
      text.className = 'promo-text';
      text.textContent = promo.text;

      wrap.appendChild(title);
      wrap.appendChild(text);
      el.appendChild(wrap);

      return el.outerHTML;
    }

    function showResult(promos, likedIds) {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }

      deck.hidden = true;
      deck.style.display = 'none';
      tinderHead.hidden = true;
      result.hidden = false;
      result.style.display = 'flex';

      const likedPromos = likedIds
        .map((id) => promos.find((p) => p.id === id))
        .filter(Boolean);

      if (likedPromos.length > 0) {
        result.innerHTML = `
          <h2 class="result-title">Твои подарки 🎉</h2>
          <p class="result-subtitle">Покажи этот экран официанту</p>
          <div class="result-list">${likedPromos.map(renderResultItem).join('')}</div>
          <div class="result-actions">
            <button class="result-btn primary" id="done-btn" type="button">Закрыть</button>
          </div>
        `;
      } else {
        result.innerHTML = `
          <h2 class="result-title">Подарки не выбраны</h2>
          <p class="result-subtitle">Ты пропустил все подарки. Загляни в акции — там тоже есть приятное.</p>
          <div class="result-actions">
            <button class="result-btn primary" id="done-btn" type="button">Закрыть</button>
          </div>
        `;
      }

      const doneBtn = document.getElementById('done-btn');
      if (doneBtn) doneBtn.addEventListener('click', closeOverlay);
    }

    // ── Tinder-режим ──────────────────────────────────────
    function startTinder(promos) {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }

      hideLimitModal();
      deck.innerHTML = '';
      deck.hidden = false;
      deck.style.display = '';
      result.innerHTML = '';
      result.hidden = true;
      result.style.display = '';
      tinderHead.hidden = false;
      tinderTitle.textContent = 'Выбери подарок';
      counter.hidden = false;
      resetCounter();
      storageKey = '';

      if (promos.length === 0) {
        deck.innerHTML =
          '<div class="deck-empty">Сейчас нет активных подарков 😔</div>';
        return true;
      }

      storageKey = `tinder_choice_${clientId}_${promos.map((p) => p.id).join(',')}`;

      let saved = null;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) saved = JSON.parse(raw);
      } catch (_) {}

      if (saved && Array.isArray(saved.liked)) {
        showResult(promos, saved.liked);
        return true;
      }

      // Стек карточек
      const cards = [];
      promos.forEach((promo) => {
        const card = document.createElement('div');
        card.className = 'tinder-card';

        const mediaHtml = renderMedia(promo.media);

        card.innerHTML = `
          ${mediaHtml}
          <span class="swipe-badge swipe-badge--yes" aria-hidden="true">ДА</span>
          <span class="swipe-badge swipe-badge--no" aria-hidden="true">НЕТ</span>
          <div class="tinder-card__body">
            <div class="promo-emoji"></div>
            <h3 class="promo-title"></h3>
            <p class="promo-text"></p>
          </div>
        `;

        card.querySelector('.promo-emoji').textContent = promo.emoji || '🎁';
        card.querySelector('.promo-title').textContent = promo.title;
        card.querySelector('.promo-text').textContent = promo.text;

        cards.push(card);
      });

      for (let i = cards.length - 1; i >= 0; i--) {
        deck.appendChild(cards[i]);
      }

      const liked = [];
      const disliked = [];
      let topIndex = 0;
      let isDragging = false;
      let isAnimating = false;
      let pointerId = null;
      let startX = 0;
      let startY = 0;
      let currentX = 0;
      let currentY = 0;
      let lastX = 0;
      let lastT = 0;
      let velocity = 0;

      dragController = new AbortController();
      const { signal } = dragController;

      const getThreshold = () =>
        Math.min(120, Math.max(70, deck.clientWidth * 0.28));

      function getTopCard() {
        return cards[topIndex] || null;
      }

      function setBadges(card, dx) {
        if (!card) return;

        const threshold = getThreshold();
        const yes = card.querySelector('.swipe-badge--yes');
        const no = card.querySelector('.swipe-badge--no');
        const yesProgress = Math.min(1, Math.max(0, dx / threshold));
        const noProgress = Math.min(1, Math.max(0, -dx / threshold));
        const progress = Math.max(yesProgress, noProgress);

        if (yes) yes.style.opacity = yesProgress.toFixed(3);
        if (no) no.style.opacity = noProgress.toFixed(3);

        card.style.setProperty(
          '--badge-scale',
          (0.7 + progress * 0.3).toFixed(3)
        );
        card.style.setProperty('--tint', progress.toFixed(3));
        card.classList.toggle('swipe-right', dx > 8);
        card.classList.toggle('swipe-left', dx < -8);
      }

      function layoutStack() {
        cards.forEach((card, idx) => {
          const depth = idx - topIndex;
          if (depth < 0) return;

          if (depth > 2) {
            card.style.opacity = '0';
            card.style.pointerEvents = 'none';
            return;
          }

          const y = depth * 12;
          const scale = 1 - depth * 0.045;

          card.style.transform =
            `translate3d(0, ${y}px, 0) scale(${scale})`;
          card.style.opacity = '1';
          card.style.zIndex = String(100 - depth);
          card.style.pointerEvents = depth === 0 ? 'auto' : 'none';
          card.classList.toggle('is-top', depth === 0);
        });
      }

      function updateDrag(dx, dy) {
        const card = getTopCard();
        if (!card) return;

        const rotation = (dx / Math.max(1, deck.clientWidth)) * 18;
        card.style.transform =
          `translate3d(${dx}px, ${dy}px, 0) rotate(${rotation}deg)`;
        setBadges(card, dx);

        const progress = Math.min(1, Math.abs(dx) / getThreshold());
        const next = cards[topIndex + 1];

        if (next) {
          next.style.transition = 'none';
          next.style.transform =
            `translate3d(0, ${12 * (1 - progress)}px, 0) scale(${0.955 + 0.045 * progress})`;
        }
      }

      function resetTopCard() {
        const card = getTopCard();
        if (!card) return;

        card.style.transition =
          'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
        setBadges(card, 0);

        const next = cards[topIndex + 1];
        if (next) {
          next.style.transition =
            'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
          next.style.transform = 'translate3d(0, 12px, 0) scale(0.955)';
        }

        setTimeout(() => {
          card.style.transition = '';
          if (next) next.style.transition = '';
        }, 520);
      }

      function promoteNext() {
        topIndex++;

        cards.slice(topIndex, topIndex + 3).forEach((card) => {
          card.style.transition =
            'transform 0.42s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.3s ease';
        });

        layoutStack();

        setTimeout(() => {
          cards.forEach((card) => {
            card.style.transition = '';
          });
        }, 450);
      }

      function flyAway(direction) {
        if (isAnimating) return;

        const card = getTopCard();
        if (!card) return;

        // Защита на случай гонки: лимит уже выбран.
        if (direction === 'right' && liked.length >= MAX_LIKES) {
          resetTopCard();
          return;
        }

        const promo = promos[topIndex];
        if (!promo) return;

        isAnimating = true;

        if (direction === 'right') liked.push(promo.id);
        else disliked.push(promo.id);

        const dir = direction === 'right' ? 1 : -1;
        const flyX = dir * (window.innerWidth + card.offsetWidth);
        const flyY = currentY + 60 * dir;
        const rotation = dir * 26;

        card.style.transition =
          'transform 0.42s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.42s ease-out';
        card.style.transform =
          `translate3d(${flyX}px, ${flyY}px, 0) rotate(${rotation}deg)`;
        card.style.opacity = '0';
        card.style.pointerEvents = 'none';
        setBadges(card, dir * 999);

        updateCounter(liked.length, direction === 'right');
        promoteNext();

        const reachedLimit = direction === 'right' && liked.length >= MAX_LIKES;
        const finished = topIndex >= cards.length;

        if (reachedLimit || finished) {
          saveState(liked, disliked);
          setTimeout(() => showResult(promos, liked), 430);
        } else {
          setTimeout(() => {
            isAnimating = false;
          }, 420);
        }
      }

      function endDrag(e) {
        if (!isDragging) return;
        if (
          e &&
          e.pointerId !== undefined &&
          pointerId !== null &&
          e.pointerId !== pointerId
        ) {
          return;
        }

        isDragging = false;
        pointerId = null;

        const dx = currentX;
        const threshold = getThreshold();

        if (dx > threshold || (velocity > 0.5 && dx > 36)) {
          flyAway('right');
        } else if (dx < -threshold || (velocity < -0.5 && dx < -36)) {
          flyAway('left');
        } else {
          resetTopCard();
          isAnimating = false;
        }

        currentX = 0;
        currentY = 0;
        velocity = 0;
      }

      cards.forEach((card) => {
        card.style.transition = 'none';
      });

      layoutStack();
      updateCounter(0, false);

      deck.addEventListener('pointerdown', (e) => {
        if (isAnimating || isDragging) return;

        const card = getTopCard();
        if (!card) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        isDragging = true;
        pointerId = e.pointerId;
        startX = lastX = e.clientX;
        startY = lastY = e.clientY;
        currentX = 0;
        currentY = 0;
        velocity = 0;
        lastT = performance.now();

        card.style.transition = 'none';
        try {
          card.setPointerCapture(e.pointerId);
        } catch (_) {}
      }, { signal });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging || e.pointerId !== pointerId) return;

        currentX = e.clientX - startX;
        currentY = e.clientY - startY;

        const now = performance.now();
        const dt = now - lastT;
        if (dt > 0) {
          const instantVelocity = (e.clientX - lastX) / dt;
          velocity = velocity * 0.7 + instantVelocity * 0.3;
        }
        lastX = e.clientX;
        lastT = now;

        updateDrag(currentX, currentY);

        if (e.cancelable) e.preventDefault();
      }, { signal, passive: false });

      window.addEventListener('pointerup', endDrag, { signal });
      window.addEventListener('pointercancel', endDrag, { signal });

      return false;
    }

    // ── Кнопки оверлея ────────────────────────────────────
    giftBtn.hidden = activeGifts.length === 0;

    giftBtn.addEventListener('click', () => {
      overlay.hidden = false;
      const restored = startTinder(activeGifts);
      if (!restored) showLimitModal();
    });

    closeBtn.addEventListener('click', closeOverlay);
    limitCancel.addEventListener('click', closeOverlay);
    limitStart.addEventListener('click', hideLimitModal);

    limitModal.addEventListener('click', (e) => {
      if (e.target === limitModal) closeOverlay();
    });
  }
})();
