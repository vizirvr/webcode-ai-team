for (const form of document.querySelectorAll<HTMLFormElement>('[data-lead-form]')) {
  let requestId = crypto.randomUUID();
  let previousPayload = '';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]');
    const status = form.querySelector<HTMLElement>('[data-status]');
    if (!button || !status || button.disabled) return;
    const fields = new FormData(form);
    const payload = { name: String(fields.get('name') || ''), phone: String(fields.get('phone') || ''), message: String(fields.get('message') || ''), consent: fields.has('consent'), website: String(fields.get('website') || '') };
    const encoded = JSON.stringify(payload);
    if (previousPayload && previousPayload !== encoded) requestId = crypto.randomUUID();
    previousPayload = encoded;
    button.disabled = true; status.textContent = 'Отправляем…';
    try {
      const response = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, requestId }), signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('Submission failed');
      const result: unknown = await response.json();
      if (!result || typeof result !== 'object' || !('status' in result) || result.status !== 'accepted') throw new Error('Unexpected response');
      status.textContent = 'Заявка принята в обработку. Менеджер свяжется с вами.';
      form.reset(); previousPayload = ''; requestId = crypto.randomUUID();
    } catch {
      status.textContent = 'Не удалось подтвердить приём. Повторите отправку или свяжитесь с нами по телефону.';
    } finally { button.disabled = false; }
  });
}
