const ticketTrigger = document.querySelector('[data-ticket-info]');
if (ticketTrigger) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ticket-modal';
  dialog.setAttribute('aria-labelledby', 'ticket-info-title');
  dialog.innerHTML = `
    <article>
      <p>✦ NTPU GRADUATION PROM 2027</p>
      <h2 id="ticket-info-title">舞會紀念票根</h2>
      <dl>
        <div><dt>活動日期</dt><dd data-ticket-field="date"></dd></div>
        <div><dt>活動地點</dt><dd data-ticket-field="venue"></dd></div>
        <div><dt>活動對象</dt><dd data-ticket-field="audience"></dd></div>
        <div><dt>穿搭靈感</dt><dd data-ticket-field="dress"></dd></div>
      </dl>
      <p>入場資格與驗票方式以主辦單位公告為準。</p>
    </article>
    <form class="mast-actions" method="dialog">
      <a href="registration.html">前往報名 →</a><button>關閉票根</button>
    </form>`;
  dialog.querySelectorAll('[data-ticket-field]').forEach(field => {
    field.textContent = window.PROM_CONTENT?.[field.dataset.ticketField] || '待公布';
  });
  document.body.append(dialog);
  ticketTrigger.addEventListener('click', () => dialog.showModal());
}
