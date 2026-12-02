const decorMenuLink = document.querySelector('header .nav nav a[href$="sk-decor/"]');
const contactsMenuLink = decorMenuLink?.parentElement.querySelector('a[href$="contactos/"]');
if (contactsMenuLink) contactsMenuLink.after(decorMenuLink);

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
