(() => {
  const header = document.querySelector('header .nav');
  const brand = header?.querySelector(':scope > .brand');
  const switchLink = header?.querySelector('nav a.decor-return, nav a[href$="sk-decor/"]');
  if (!brand || !switchLink) return;

  const brands = document.createElement('div');
  brands.className = 'header-brands';
  brand.before(brands);
  brands.append(brand, switchLink);
})();

const form = document.querySelector('#quote');
if (form) {
  const service = document.querySelector('#service');
  const requested = new URLSearchParams(location.search).get('solucao');
  if ([...service.options].some(option => option.value === requested)) service.value = requested;
  const model = document.querySelector('#gate-model');
  const reference = new URLSearchParams(location.search).get('modelo') || '';
  if (/^(?:AMI(?:10(?:0[1-9]|[12][0-9]|3[0-2])|20(?:0[1-8]|1[7-9]|2[0-4])|30(?:0[1-9]|1[0-9]|20))|Exemplo [1-6])$/.test(reference)) model.value = reference;
  function hasModel() {
    return ['Portões eléctricos', 'Serralharia'].includes(service.value);
  }
  function updateReference() {
    document.querySelector('#gate-reference').hidden = !hasModel();
  }
  service.addEventListener('change', updateReference);
  updateReference();
  const output = document.querySelector('#quote-text');
  const status = document.querySelector('#status');
  const whatsapp = document.querySelector('#quote-whatsapp');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const details = document.querySelector('#details').value.trim();
    output.value = 'Olá, SK Corporation. Gostaria de solicitar uma cotação para ' + service.value + (hasModel() && model.value.trim() ? ' (modelo: ' + model.value.trim() + ')' : '') + '.' + (details ? '\n\n' + details : '');
    document.querySelector('#message').hidden = false;
    status.textContent = '';
    whatsapp.href = 'https://wa.me/258873803866?text=' + encodeURIComponent(output.value);
    whatsapp.focus();
    whatsapp.click();
  });
  document.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'Mensagem copiada.';
    } catch {
      output.focus();
      output.select();
      status.textContent = 'Texto seleccionado. Prima Ctrl+C ou use a opção Copiar.';
    }
  });
}


const gatePreview = document.querySelector('#gate-preview');
if (gatePreview && typeof gatePreview.showModal === 'function') {
  const enlargedImage = gatePreview.querySelector('img');
  document.querySelectorAll('.gate-photo').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      enlargedImage.src = link.href;
      enlargedImage.alt = link.querySelector('img').alt;
      gatePreview.showModal();
    });
  });
  gatePreview.querySelector('button').addEventListener('click', () => gatePreview.close());
  gatePreview.addEventListener('close', () => enlargedImage.removeAttribute('src'));
}

const homeLink = document.querySelector('[data-home-link]');
const aboutLink = document.querySelector('[data-about-link]');
const aboutSection = document.querySelector('#quem-somos');
if (homeLink && aboutLink && aboutSection) {
  const header = document.querySelector('header');
  let frame = 0;

  function updateActiveHomeLink() {
    frame = 0;
    const bounds = aboutSection.getBoundingClientRect();
    const visibleTop = header?.getBoundingClientRect().bottom ?? 0;
    const readingLine = visibleTop + (window.innerHeight - visibleTop) * 0.3;
    if (bounds.top <= readingLine && bounds.bottom > visibleTop) {
      homeLink.removeAttribute('aria-current');
      aboutLink.setAttribute('aria-current', 'location');
    } else {
      aboutLink.removeAttribute('aria-current');
      homeLink.setAttribute('aria-current', 'page');
    }
  }

  function scheduleActiveLinkUpdate() {
    if (!frame) frame = window.requestAnimationFrame(updateActiveHomeLink);
  }

  updateActiveHomeLink();
  window.addEventListener('scroll', scheduleActiveLinkUpdate, { passive: true });
  window.addEventListener('resize', scheduleActiveLinkUpdate);
  window.addEventListener('hashchange', scheduleActiveLinkUpdate);
  window.addEventListener('pageshow', scheduleActiveLinkUpdate);
}

