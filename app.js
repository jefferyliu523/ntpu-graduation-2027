// Always enter at the top instead of restoring a previous browser position.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const resetScrollPosition = () => {
  if (location.hash) return;
  const root = document.documentElement;
  const previousBehavior = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  requestAnimationFrame(() => { root.style.scrollBehavior = previousBehavior; });
};
resetScrollPosition();
window.addEventListener('pageshow', resetScrollPosition);

const content = window.PROM_CONTENT || {};
document.querySelectorAll('[data-content]').forEach(element => {
  if (content[element.dataset.content]) element.textContent = content[element.dataset.content];
});
document.querySelectorAll('[data-purchase-link]').forEach(link => {
  if (content.purchaseUrl) {
    link.href = content.purchaseUrl;
    link.textContent = '前往購買 →';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.removeAttribute('aria-disabled');
  } else {
    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
    link.addEventListener('click', event => event.preventDefault());
  }
});
const dialog = document.querySelector('#product-dialog');
if (dialog) {
  document.querySelectorAll('[data-product]').forEach(button => button.addEventListener('click', () => {
    const product = content.products?.[button.dataset.product];
    if (!product) return;
    dialog.querySelector('#dialog-title').textContent = product.title;
    dialog.querySelector('#dialog-description').textContent = product.description;
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    dialog.showModal();
  }));
  dialog.querySelectorAll('button').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
}

