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

  // ── SVG-иконки для аудиокнопки ──────────────────────────
  const PLAY_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
  const ARROW_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function plural(n, forms) {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function normalizeQuizzes(cfg) {
    const raw = cfg.quizzes;
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];

    return list
      .map((quiz, index) => {
        const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
        return {
          ...quiz,
          id: quiz.id || `quiz-${index + 1}`,
          title: quiz.title || `Викторина ${index + 1}`,
          description: quiz.description || '',
          emoji: quiz.emoji || '❓',
          cover: quiz.cover || '',
          questions,
        };
      })
      .filter((quiz) => quiz.questions.length > 0);
  }

  function getCorrectAnswer(question) {
    const value = question.answer;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return ['yes', 'true', '1', 'да', 'верно'].includes(normalized);
    }
    return Boolean(value);
  }

  function getAnswerLabel(value) {
    return value ? 'Да' : 'Нет';
  }

  function getScoreMessage(correct, total) {
    const ratio = total ? correct / total : 0;
    if (ratio === 1) return 'Идеально! Все ответы верные 🎉';
    if (ratio >= 0.75) return 'Отличный результат!';
    if (ratio >= 0.5) return 'Неплохо! Посмотри, что можно улучшить.';
    return 'Ничего страшного — правильные ответы ниже.';
  }

  // ── Карусель викторин: drag + snap + «резина» на краях ──
  function setupCarouselDrag(carousel, track, onActivate) {
    const SNAP_TRANSITION = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
    const RUBBER_COEFFICIENT = 0.55;
    const MAX_RUBBER_RATIO = 0.35;
    const TAP_THRESHOLD = 6;

    let minX = 0;
    let x = 0;
    let isDragging = false;
    let pointerId = null;
    let startPointerX = 0;
    let startPointerY = 0;
    let startX = 0;
    let lastPointerX = 0;
    let lastTime = 0;
    let velocity = 0;
    let moved = false;
    let downTarget = null;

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
      startPointerY = e.clientY;
      lastTime = performance.now();
      velocity = 0;
      moved = false;
      downTarget = e.target;

      // Если snap-анимация ещё доигрывает — подхватываем текущую позицию.
      try {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(track).transform);
        x = matrix.m41;
      } catch (_) {}

      startX = x;
      // Фиксируем текущую визуальную позицию, чтобы не было рывка,
      // если пользователь схватил карточку во время snap-анимации.
      applyX(x, false);

      try {
        carousel.setPointerCapture(e.pointerId);
      } catch (_) {}
    }

    function moveDrag(e) {
      if (!isDragging || e.pointerId !== pointerId) return;

      if (
        Math.abs(e.clientX - startPointerX) > TAP_THRESHOLD ||
        Math.abs(e.clientY - startPointerY) > TAP_THRESHOLD
      ) {
        moved = true;
      }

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

      const shouldActivate = !moved;
      const target = downTarget;
      const wasTap = !moved;

      isDragging = false;
      pointerId = null;
      downTarget = null;

      if (x > 0) {
        applyX(0, true);
      } else if (x < minX) {
        applyX(minX, true);
      } else {
        const projected = Math.max(minX, Math.min(0, x + velocity * 220));
        applyX(nearestSnap(projected), true);
      }

      if (wasTap && shouldActivate && target) {
        const card = target.closest('.carousel-card');
        const isInteractive = target.closest(
          'button, a, input, textarea, select'
        );
        if (card && !isInteractive && typeof onActivate === 'function') {
          onActivate(card);
        }
      }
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

  // ── 3. Рендер ───────────────────────────────────────────
  function render(cfg) {
    const quizzes = normalizeQuizzes(cfg);

    document.title = cfg.brand.name + ' — Викторины';
    document.getElementById('brand-name').textContent = cfg.brand.name;

    const logoBox = document.getElementById('logo-box');
    const logo = document.getElementById('logo');
    if (cfg.brand.logo) {
      logoBox.hidden = false;
      logo.src = cfg.brand.logo;
      logo.alt = cfg.brand.name;
    } else {
      logoBox.hidden = true;
      logo.removeAttribute('src');
    }

    document.getElementById('favicon').href = cfg.brand.favicon;

    const root = document.documentElement;
    root.style.setProperty('--primary', cfg.brand.primaryColor);
    root.style.setProperty('--accent', cfg.brand.accentColor);

    const sectionTitle = document.getElementById('section-title');
    sectionTitle.textContent = quizzes.length === 1
      ? 'Викторина'
      : 'Выбери викторину';

    // ── Элементы оверлея ──────────────────────────────────
    const overlay = document.getElementById('quiz-overlay');
    const closeBtn = document.getElementById('quiz-close');
    const quizHead = document.getElementById('quiz-head');
    const quizTitle = document.getElementById('quiz-title');
    const quizCurrent = document.getElementById('quiz-current');
    const quizTotal = document.getElementById('quiz-total');
    const progressFill = document.getElementById('quiz-progress-fill');
    const deck = document.getElementById('quiz-deck');
    const result = document.getElementById('quiz-result');

    let dragController = null;
    let currentAudio = null;
    let currentAudioButton = null;

    // ── Аудио ─────────────────────────────────────────────
    function setAudioButtonState(button, playing) {
      if (!button) return;

      button.classList.toggle('is-playing', playing);
      const icon = button.querySelector('.audio-btn__icon');
      const label = button.querySelector('.audio-btn__text');

      if (icon) icon.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
      if (label) label.textContent = playing ? 'Пауза' : 'Прослушать';
      button.setAttribute(
        'aria-label',
        playing ? 'Поставить аудио на паузу' : 'Прослушать вопрос'
      );
    }

    function stopAudio() {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      }
      currentAudio = null;
      currentAudioButton = null;
    }

    function toggleAudio(audioEl, button) {
      if (currentAudio === audioEl) {
        if (audioEl.paused) {
          audioEl.play().catch(() => setAudioButtonState(button, false));
        } else {
          audioEl.pause();
        }
        return;
      }

      stopAudio();
      currentAudio = audioEl;
      currentAudioButton = button;
      audioEl.currentTime = 0;

      audioEl.play().catch(() => {
        if (currentAudio === audioEl) {
          currentAudio = null;
          currentAudioButton = null;
        }
        setAudioButtonState(button, false);
      });
    }

    // ── Карточка викторины в карусели ─────────────────────
    function createQuizCard(quiz) {
      const card = document.createElement('div');
      card.className = 'carousel-card quiz-card';
      card.dataset.quizId = quiz.id;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');

      const cover = document.createElement('div');
      cover.className = 'quiz-card__cover';

      if (quiz.cover) {
        const img = document.createElement('img');
        img.src = quiz.cover;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        cover.appendChild(img);
      } else {
        const emoji = document.createElement('span');
        emoji.className = 'quiz-card__emoji';
        emoji.textContent = quiz.emoji;
        cover.appendChild(emoji);
      }

      const body = document.createElement('div');
      body.className = 'quiz-card__body';

      const title = document.createElement('h3');
      title.className = 'quiz-card__title';
      title.textContent = quiz.title;
      body.appendChild(title);

      if (quiz.description) {
        const description = document.createElement('p');
        description.className = 'quiz-card__text';
        description.textContent = quiz.description;
        body.appendChild(description);
      }

      const meta = document.createElement('span');
      meta.className = 'quiz-card__meta';
      meta.textContent =
        `${quiz.questions.length} ` +
        plural(quiz.questions.length, ['вопрос', 'вопроса', 'вопросов']);
      body.appendChild(meta);

      const cta = document.createElement('span');
      cta.className = 'quiz-card__cta';
      cta.innerHTML = `Начать ${ARROW_ICON}`;

      card.appendChild(cover);
      card.appendChild(body);
      card.appendChild(cta);

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openQuiz(quiz);
        }
      });

      return card;
    }

    // ── Главная карусель ──────────────────────────────────
    const carousel = document.getElementById('carousel');
    carousel.innerHTML = '';

    if (quizzes.length === 0) {
      carousel.innerHTML =
        '<p class="carousel-empty">Сейчас нет доступных викторин 😔</p>';
    } else {
      const track = document.createElement('div');
      track.className = 'carousel-track';
      if (quizzes.length === 1) track.classList.add('is-single');

      quizzes.forEach((quiz) => {
        track.appendChild(createQuizCard(quiz));
      });

      carousel.appendChild(track);
      setupCarouselDrag(carousel, track, (card) => {
        const quiz = quizzes.find((item) => item.id === card.dataset.quizId);
        if (quiz) openQuiz(quiz);
      });
    }

    // ── Карточка вопроса ──────────────────────────────────
    function createQuestionCard(question, index) {
      const card = document.createElement('div');
      card.className = 'question-card';

      card.innerHTML = `
        <span class="answer-badge answer-badge--yes" aria-hidden="true">ДА</span>
        <span class="answer-badge answer-badge--no" aria-hidden="true">НЕТ</span>
        <div class="question-card__content">
          <p class="question-card__eyebrow">Вопрос ${index + 1}</p>
          <h3 class="question-card__text"></h3>
          <div class="question-card__media" hidden></div>
          <button class="audio-btn" type="button" hidden>
            <span class="audio-btn__icon" aria-hidden="true">${PLAY_ICON}</span>
            <span class="audio-btn__text">Прослушать</span>
          </button>
        </div>
        <div class="question-card__hint">
          <span>← Нет</span>
          <span>Да →</span>
        </div>
      `;

      card.querySelector('.question-card__text').textContent =
        question.text || 'Вопрос';

      if (question.image) {
        const media = card.querySelector('.question-card__media');
        media.hidden = false;

        const img = document.createElement('img');
        img.src = question.image;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        media.appendChild(img);
      }

      if (question.audio) {
        const button = card.querySelector('.audio-btn');
        button.hidden = false;

        const audioEl = new Audio(question.audio);
        audioEl.preload = 'metadata';

        button.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleAudio(audioEl, button);
        });

        audioEl.addEventListener('play', () => {
          setAudioButtonState(button, true);
        });
        audioEl.addEventListener('pause', () => {
          setAudioButtonState(button, false);
        });
        audioEl.addEventListener('ended', () => {
          setAudioButtonState(button, false);
          if (currentAudio === audioEl) {
            currentAudio = null;
            currentAudioButton = null;
          }
        });
      }

      return card;
    }

    // ── Экран результата ──────────────────────────────────
    function renderResultItem(item) {
      const el = document.createElement('div');
      el.className =
        'result-item ' + (item.isCorrect ? 'is-correct' : 'is-wrong');

      const mark = document.createElement('span');
      mark.className = 'result-item__mark';
      mark.textContent = item.isCorrect ? '✓' : '✕';

      const body = document.createElement('div');
      body.className = 'result-item__body';

      const question = document.createElement('p');
      question.className = 'result-item__question';
      question.textContent = item.question.text || 'Вопрос';

      const answer = document.createElement('p');
      answer.className = 'result-item__answer';
      answer.innerHTML =
        `Твой ответ: <b>${getAnswerLabel(item.answer)}</b>` +
        ` · Правильно: <b>${getAnswerLabel(item.correctAnswer)}</b>`;

      body.appendChild(question);
      body.appendChild(answer);

      if (item.question.explanation) {
        const explanation = document.createElement('p');
        explanation.className = 'result-item__explanation';
        explanation.textContent = item.question.explanation;
        body.appendChild(explanation);
      }

      el.appendChild(mark);
      el.appendChild(body);

      return el.outerHTML;
    }

    function showResult(quiz, answers) {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }
      stopAudio();

      deck.hidden = true;
      deck.style.display = 'none';
      quizHead.hidden = true;
      result.hidden = false;
      result.style.display = 'flex';

      const items = answers.map(({ question, answer }) => {
        const correctAnswer = getCorrectAnswer(question);
        return {
          question,
          answer,
          correctAnswer,
          isCorrect: answer === correctAnswer,
        };
      });

      const correctItems = items.filter((item) => item.isCorrect);
      const wrongItems = items.filter((item) => !item.isCorrect);
      const total = items.length;
      const correctCount = correctItems.length;
      const percent = total ? Math.round((correctCount / total) * 100) : 0;

      const wrongHtml = wrongItems.length
        ? wrongItems.map(renderResultItem).join('')
        : '<div class="result-empty">Неправильных ответов нет 🎉</div>';

      const correctHtml = correctItems.length
        ? correctItems.map(renderResultItem).join('')
        : '<div class="result-empty">Пока ни одного правильного ответа.</div>';

      result.innerHTML = `
        <h2 class="result-title">Результат</h2>

        <div class="result-hero">
          <div class="result-hero__ring" style="--score:${percent}">
            <div class="result-hero__ring-inner">
              <span class="result-hero__score">${correctCount}<small>/${total}</small></span>
              <span class="result-hero__label">${percent}%</span>
            </div>
          </div>
          <p class="result-hero__message">${getScoreMessage(correctCount, total)}</p>
        </div>

        <div class="result-section-label">Неправильные ответы</div>
        <div class="result-list">${wrongHtml}</div>

        <div class="result-section-label">Правильные ответы</div>
        <div class="result-list">${correctHtml}</div>

        <div class="result-actions">
          <button class="result-btn primary" id="quiz-done-btn" type="button">Закрыть</button>
        </div>
      `;

      const doneBtn = document.getElementById('quiz-done-btn');
      if (doneBtn) doneBtn.addEventListener('click', closeQuiz);
    }

    // ── Прохождение викторины ─────────────────────────────
    function startQuiz(quiz) {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }
      stopAudio();

      deck.innerHTML = '';
      deck.hidden = false;
      deck.style.display = '';
      result.innerHTML = '';
      result.hidden = true;
      result.style.display = '';
      quizHead.hidden = false;
      quizTitle.textContent = quiz.title;

      const questions = quiz.questions;
      quizCurrent.textContent = '1';
      quizTotal.textContent = String(questions.length);
      progressFill.style.width = `${(1 / questions.length) * 100}%`;

      const cards = questions.map((question, index) =>
        createQuestionCard(question, index)
      );

      for (let i = cards.length - 1; i >= 0; i--) {
        deck.appendChild(cards[i]);
      }

      const answers = [];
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
      let suppressClick = false;

      dragController = new AbortController();
      const { signal } = dragController;

      const getThreshold = () =>
        Math.min(110, Math.max(64, deck.clientWidth * 0.26));

      function getTopCard() {
        return cards[topIndex] || null;
      }

      function updateProgress() {
        const current = Math.min(topIndex + 1, questions.length);
        quizCurrent.textContent = String(current);
        progressFill.style.width = `${(current / questions.length) * 100}%`;
      }

      function setBadges(card, dx) {
        if (!card) return;

        const threshold = getThreshold();
        const yes = card.querySelector('.answer-badge--yes');
        const no = card.querySelector('.answer-badge--no');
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

          // Карточки в глубине колоды не должны попадать в фокус
          // и озвучиваться скринридерами.
          const isActive = depth === 0;
          if ('inert' in card) card.inert = !isActive;
          card.setAttribute('aria-hidden', isActive ? 'false' : 'true');

          if (depth < 0) return;

          if (depth > 2) {
            card.style.opacity = '0';
            card.style.pointerEvents = 'none';
            return;
          }

          const y = depth * 10;
          const scale = 1 - depth * 0.05;

          card.style.transform =
            `translate3d(0, ${y}px, 0) scale(${scale})`;
          card.style.opacity = '1';
          card.style.zIndex = String(100 - depth);
          card.style.pointerEvents = isActive ? 'auto' : 'none';
          card.classList.toggle('is-top', isActive);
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
            `translate3d(0, ${10 * (1 - progress)}px, 0) scale(${0.95 + 0.05 * progress})`;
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
          next.style.transform = 'translate3d(0, 10px, 0) scale(0.95)';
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
        const question = questions[topIndex];
        if (!card || !question) return;

        isAnimating = true;
        answers.push({
          question,
          answer: direction === 'right',
        });

        stopAudio();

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

        promoteNext();
        updateProgress();

        const finished = topIndex >= cards.length;

        if (finished) {
          setTimeout(() => showResult(quiz, answers), 430);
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

        // Страховка на случай, если click после свайпа так и не придёт.
        if (suppressClick) {
          setTimeout(() => {
            suppressClick = false;
          }, 400);
        }
      }

      cards.forEach((card) => {
        card.style.transition = 'none';
      });

      layoutStack();
      updateProgress();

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
        suppressClick = false;
        lastT = performance.now();

        card.style.transition = 'none';

        // С кнопки тоже можно начать свайп. Захват указателя в этом случае
        // не берём, чтобы не сломать обычный тап по кнопке.
        const control = e.target.closest(
          'button, a, input, textarea, select'
        );
        if (!control) {
          try {
            card.setPointerCapture(e.pointerId);
          } catch (_) {}
        }
      }, { signal });

      // Если начали свайп с кнопки, после него не даём сработать клику.
      deck.addEventListener('click', (e) => {
        if (!suppressClick) return;
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
      }, { capture: true, signal });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging || e.pointerId !== pointerId) return;

        currentX = e.clientX - startX;
        currentY = e.clientY - startY;

        if (Math.abs(currentX) > 8 || Math.abs(currentY) > 8) {
          suppressClick = true;
        }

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
    }

    function openQuiz(quiz) {
      overlay.hidden = false;
      startQuiz(quiz);
    }

    function closeQuiz() {
      if (dragController) {
        dragController.abort();
        dragController = null;
      }
      stopAudio();

      overlay.hidden = true;
      deck.innerHTML = '';
      deck.hidden = false;
      deck.style.display = '';
      result.innerHTML = '';
      result.hidden = true;
      result.style.display = '';
      quizHead.hidden = false;
      quizTitle.textContent = '';
      quizCurrent.textContent = '1';
      quizTotal.textContent = '1';
      progressFill.style.width = '0%';
    }

    closeBtn.addEventListener('click', closeQuiz);
  }
})();