(() => {
  const main = document.querySelector('main');
  const dialog = document.createElement('dialog');
  if (!main || typeof dialog.showModal !== 'function') return;

  const storageKey = 'sk-quote-cart-v1';
  const whatsapp = 'https://wa.me/258873803866?text=';
  let items = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) {
      items = saved.filter(item => item && typeof item.name === 'string' &&
        ['SK Corporation', 'SK Decor'].includes(item.brand) &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <= 999);
    }
  } catch {
    // The cart still works during this visit if browser storage is unavailable.
  }

  const opener = document.createElement('button');
  opener.className = 'button quote-cart-open';
  opener.type = 'button';
  opener.setAttribute('aria-haspopup', 'dialog');
  dialog.className = 'quote-cart';
  dialog.setAttribute('aria-labelledby', 'quote-cart-title');
  dialog.innerHTML = `
    <form method="dialog" class="quote-cart-header">
      <h2 id="quote-cart-title">Carrinho de cota&ccedil;&atilde;o</h2>
      <button type="submit" class="button quote-outline" autofocus>Fechar</button>
    </form>
    <p data-cart-empty>Adicione itens dos cat&aacute;logos para preparar o seu pedido.</p>
    <ul data-cart-items></ul>
    <details class="quote-registration">
      <summary>Cadastre-se e ganhe 10% no primeiro or&ccedil;amento</summary>
      <p>O desconto incide sobre o valor total. Envie os dados pelo WhatsApp para a equipa confirmar o cadastro.</p>
      <form data-cart-registration>
        <label>Nome completo <input name="customer" autocomplete="name" required maxlength="100"></label>
        <label>N&uacute;mero de WhatsApp <input name="phone" type="tel" autocomplete="tel" required maxlength="24"></label>
        <button type="submit" class="button">Enviar cadastro pelo WhatsApp</button>
      </form>
    </details>
    <div data-cart-send hidden>
      <label>Detalhes do pedido (opcional)
        <textarea rows="2" maxlength="750"></textarea>
      </label>
      <a class="button" data-cart-whatsapp target="_blank" rel="noopener">Pedir cota&ccedil;&atilde;o pelo WhatsApp</a>
    </div>`;
  const feedback = document.createElement('div');
  feedback.className = 'quote-cart-feedback';
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  document.body.append(opener, dialog, feedback);

  const list = dialog.querySelector('[data-cart-items]');
  const empty = dialog.querySelector('[data-cart-empty]');
  const send = dialog.querySelector('[data-cart-send]');
  const details = send.querySelector('textarea');
  const submit = send.querySelector('a');
  const registration = dialog.querySelector('.quote-registration');
  const registrationForm = registration.querySelector('form');
  const registrationButton = registrationForm.querySelector('button');
  const customerName = registrationForm.elements.customer;
  const customerPhone = registrationForm.elements.phone;
  let feedbackTimer;

  registrationForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = customerName.value.trim();
    const phone = customerPhone.value.trim();
    customerName.setCustomValidity(name ? '' : 'Indique o seu nome.');
    customerPhone.setCustomValidity(/^\+?[\d ()-]+$/.test(phone) && phone.replace(/\D/g, '').length >= 8
      ? '' : 'Indique um n\u00famero de WhatsApp v\u00e1lido.');
    if (!registrationForm.reportValidity()) return;

    const digits = phone.replace(/\D/g, '');
    const reference = 'SK-' + (digits.length === 9 ? '258' + digits : digits);
    const message = 'Ol\u00e1! Gostaria de me cadastrar na SK Corporation / SK Decor e solicitar ' +
      '10% de desconto no valor total do meu primeiro or\u00e7amento.\n\n' +
      'Refer\u00eancia do cadastro: ' + reference + '\nNome: ' + name + '\nWhatsApp: ' + phone +
      (items.length ? '\n\n' + quoteMessage() : '');
    window.open(whatsapp + encodeURIComponent(message), '_blank', 'noopener');
  });
  for (const field of [customerName, customerPhone]) {
    field.addEventListener('input', () => field.setCustomValidity(''));
  }

  function quoteMessage() {
    const lines = items.map(item => '- ' + item.quantity + ' x ' + item.name + ' (' + item.brand + ')');
    const note = details.value.trim();
    return 'Gostaria de pedir uma cota\u00e7\u00e3o para os seguintes itens:\n\n' +
      lines.join('\n') + (note ? '\n\nDetalhes: ' + note : '');
  }

  function refreshLink() {
    submit.href = whatsapp + encodeURIComponent('Ol\u00e1! ' + quoteMessage());
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(items)); } catch {}
    const count = items.reduce((total, item) => total + item.quantity, 0);
    opener.textContent = 'Carrinho de cota\u00e7\u00e3o (' + count + ')';
    refreshLink();
  }

  function render() {
    empty.hidden = items.length > 0;
    send.hidden = items.length === 0;
    registrationButton.textContent = items.length ? 'Enviar cadastro e pedir cota\u00e7\u00e3o' : 'Enviar cadastro pelo WhatsApp';
    list.replaceChildren();
    for (const [index, item] of items.entries()) {
      const row = document.createElement('li');
      row.innerHTML = '<div><strong></strong><small></small></div>' +
        '<label>Qtd. <input type="number" min="1" max="999" step="1" required></label>' +
        '<button class="button quote-outline" type="button">Remover</button>';
      row.querySelector('strong').textContent = item.name;
      row.querySelector('small').textContent = item.brand;
      const quantity = row.querySelector('input');
      quantity.value = item.quantity;
      quantity.setAttribute('aria-label', 'Quantidade de ' + item.name);
      quantity.addEventListener('change', () => {
        item.quantity = quantity.validity.valid ? quantity.valueAsNumber : item.quantity;
        quantity.value = item.quantity;
        save();
      });
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', 'Remover ' + item.name);
      remove.addEventListener('click', () => {
        items.splice(index, 1);
        render();
        (list.children[Math.min(index, items.length - 1)]?.querySelector('button') ||
          dialog.querySelector('button')).focus();
      });
      list.append(row);
    }
    save();
  }

  function addQuoteButtons(root) {
    const links = root.matches('a[href]') ? [root] : root.querySelectorAll('a[href]');
    for (const link of links) {
      if (link.dataset.cartSource) continue;
      const url = new URL(link.href);
      const service = url.origin === location.origin && url.pathname.endsWith('/contactos/') &&
        url.searchParams.get('solucao');
      const subject = url.protocol === 'mailto:' && url.pathname === 'comercial@sk-decor.com' &&
        url.searchParams.get('subject');
      const decorItem = subject && subject.match(/^Pedido de proposta SK Decor\s+(?:\u2014|-)\s+(.+)$/i)?.[1];
      if (!service && !decorItem) continue;
      const model = service && url.searchParams.get('modelo');
      const name = decorItem || (model ? service + ' \u2014 ' + model : service);
      const brand = decorItem ? 'SK Decor' : 'SK Corporation';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button quote-outline quote-cart-add';
      button.innerHTML = '<span class="quote-cart-add-icon" aria-hidden="true"></span><span class="quote-cart-add-label">Adicionar</span>';
      button.setAttribute('aria-label', 'Adicionar ' + name + ' ao carrinho');
      const label = button.querySelector('.quote-cart-add-label');
      let addedTimer;
      button.addEventListener('click', () => {
        clearTimeout(addedTimer);
        label.textContent = 'Adicionado';
        button.classList.add('is-added');
        addedTimer = setTimeout(() => {
          label.textContent = 'Adicionar';
          button.classList.remove('is-added');
        }, 1600);
        const item = items.find(entry => entry.name === name && entry.brand === brand);
        if (item && item.quantity < 999) item.quantity++;
        if (!item) items.push({ name, brand, quantity: 1 });
        render();
        feedback.hidden = false;
        feedback.textContent = item ? name + ' \u00b7 quantidade: ' + item.quantity : name + ' adicionado ao carrinho.';
        clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 3000);
      });
      link.dataset.cartSource = 'true';
      const actions = document.createElement('div');
      actions.className = 'quote-cart-actions';
      link.before(actions);
      actions.append(link, button);
    }
  }

  opener.addEventListener('click', () => dialog.showModal());
  const homeHero = main.querySelector('.home-hero, .decor-hero');
  if (homeHero) {
    const offer = document.createElement('aside');
    offer.className = 'wrap quote-offer';
    offer.innerHTML = '<strong>Ganhe 10% no valor total do primeiro or&ccedil;amento.</strong>' +
      '<button type="button" class="button" aria-haspopup="dialog">Cadastrar-me</button>';
    offer.querySelector('button').addEventListener('click', () => {
      registration.open = true;
      dialog.showModal();
      customerName.focus();
    });
    if (homeHero.parentElement !== main) offer.classList.remove('wrap');
    homeHero.after(offer);
  }
  details.addEventListener('input', refreshLink);
  addQuoteButtons(main);
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) addQuoteButtons(node);
      }
    }
  }).observe(main, { childList: true, subtree: true });
  render();
})();
