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

  // ── 3. Рендер ───────────────────────────────────────────
  function render(cfg) {
    const MAX_LIKES = 2;

    document.title = cfg.brand.name + ' — Акции';
    document.getElementById('brand-name').textContent = cfg.brand.name;

    const logo = document.getElementById('logo');
    logo.src = cfg.brand.logo;
    logo.alt = cfg.brand.name;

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
      activePromos.forEach((promo) => {
        const card = document.createElement('div');
        card.className = 'carousel-card';
        card.innerHTML = `
          <div>
            <div class="promo-emoji">${promo.emoji || '🎁'}</div>
            <h3 class="promo-title"></h3>
          </div>
          <p class="promo-text"></p>
        `;
        card.querySelector('.promo-title').textContent = promo.title;
        card.querySelector('.promo-text').textContent = promo.text;
        carousel.appendChild(card);
      });
    }

    // ── Элементы Tinder-режима ────────────────────────────
    const giftBtn = document.getElementById('gift-btn');
    const overlay = document.getElementById('tinder-overlay');
    const closeBtn = document.getElementById('tinder-close');
    const tinderTitle = document.getElementById('tinder-title');
    const deck = document.getElementById('deck');
    const result = document.getElementById('result');

    // Кнопка видна, только если есть активные подарки
    giftBtn.hidden = activeGifts.length === 0;

    giftBtn.addEventListener('click', () => {
      overlay.hidden = false;
      startTinder(activeGifts);
    });

    closeBtn.addEventListener('click', () => {
      overlay.hidden = true;
      deck.innerHTML = '';
      result.innerHTML = '';
      result.hidden = true;
      deck.hidden = false;
      tinderTitle.hidden = false;
      tinderTitle.textContent = 'Выбери подарок';
    });

    // ── Tinder-режим ──────────────────────────────────────
    function startTinder(promos) {
      deck.innerHTML = '';
      result.innerHTML = '';
      deck.hidden = false;
      deck.style.display = '';
      result.hidden = true;
      result.style.display = '';
      tinderTitle.hidden = false;
      tinderTitle.textContent = 'Выбери подарок';

      if (promos.length === 0) {
        deck.innerHTML =
          '<div class="deck-empty">Сейчас нет активных подарков 😔</div>';
        return;
      }

      // Ключ для localStorage
      const promosKey = promos.map((p) => p.id).join(',');
      const storageKey = `tinder_choice_${clientId}_${promosKey}`;

      // Восстановление
      let saved = null;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) saved = JSON.parse(raw);
      } catch (_) {}

      if (saved && Array.isArray(saved.liked)) {
        showResult(saved.liked, saved.disliked || []);
        return;
      }

      // Стек
      const cards = [];
      promos.forEach((promo, idx) => {
        const card = document.createElement('div');
        card.className = 'tinder-card';
        card.dataset.index = idx;

        card.innerHTML = `
          <div>
            <div class="promo-emoji">${promo.emoji || '🎁'}</div>
            <h3 class="promo-title"></h3>
          </div>
          <p class="promo-text"></p>
        `;
        card.querySelector('.promo-title').textContent = promo.title;
        card.querySelector('.promo-text').textContent = promo.text;

        const depth = idx;
        card.style.transform = `translateY(${depth * 8}px) scale(${1 - depth * 0.04})`;
        card.style.zIndex = String(100 - idx);
        card.style.opacity = '1';

        cards.push(card);
      });

      cards[0].classList.add('is-top');
      for (let i = cards.length - 1; i >= 0; i--) {
        deck.appendChild(cards[i]);
      }

      let topIndex = 0;
      let isDragging = false;
      let startX = 0;
      let startY = 0;
      let currentX = 0;
      let currentY = 0;
      let pointerId = null;

      const THRESHOLD = 100;
      const MAX_ROTATION = 15;

      const liked = [];
      const disliked = [];

      function updateCounter() {
        if (MAX_LIKES === 0) return;
        tinderTitle.textContent =
          `Выбери подарок · ${liked.length} из ${MAX_LIKES}`;
      }

      updateCounter();

      function getTopCard() {
        return cards[topIndex] || null;
      }

      function updateTopCardTransform(dx, dy) {
        const card = getTopCard();
        if (!card) return;

        const rotation = (dx / window.innerWidth) * MAX_ROTATION * 2;
        card.style.transform =
          `translate(${dx}px, ${dy}px) rotate(${rotation}deg)`;

        if (dx > 30) {
          card.classList.add('swipe-right');
          card.classList.remove('swipe-left');
        } else if (dx < -30) {
          card.classList.add('swipe-left');
          card.classList.remove('swipe-right');
        } else {
          card.classList.remove('swipe-left', 'swipe-right');
        }
      }

      function resetTopCard() {
        const card = getTopCard();
        if (!card) return;
        card.style.transition = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
        card.style.transform = 'translate(0, 0) rotate(0deg)';
        card.classList.remove('swipe-left', 'swipe-right');
        setTimeout(() => { card.style.transition = ''; }, 300);
      }

      function flyAway(direction) {
        const card = getTopCard();
        if (!card) return;

        if (direction === 'right' && MAX_LIKES > 0 && liked.length >= MAX_LIKES) {
          resetTopCard();
          showLimitToast();
          return;
        }

        const promoId = promos[topIndex].id;
        if (direction === 'right') liked.push(promoId);
        else disliked.push(promoId);

        const flyX = direction === 'right'
          ? window.innerWidth * 1.2
          : -window.innerWidth * 1.2;
        const rotation = direction === 'right'
          ? MAX_ROTATION * 2
          : -MAX_ROTATION * 2;

        card.style.transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
        card.style.transform =
          `translate(${flyX}px, ${currentY}px) rotate(${rotation}deg)`;
        card.style.opacity = '0';

        topIndex++;
        updateCounter();

        const nextCard = getTopCard();
        if (nextCard) {
          nextCard.classList.add('is-top');
          nextCard.style.transition = 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)';
          nextCard.style.transform = 'translate(0, 0) scale(1)';
          setTimeout(() => { nextCard.style.transition = ''; }, 350);
        } else {
          try {
            localStorage.setItem(
              storageKey,
              JSON.stringify({ liked, disliked, ts: Date.now() })
            );
          } catch (_) {}

          setTimeout(() => showResult(liked, disliked), 400);
        }
      }

      function showLimitToast() {
        let toast = document.getElementById('limit-toast');
        if (!toast) {
          toast = document.createElement('div');
          toast.id = 'limit-toast';
          toast.className = 'limit-toast';
          toast.textContent = `Можно выбрать не больше ${MAX_LIKES} подарков`;
          deck.appendChild(toast);
        }
        toast.classList.add('is-visible');
        clearTimeout(toast._hideTimer);
        toast._hideTimer = setTimeout(() => {
          toast.classList.remove('is-visible');
        }, 1800);
      }

      function endDrag(e) {
        if (!isDragging) return;
        isDragging = false;

        if (currentX > THRESHOLD) flyAway('right');
        else if (currentX < -THRESHOLD) flyAway('left');
        else resetTopCard();

        currentX = 0;
        currentY = 0;
        pointerId = null;
      }

      deck.addEventListener('pointerdown', (e) => {
        const card = getTopCard();
        if (!card) return;
        if (isDragging) return;

        isDragging = true;
        pointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        currentX = 0;
        currentY = 0;
        card.style.transition = 'none';
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        currentX = e.clientX - startX;
        currentY = e.clientY - startY;
        updateTopCardTransform(currentX, currentY);
      });

      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
      window.addEventListener('touchend', endDrag);
      window.addEventListener('mouseup', endDrag);

      function showResult(likedIds, dislikedIds) {
        deck.hidden = true;
        deck.style.display = 'none';
        tinderTitle.hidden = true;
        result.hidden = false;
        result.style.display = 'flex';

        const likedPromos = likedIds
          .map((id) => promos.find((p) => p.id === id))
          .filter(Boolean);
        const dislikedPromos = dislikedIds
          .map((id) => promos.find((p) => p.id === id))
          .filter(Boolean);

        const likedHtml = likedPromos.length
          ? likedPromos.map((p) => renderItem(p, true)).join('')
          : '<div class="result-empty">Ты не выбрал ни одного подарка. Попробуй ещё раз?</div>';

        const dislikedHtml = dislikedPromos.length
          ? `<div class="result-section-label">Не подошло</div>
             <div class="result-list">${dislikedPromos.map((p) => renderItem(p, false)).join('')}</div>`
          : '';

        result.innerHTML = `
          <h2 class="result-title">Твои подарки 🎉</h2>
          <p class="result-subtitle">Покажи этот экран баристе</p>
          <div class="result-list">${likedHtml}</div>
          ${dislikedHtml}
          <div class="result-actions">
            <button class="result-btn secondary" id="restart-btn">Пройти заново</button>
            <button class="result-btn primary" id="done-btn">Готово</button>
          </div>
        `;

        document.getElementById('restart-btn').addEventListener('click', () => {
          try { localStorage.removeItem(storageKey); } catch (_) {}
          startTinder(promos);
        });

        document.getElementById('done-btn').addEventListener('click', () => {
          result.innerHTML = `
            <div class="result-empty">
              Спасибо! Покажи этот экран баристе —<br>и он применит твой подарок.
            </div>
          `;
        });
      }

      function renderItem(promo, isLiked) {
        const el = document.createElement('div');
        el.className = 'result-item ' + (isLiked ? 'is-liked' : 'is-disliked');

        const emoji = document.createElement('div');
        emoji.className = 'promo-emoji';
        emoji.textContent = promo.emoji || '🎁';

        const wrap = document.createElement('div');
        const title = document.createElement('p');
        title.className = 'promo-title';
        title.textContent = promo.title;
        const text = document.createElement('p');
        text.className = 'promo-text';
        text.textContent = promo.text;

        wrap.appendChild(title);
        wrap.appendChild(text);
        el.appendChild(emoji);
        el.appendChild(wrap);

        return el.outerHTML;
      }
    }
  }
})();