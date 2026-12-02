const doorSection = document.querySelector('#portas');
const originalPhotos = [...doorSection.querySelectorAll('.decor-door-photo')];
const originalGrid = originalPhotos[0].closest('.grid');
const gallery = document.querySelector('#galeria-portas');
const loadButton = gallery.querySelector('button');
const status = gallery.querySelector('[role=status]');
const dialog = document.querySelector('#ampliar-porta');
const preview = dialog.querySelector('figure');
const caption = dialog.querySelector('h2');
let pages;
let nextPage = 1;

function doorPicture(page, height, box, label, lazy = true) {
  const [left, top, right, bottom] = box;
  const width = right - left;
  const length = bottom - top;
  const frame = document.createElement('span');
  frame.className = 'door-crop';
  frame.style.aspectRatio = width + ' / ' + length;
  frame.style.setProperty('--door-ratio', width / length);
  const img = new Image();
  img.alt = label;
  img.loading = lazy ? 'lazy' : 'eager';
  img.src = 'galeria/portas-' + String(page).padStart(2, '0') + '.webp';
  img.style.width = 420 / width * 100 + '%';
  img.style.height = height / length * 100 + '%';
  img.style.left = -left / width * 100 + '%';
  img.style.top = -top / length * 100 + '%';
  frame.append(img);
  return frame;
}

function zoomButton(page, height, box, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'door-zoom';
  button.setAttribute('aria-label', 'Ampliar ' + label);
  button.append(doorPicture(page, height, box, label));
  button.addEventListener('click', () => {
    caption.textContent = label;
    const picture = doorPicture(page, height, box, label, false);
    picture.style.width = 'min(100%, ' + (box[2] - box[0]) / (box[3] - box[1]) * 67 + 'dvh)';
    preview.replaceChildren(picture);
    dialog.showModal();
  });
  return button;
}

function moreDoors() {
  const fragment = document.createDocumentFragment();
  const batch = pages.slice(nextPage, nextPage + 4);
  for (const [page, height, boxes] of batch) {
    boxes.forEach((box, index) => {
      const label = 'Página ' + page + ' · imagem ' + (index + 1);
      const card = document.createElement('article');
      card.className = 'card decor-model';
      const copy = document.createElement('div');
      copy.className = 'decor-model-copy';
      const title = document.createElement('h3');
      title.textContent = label;
      const proposal = document.createElement('a');
      proposal.className = 'button quote-outline';
      proposal.textContent = 'Pedir proposta';
      proposal.href = 'mailto:comercial@sk-decor.com?subject=' +
        encodeURIComponent('Pedido de proposta SK Decor — Portas de madeira e metal — ' + label);
      copy.append(title, proposal);
      card.append(zoomButton(page, height, box, label), copy);
      fragment.append(card);
    });
  }
  originalGrid.append(fragment);
  nextPage += batch.length;
  status.textContent = originalGrid.children.length + ' imagens na galeria.';
  if (nextPage === pages.length) {
    loadButton.disabled = true;
    loadButton.textContent = 'Todas as imagens apresentadas';
  }
}

dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => preview.replaceChildren());
loadButton.addEventListener('click', moreDoors);
fetch('galeria/pages.json')
  .then(response => {
    if (!response.ok) throw new Error('Galeria indisponível');
    return response.json();
  })
  .then(data => {
    pages = data;
    const [page, height, boxes] = pages[0];
    originalPhotos.forEach((photo, index) => {
      photo.replaceWith(zoomButton(page, height, boxes[index], photo.getAttribute('aria-label')));
    });
    loadButton.disabled = false;
    moreDoors();
  })
  .catch(() => {
    status.textContent = 'Não foi possível carregar a galeria. Recarregue a página para tentar novamente.';
  });

