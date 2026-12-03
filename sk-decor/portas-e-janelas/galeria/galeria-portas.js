const doorSection = document.querySelector('#portas');
const originalPhotos = [...doorSection.querySelectorAll('.decor-door-photo')];
const originalGrid = originalPhotos[0].closest('.grid');
const doorSearch = document.querySelector('#door-search');
const searchStatus = document.querySelector('#door-search-status');
const metalGrid = document.querySelector('#galeria-portas-metal');
const featuredMetalReferences = new Set();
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

function createDoorCard(page, height, box, type, reference, index) {
  const label = type + ' ' + reference;
  const card = document.createElement('article');
  card.className = 'card decor-model';
  const copy = document.createElement('div');
  copy.className = 'decor-model-copy';
  const title = document.createElement('h3');
  title.textContent = type;
  const details = document.createElement('p');
  const code = document.createElement('strong');
  code.textContent = reference;
  details.append('Referência ', code);
  const proposal = document.createElement('a');
  proposal.className = 'button quote-outline';
  proposal.textContent = 'Pedir proposta';
  const subject = 'Pedido de proposta SK Decor — ' + label;
  const body = 'Olá, gostaria de pedir uma proposta para ' + label +
    ' (página ' + page + ', imagem ' + (index + 1) + ' da galeria).';
  proposal.href = 'mailto:comercial@sk-decor.com?subject=' +
    encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  copy.append(title, details, proposal);
  card.append(zoomButton(page, height, box, label), copy);
  return card;
}

function addMetalDoors() {
  for (const [page, height, boxes, type, references] of pages) {
    if (!type.startsWith('Porta de seguran\u00e7a em a\u00e7o')) continue;
    for (const [index, box] of boxes.entries()) {
      const reference = references[index];
      metalGrid.append(createDoorCard(page, height, box, type, reference, index));
      featuredMetalReferences.add(reference);
      if (metalGrid.childElementCount === 20) return;
    }
  }
}

function moreDoors(pageCount = 4) {
  const fragment = document.createDocumentFragment();
  const batch = pages.slice(nextPage, nextPage + pageCount);
  for (const [page, height, boxes, type, references] of batch) {
    boxes.forEach((box, index) => {
      const reference = references[index];
      if (!featuredMetalReferences.has(reference)) {
        fragment.append(createDoorCard(page, height, box, type, reference, index));
      }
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
function normalizeDoorSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, '');
}

function filterDoors() {
  const query = normalizeDoorSearch(doorSearch.value);
  if (query && pages && nextPage < pages.length) {
    moreDoors(pages.length - nextPage);
  }
  let matches = 0;
  for (const card of [...originalGrid.children, ...metalGrid.children]) {
    const content = normalizeDoorSearch(card.querySelector('.decor-model-copy').textContent);
    card.hidden = !content.includes(query);
    if (!card.hidden) matches++;
  }
  metalGrid.parentElement.hidden = Boolean(query) && [...metalGrid.children].every(card => card.hidden);
  searchStatus.hidden = !query;
  searchStatus.textContent = matches ? matches + (matches === 1 ? ' modelo encontrado.' : ' modelos encontrados.') : 'Nenhum modelo encontrado.';
}

loadButton.addEventListener('click', () => moreDoors());
doorSearch.addEventListener('input', filterDoors);
fetch('galeria/pages.json?v=referencias')
  .then(response => {
    if (!response.ok) throw new Error('Galeria indisponível');
    return response.json();
  })
  .then(data => {
    pages = data;
    addMetalDoors();
    const [page, height, boxes] = pages[0];
    originalPhotos.forEach((photo, index) => {
      photo.replaceWith(zoomButton(page, height, boxes[index], photo.getAttribute('aria-label')));
    });
    loadButton.disabled = false;
    moreDoors();
    filterDoors();
  })
  .catch(() => {
    status.textContent = 'Não foi possível carregar a galeria. Recarregue a página para tentar novamente.';
  });

