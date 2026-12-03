(() => {
  const mount = document.querySelector('[data-countdown]');
  const countdowns = window.PROM_CONTENT?.countdowns;
  if (!mount || !Array.isArray(countdowns) || countdowns.length < 2) return;

  const units = [
    ['days', '天'],
    ['hours', '時'],
    ['minutes', '分'],
    ['seconds', '秒']
  ];

  mount.innerHTML = `
    <div class="countdown-heading">
      <div>
        <p class="eyebrow">COUNTING DOWN TO GOODBYE</p>
        <h2>離校之前，<br>還有兩個日子值得倒數。</h2>
      </div>
      <p>把最後一次下課、最後一張合照，<br>和最後一支舞，都好好記住。</p>
    </div>
    <div class="countdown-grid">
      ${countdowns.map((item) => `
        <article class="countdown-card countdown-${item.key}" data-countdown-card="${item.key}" data-target="${item.target}">
          <div class="countdown-card-head">
            <div><span>${item.eyebrow}</span><h3>${item.title}</h3></div>
            <time datetime="${item.target}">${item.dateLabel}</time>
          </div>
          <div class="countdown-units" aria-label="${item.title}">
            ${units.map(([key, label]) => `<div><strong data-unit="${key}">00</strong><span>${label}</span></div>`).join('')}
          </div>
          <p class="countdown-ended" hidden>就是今天。把這一刻留給我們。</p>
        </article>
      `).join('')}
    </div>
    <p class="countdown-caption">THE LAST DANCE → GRADUATION DAY · 青春的最後兩個倒數</p>
  `;

  const format = new Intl.NumberFormat('zh-TW', { minimumIntegerDigits: 2 });

  function updateCard(card) {
    const remaining = new Date(card.dataset.target).getTime() - Date.now();
    const ended = remaining <= 0;
    const value = Math.max(0, remaining);
    const values = {
      days: Math.floor(value / 86400000),
      hours: Math.floor(value / 3600000) % 24,
      minutes: Math.floor(value / 60000) % 60,
      seconds: Math.floor(value / 1000) % 60
    };

    Object.entries(values).forEach(([key, number]) => {
      const element = card.querySelector(`[data-unit="${key}"]`);
      if (element) element.textContent = key === 'days' ? String(number) : format.format(number);
    });
    card.querySelector('.countdown-units').hidden = ended;
    card.querySelector('.countdown-ended').hidden = !ended;
  }

  const cards = [...mount.querySelectorAll('[data-countdown-card]')];
  const update = () => cards.forEach(updateCard);
  update();
  window.setInterval(update, 1000);
})();
