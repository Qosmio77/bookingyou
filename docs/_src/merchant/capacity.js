// One service at one time. No reservation, customer data or network request.
(() => {
  // A shared link should show the exact setup, even inside a closed disclosure.
  function openSetup() {
    const card = document.getElementById(location.hash.slice(1));
    if (card && card.matches('details.industry-card')) card.open = true;
  }
  window.addEventListener('hashchange', openSetup);
  openSetup();

  const widget = document.querySelector('#capacity [data-calc]');
  if (!widget) return;
  const fields = [...widget.querySelectorAll('input')];
  const answer = widget.querySelector('[role="status"]');
  const number = answer.querySelector('strong');
  const note = answer.querySelector('span');
  function update() {
    const [total, taken, request] = fields.map(el => el.valueAsNumber);
    const valid = fields.every(el => el.validity.valid && Number.isSafeInteger(el.valueAsNumber)) && taken <= total;
    const enough = valid && total - taken >= request;
    answer.dataset.fit = enough ? 'yes' : 'no';
    number.textContent = valid ? widget.dataset.left + ' ' + (total - taken) : '';
    note.textContent = valid ? (enough ? widget.dataset.yes : widget.dataset.no) : widget.dataset.invalid;
  }
  widget.addEventListener('input', update);
  widget.addEventListener('change', update);
  update();
  widget.hidden = false;
})();
