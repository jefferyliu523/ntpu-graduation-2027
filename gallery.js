(() => {
  const mount = document.querySelector('[data-photo-gallery]');
  const photos = window.PROM_CONTENT?.galleryPhotos;
  if (!mount || !Array.isArray(photos) || photos.length === 0) {
    if (mount) mount.hidden = true;
    return;
  }

  const total = photos.length;
  let currentIndex = 0;

  // 標題列與頁碼
  const head = document.createElement('div');
  head.className = 'gallery-head';

  const titleWrap = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'PROM GALLERY / 活動照片';
  const heading = document.createElement('h2');
  heading.textContent = '精彩瞬間';
  titleWrap.append(eyebrow, heading);

  const counter = document.createElement('span');
  counter.className = 'gallery-counter';
  counter.setAttribute('aria-live', 'polite');

  head.append(titleWrap);
  if (total > 1) head.append(counter);

  // 單張照片輪播舞台
  const stage = document.createElement('div');
  stage.className = 'gallery-stage';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'gallery-nav gallery-prev';
  prevBtn.setAttribute('aria-label', '上一張照片');
  prevBtn.textContent = '‹';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'gallery-nav gallery-next';
  nextBtn.setAttribute('aria-label', '下一張照片');
  nextBtn.textContent = '›';

  const track = document.createElement('div');
  track.className = 'gallery-track';
  track.tabIndex = 0;
  track.setAttribute('role', 'region');
  track.setAttribute('aria-roledescription', 'carousel');
  track.setAttribute('aria-label', '活動照片輪播');

  photos.forEach((photo, idx) => {
    const slide = document.createElement('figure');
    slide.className = 'gallery-slide';

    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.alt || `第 ${idx + 1} 張照片`;
    img.loading = idx === 0 ? 'eager' : 'lazy';
    img.draggable = false;

    slide.append(img);
    track.append(slide);
  });

  if (total > 1) stage.append(prevBtn);
  stage.append(track);
  if (total > 1) stage.append(nextBtn);

  // 照片說明文字
  const captionEl = document.createElement('p');
  captionEl.className = 'gallery-caption';

  // 底部指示點
  const dotsWrap = document.createElement('div');
  dotsWrap.className = 'gallery-dots';
  dotsWrap.setAttribute('role', 'tablist');
  dotsWrap.setAttribute('aria-label', '選擇照片');

  const dotButtons = photos.map((_, idx) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'gallery-dot';
    dot.setAttribute('aria-label', `切換到第 ${idx + 1} 張照片`);
    dot.addEventListener('click', () => goTo(idx));
    dotsWrap.append(dot);
    return dot;
  });

  mount.append(head, stage, captionEl);
  if (total > 1) mount.append(dotsWrap);

  function updateUI() {
    counter.textContent = `${currentIndex + 1} / ${total}`;
    const text = photos[currentIndex]?.caption || '';
    captionEl.textContent = text;
    captionEl.hidden = !text;
    dotButtons.forEach((dot, idx) => {
      dot.setAttribute('aria-current', idx === currentIndex ? 'true' : 'false');
    });
  }

  function goTo(index) {
    const target = ((index % total) + total) % total;
    currentIndex = target;
    track.scrollTo({ left: target * track.clientWidth, behavior: 'smooth' });
    updateUI();
  }

  prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
  nextBtn.addEventListener('click', () => goTo(currentIndex + 1));

  // 鍵盤左右鍵切換
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(currentIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(currentIndex + 1);
    }
  });

  // 手機原生左右滑動時同步頁碼與圓點
  let scrollRaf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = requestAnimationFrame(() => {
      const width = track.clientWidth;
      if (width <= 0) return;
      const idx = Math.round(track.scrollLeft / width);
      if (idx !== currentIndex && idx >= 0 && idx < total) {
        currentIndex = idx;
        updateUI();
      }
    });
  }, { passive: true });

  // 電腦滑鼠左鍵左右拖曳切換
  let dragStartX = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || total <= 1) return;
    dragStartX = e.clientX;
    track.classList.add('is-dragging');
  });

  const finishDrag = (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    dragStartX = null;
    track.classList.remove('is-dragging');
    if (Math.abs(dx) > 45) {
      goTo(currentIndex + (dx < 0 ? 1 : -1));
    }
  };

  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);
  track.addEventListener('pointerleave', finishDrag);

  window.addEventListener('resize', () => {
    track.scrollTo({ left: currentIndex * track.clientWidth, behavior: 'auto' });
  });

  updateUI();
})();
