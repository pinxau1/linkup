const output = document.querySelector('#demo-output');
const input = document.querySelector('#demo-input');
const status = document.querySelector('#demo-status');
const card = document.querySelector('#demo-card');
const json = document.querySelector('#demo-json');
let pending;

function showResponse(response) {
  json.textContent = JSON.stringify(response, null, 2);
  json.hidden = false;
}

for (const button of document.querySelectorAll('[data-demo]')) {
  button.addEventListener('click', () => {
    clearTimeout(pending);
    output.hidden = false;
    card.hidden = true;
    json.hidden = true;

    if (button.dataset.demo === 'edge') {
      input.textContent = 'Empty input';
      status.textContent = 'Generation is unavailable for blank input. If a blank request reaches the API, it returns HTTP 400.';
      showResponse({
        error: 'Enter a collaboration idea of up to 500 characters.',
        code: 'INVALID_IDEA',
      });
      return;
    }

    input.textContent = 'Our student org needs volunteers for a Friday campus cleanup.';
    status.textContent = 'Generating sample draft…';
    pending = setTimeout(() => {
      const draft = {
        title: 'Campus Cleanup',
        body: 'Our student org needs volunteers for a Friday campus cleanup.',
      };
      document.querySelector('#demo-title').textContent = draft.title;
      document.querySelector('#demo-body').textContent = draft.body;
      card.hidden = false;
      showResponse(draft);
      status.textContent = 'Sample draft ready for review.';
    }, 750);
  });
}
