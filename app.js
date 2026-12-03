// Always enter at the top instead of restoring a previous browser position.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const resetScrollPosition = () => {
  const root = document.documentElement;
  const previousBehavior = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  requestAnimationFrame(() => { root.style.scrollBehavior = previousBehavior; });
};
resetScrollPosition();
window.addEventListener('pageshow', resetScrollPosition);

const content = window.PROM_CONTENT;
document.querySelectorAll('[data-content]').forEach(element => {
  if (content[element.dataset.content]) element.textContent = content[element.dataset.content];
});
const dialog = document.querySelector('#product-dialog');
document.querySelectorAll('[data-product]').forEach(button => button.addEventListener('click', () => {
  const product = content.products[button.dataset.product];
  document.querySelector('#dialog-title').textContent = product.title;
  document.querySelector('#dialog-description').textContent = product.description;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.showModal();
}));
dialog.querySelectorAll('button').forEach(button => button.addEventListener('click', () => dialog.close()));
dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });

const styleQuiz = document.querySelector('#style-quiz-form');
if (styleQuiz) {
  const faceLooks = {
    round: { advice: '圓臉可用 V 型領口、尖領或有明確肩線的剪裁拉出縱向感。', accessory: '細長領結、垂墜耳飾或有高度的髮型' },
    oval: { advice: '鵝蛋臉適合多數領型，可以從最想突出的個人風格開始選。', accessory: '幾何耳飾、經典領結或俐落側分髮型' },
    square: { advice: '方臉可嘗試圓弧翻領、垂墜布料或帶有曲線的領口，增加柔和層次。', accessory: '圓形胸針、弧形耳飾或帶弧度的髮型' },
    heart: { advice: '心形臉可用開領、平駁領或下方有份量的配件平衡臉部比例。', accessory: '短項鍊、口袋巾或下緣較有份量的耳飾' }
  };
  const moodLooks = {
    classic: { name: '午夜經典', color: '黑色 × 象牙白', accent: '#111111', suit: '黑色單排釦燕尾服，搭配白襯衫與俐落黑褲。', dress: '黑色 A 字長禮服，以緞面或絲絨增加燈光層次。', free: '黑色成套穿搭，加入象牙白內搭或不對稱剪裁。', extra: '銀色胸針或珍珠配件，鞋款維持簡潔' },
    romantic: { name: '復古浪漫', color: '酒紅 × 霧粉', accent: '#8e3347', suit: '酒紅西裝外套搭配深色長褲，以柔和材質降低正式感。', dress: '霧粉或酒紅垂墜禮服，選擇方領或柔和弧形領口。', free: '酒紅與霧粉層次混搭，利用薄紗、緞面或領巾增加流動感。', extra: '胸花、蝴蝶結或暖金色小型飾品' },
    spotlight: { name: '薄荷聚光', color: '薄荷藍 × 銀色', accent: '#2faaa5', suit: '深色西裝搭配薄荷藍領結或口袋巾，把亮點集中在上半身。', dress: '薄荷藍或銀色光澤禮服，利用乾淨剪裁讓色彩成為主角。', free: '銀色單品搭配薄荷藍配件，選一個焦點就足夠亮眼。', extra: '星芒胸針、金屬小包或銀色鞋款' },
    cool: { name: '深夜酷感', color: '海軍藍 × 黑色', accent: '#123954', suit: '深海軍藍雙排釦西裝，搭配黑色高領或無領襯衫。', dress: '深藍直筒或不對稱禮服，用俐落線條取代繁複裝飾。', free: '黑色連身褲或裙裝西裝，加入深藍層次與金屬細節。', extra: '黑色領巾、金屬戒指或尖頭鞋' }
  };
  const outfitNames = { suit: '西裝造型', dress: '禮服造型', free: '自由混搭' };
  const result = document.querySelector('#style-result');
  const setResult = (key, value) => { result.querySelector(`[data-result="${key}"]`).textContent = value; };

  styleQuiz.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(styleQuiz);
    const face = faceLooks[data.get('face')];
    const mood = moodLooks[data.get('mood')];
    const outfit = data.get('outfit');
    setResult('title', `${mood.name}・${outfitNames[outfit]}`);
    setResult('color', mood.color);
    setResult('outfit', mood[outfit]);
    setResult('face', face.advice);
    setResult('accessory', `${face.accessory}；${mood.extra}。`);
    result.style.setProperty('--look-accent', mood.accent);
    result.hidden = false;
    result.focus({ preventScroll: true });
  });

  document.querySelector('#surprise-look').addEventListener('click', () => {
    ['face', 'mood', 'outfit'].forEach(name => {
      const options = [...styleQuiz.querySelectorAll(`[name="${name}"]`)];
      options[Math.floor(Math.random() * options.length)].checked = true;
    });
    styleQuiz.requestSubmit();
  });
}
