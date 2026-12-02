const proposalDialog = document.createElement('dialog');
proposalDialog.className = 'decor-proposal-dialog';
proposalDialog.setAttribute('aria-labelledby', 'decor-proposal-title');
proposalDialog.innerHTML = `
  <form method="dialog" class="decor-proposal-close">
    <button type="submit" aria-label="Fechar">×</button>
  </form>
  <h2 id="decor-proposal-title">Pedir proposta</h2>
  <p class="decor-proposal-item" hidden></p>
  <p>Como prefere enviar o pedido?</p>
  <div class="service-actions">
    <a class="button" data-proposal-whatsapp target="_blank" rel="noopener">Enviar pelo WhatsApp</a>
    <a class="button quote-outline" data-proposal-email>Enviar por e-mail</a>
  </div>
`;
document.body.append(proposalDialog);

const proposalItem = proposalDialog.querySelector('.decor-proposal-item');
const proposalWhatsApp = proposalDialog.querySelector('[data-proposal-whatsapp]');
const proposalEmail = proposalDialog.querySelector('[data-proposal-email]');

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="mailto:comercial@sk-decor.com?"]');
  if (!link || link.textContent.trim() !== 'Pedir proposta' || typeof proposalDialog.showModal !== 'function') return;

  const mail = new URL(link.href);
  const subject = mail.searchParams.get('subject') || 'Pedido de proposta SK Decor';
  const item = subject.split(' — ').slice(1).join(' — ');
  const greeting = 'Olá, SK Decor. Gostaria de pedir uma proposta';
  const body = mail.searchParams.get('body')?.trim() || (item ? greeting + ' para ' + item + '.' : greeting + '.');
  const message = item && !body.toLowerCase().includes(item.toLowerCase()) ? item + '\n\n' + body : body;

  proposalItem.textContent = item;
  proposalItem.hidden = !item;
  proposalWhatsApp.href = 'https://wa.me/258873803866?text=' + encodeURIComponent(message);
  proposalEmail.href = 'mailto:comercial@sk-decor.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

  event.preventDefault();
  proposalDialog.showModal();
});

proposalDialog.addEventListener('click', event => {
  if (event.target === proposalDialog || event.target.closest('[data-proposal-whatsapp], [data-proposal-email]')) {
    proposalDialog.close();
  }
});
