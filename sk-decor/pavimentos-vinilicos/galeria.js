const grid = document.querySelector('#modelos');
const search = document.querySelector('#pesquisar');
const status = document.querySelector('#estado');
const dialog = document.querySelector('#ampliar-porta');
const preview = dialog.querySelector('figure');
const title = dialog.querySelector('h2');

function photo(model, label) {
  const [page, , , width, height, x, y, w, h] = model;
  const frame = document.createElement('span');
  frame.className = 'door-crop';
  frame.style.aspectRatio = w + ' / ' + h;
  frame.style.setProperty('--door-ratio', w / h);
  const image = new Image();
  image.alt = label;
  image.loading = 'lazy';
  image.src = 'pav-' + String(page).padStart(2, '0') + '.webp';
  Object.assign(image.style, {
    width: width / w * 100 + '%', height: height / h * 100 + '%',
    left: -x / w * 100 + '%', top: -y / h * 100 + '%',
  });
  frame.append(image);
  return frame;
}

function card(model) {
  const [page, position, ref, , , , , w, h] = model;
  const label = ref === '-' ? 'Exemplo de aplicação · página ' + page :
    ref === 'SPC:preto-piano' ? 'SPC 钢琴黑 · Preto piano' : ref;
  const article = document.createElement('article');
  article.className = 'card decor-model';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'door-zoom';
  button.setAttribute('aria-label', 'Ampliar ' + label);
  button.append(photo(model, label));
  button.addEventListener('click', () => {
    title.textContent = label;
    const picture = photo(model, label);
    picture.style.width = 'min(100%, ' + w / h * 67 + 'dvh)';
    picture.firstElementChild.loading = 'eager';
    preview.replaceChildren(picture);
    dialog.showModal();
  });
  const copy = document.createElement('div');
  copy.className = 'decor-model-copy';
  const heading = document.createElement('h2');
  heading.textContent = ref === '-' ? 'Exemplo de aplicação' : 'Referência ' + label;
  if (ref === '-') {
    const note = document.createElement('p');
    note.textContent = 'Página ' + page + ' do catálogo';
    copy.append(heading, note);
  } else {
    const proposal = document.createElement('a');
    proposal.className = 'button quote-outline';
    proposal.textContent = 'Pedir proposta';
    const body = 'Gostaria de pedir uma proposta para o pavimento ' + label +
      ' (página ' + page + ', imagem ' + position + ' da galeria).';
    proposal.href = 'mailto:comercial@sk-decor.com?subject=' +
      encodeURIComponent('Pedido de proposta SK Decor — Pavimento ' + label) +
      '&body=' + encodeURIComponent(body);
    copy.append(heading, proposal);
  }
  article.append(button, copy);
  return { article, key: label.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') };
}

dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => preview.replaceChildren());
fetch('modelos.json')
  .then(response => {
    if (!response.ok) throw new Error('Galeria indisponível');
    return response.json();
  })
  .then(models => {
    const cards = models.map(card);
    grid.append(...cards.map(item => item.article));
    const render = () => {
      const query = search.value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      let count = 0;
      for (const { article, key } of cards) {
        article.hidden = !key.includes(query);
        if (!article.hidden) count += 1;
      }
      status.textContent = count ? count + (count === 1 ? ' imagem' : ' imagens') :
        'Nenhuma referência encontrada.';
    };
    search.addEventListener('input', render);
    search.disabled = false;
    render();
  })
  .catch(() => {
    status.textContent = 'Não foi possível carregar a galeria. Recarregue a página para tentar novamente.';
  });
