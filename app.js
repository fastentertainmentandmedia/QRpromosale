(function () {
  const cfg = window.SITE_CONFIG;
  if (!cfg) {
    document.body.innerHTML = '<p style="padding:20px">Конфигурация не загружена</p>';
    return;
  }

  // --- Брендинг ---
  document.title = cfg.brand.name + ' — Акции';
  document.getElementById('brand-name').textContent = cfg.brand.name;

  const logo = document.getElementById('logo');
  logo.src = cfg.brand.logo;
  logo.alt = cfg.brand.name;

  document.getElementById('favicon').href = cfg.brand.favicon;

  const root = document.documentElement;
  root.style.setProperty('--primary', cfg.brand.primaryColor);
  root.style.setProperty('--accent', cfg.brand.accentColor);

  // --- Фильтрация акций по дате ---
  const now = new Date();
  const activePromos = cfg.promos.filter((p) => new Date(p.expires) > now);

  const list = document.getElementById('promo-list');

  if (activePromos.length === 0) {
    list.innerHTML = '<p class="empty">Сейчас нет активных акций 😔</p>';
    return;
  }

  // --- Рендер карточек ---
  const cards = [];
  activePromos.forEach((promo) => {
    const card = document.createElement('article');
    card.className = 'promo-card';
    card.innerHTML = `
      <div class="promo-emoji">${promo.emoji || '🎁'}</div>
      <div>
        <h3 class="promo-title"></h3>
        <p class="promo-text"></p>
      </div>
    `;
    card.querySelector('.promo-title').textContent = promo.title;
    card.querySelector('.promo-text').textContent = promo.text;
    card.addEventListener('click', () => {
      card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    list.appendChild(card);
    cards.push(card);
  });

  // --- Эффект глубины: активная карточка — та, что ближе к центру ---
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          cards.forEach((c) => c.classList.remove('is-active'));
          entry.target.classList.add('is-active');
        }
      });
    },
    {
      root: list,
      rootMargin: '0px -35% 0px -35%',
      threshold: 0,
    }
  );

  cards.forEach((card) => observer.observe(card));

  // --- Старт не с первой карточки ---
  const startIndex = Math.min(cfg.initialCardIndex ?? 2, cards.length - 1);

  requestAnimationFrame(() => {
    const target = cards[startIndex];
    target.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
    cards.forEach((c) => c.classList.remove('is-active'));
    target.classList.add('is-active');
  });

  // --- «Резиновый» край карусели ---
  //
  // Когда пользователь тянет за пределы скролла, лента сдвигается
  // на ограниченное расстояние с сопротивлением, затем упруго возвращается.
  // Сдвигаем сам .promo-scroller, а не .promo-list — так overflow: hidden
  // у скроллера не обрезает эффект.
  const scroller = document.querySelector('.promo-scroller');

  const MAX_PULL = 140;         // максимум сдвига в px
  const RESISTANCE = 0.65;      // сопротивление (1 = палец 1:1)
  const RETURN_DURATION = 420;  // мс на возврат

  let pointerStartX = null;
  let isDragging = false;
  let edgeOffset = 0;

  function maxScroll() {
    return list.scrollWidth - list.clientWidth;
  }

  function applyEdge(offset) {
    edgeOffset = offset;
    scroller.style.transition = 'none';
    scroller.style.transform = offset === 0 ? '' : `translateX(${offset}px)`;
  }

  function releaseEdge() {
    if (edgeOffset === 0) return;
    scroller.style.transition = `transform ${RETURN_DURATION}ms cubic-bezier(0.22, 1.4, 0.36, 1)`;
    scroller.style.transform = '';
    setTimeout(() => {
      scroller.style.transition = '';
    }, RETURN_DURATION + 30);
    edgeOffset = 0;
  }

  list.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerStartX = e.clientX;
    isDragging = true;
    list.style.cursor = 'grabbing';
  });

  list.addEventListener('pointermove', (e) => {
    if (!isDragging || pointerStartX === null) return;

    const dx = e.clientX - pointerStartX;
    const scroll = list.scrollLeft;
    const max = maxScroll();

    // Тянем вправо в начале
    if (scroll <= 0 && dx > 0) {
      e.preventDefault();
      applyEdge(Math.min(dx * RESISTANCE, MAX_PULL));
      return;
    }

    // Тянем влево в конце
    if (scroll >= max && dx < 0) {
      e.preventDefault();
      applyEdge(Math.max(dx * RESISTANCE, -MAX_PULL));
      return;
    }

    if (edgeOffset !== 0) applyEdge(0);
  });

  function endDrag() {
    if (!isDragging) return;
    isDragging = false;
    pointerStartX = null;
    list.style.cursor = '';
    releaseEdge();
  }

  list.addEventListener('pointerup', endDrag);
  list.addEventListener('pointercancel', endDrag);
  list.addEventListener('pointerleave', endDrag);
})();