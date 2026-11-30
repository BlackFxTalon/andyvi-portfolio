(() => {
  const form = document.getElementById('contact-form');
  if (!form?.dataset.contactEndpoint) return;

  let endpoint;
  try {
    endpoint = new URL(form.dataset.contactEndpoint);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.hash) return;
  } catch {
    return;
  }

  const status = document.getElementById('form-status');
  const fallback = document.getElementById('contact-fallback');
  const button = form.querySelector('[type=submit]');
  const controls = [...form.querySelectorAll('input,select,textarea')];
  const method = form.elements.replyMethod;
  const contact = form.elements.replyContact;
  const contactLabel = document.getElementById('label-reply-contact');
  const topics = new Set(['project', 'vacancy', 'other']);
  const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
  const telegramPattern = /^@?[a-z][a-z0-9_]{3,31}$/i;
  const failure = 'Не удалось отправить сообщение. Введённые данные сохранены. Можно написать напрямую.';
  const unknown = 'Не удалось подтвердить отправку. Введённые данные сохранены. Можно написать напрямую.';
  const rules = {
    name: value => !value || value.length > 80 || /[\x00-\x1f\x7f]/.test(value) ? 'Укажите имя (до 80 символов).' : '',
    topic: value => !topics.has(value) ? 'Выберите тему.' : '',
    replyContact: value => {
      if (method.value === 'telegram') return telegramPattern.test(value) ? '' : 'Введите имя пользователя Telegram, например @username.';
      return value.length <= 254 && emailPattern.test(value) ? '' : 'Введите корректный email.';
    },
    message: value => value.length < 10 || value.length > 3000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)
      ? 'Введите сообщение от 10 до 3000 символов без управляющих символов.' : '',
  };
  const fields = Object.fromEntries(Object.keys(rules).map(name => {
    const box = form.querySelector(`[data-field="${name}"]`);
    return [name, { box, input: form.elements[name], error: box.querySelector('.err') }];
  }));
  const show = (name, text) => {
    const { box, input, error } = fields[name];
    box.classList.toggle('is-error', Boolean(text));
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
    error.textContent = text;
    error.hidden = !text;
  };
  const say = (text, error = false) => {
    status.hidden = false;
    status.classList.toggle('is-error', error);
    status.textContent = text;
  };
  const setReplyMethod = () => {
    const telegram = method.value === 'telegram';
    contactLabel.textContent = telegram ? 'Ваш Telegram' : 'Ваш email';
    contact.type = telegram ? 'text' : 'email';
    contact.autocomplete = telegram ? 'off' : 'email';
    contact.maxLength = telegram ? 33 : 254;
    contact.placeholder = telegram ? '@username' : '';
    show('replyContact', '');
  };

  for (const [name, { input, box }] of Object.entries(fields)) {
    input.addEventListener('input', () => {
      if (box.classList.contains('is-error')) show(name, rules[name](input.value.trim()));
    });
  }
  method.addEventListener('change', setReplyMethod);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const values = Object.fromEntries(Object.entries(fields).map(([name, { input }]) => [name, input.value.trim()]));
    const errors = Object.entries(rules).map(([name, validate]) => [name, validate(values[name])]);
    errors.forEach(([name, text]) => show(name, text));
    const first = errors.find(([, text]) => text);
    if (first) {
      say('Проверьте выделенные поля.', true);
      fields[first[0]].input.focus();
      return;
    }

    const body = { ...values, replyMethod: method.value };
    button.disabled = true;
    controls.forEach(input => { input.disabled = true; });
    say('Отправляем сообщение…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(24000),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.status === 'accepted' && typeof result.reference === 'string' && /^PORT-[0-9]+$/.test(result.reference)) {
        form.reset();
        setReplyMethod();
        say(`Сообщение отправлено. Номер обращения: ${result.reference}.`);
      } else if (response.status === 400 && result?.status === 'invalid') {
        for (const name of Object.keys(fields)) {
          if (Array.isArray(result.fields) && result.fields.includes(name)) show(name, 'Проверьте это поле.');
        }
        say('Проверьте данные и попробуйте ещё раз.', true);
      } else if (response.status === 429) {
        say('Слишком много попыток. Попробуйте позже или напишите напрямую.', true);
      } else if (result?.status === 'rejected' || response.status === 413) {
        say(failure, true);
      } else {
        say(unknown, true);
      }
    } catch {
      say(unknown, true);
    } finally {
      controls.forEach(input => { input.disabled = false; });
      button.disabled = false;
    }
  });

  form.noValidate = true;
  form.hidden = false;
  button.disabled = false;
  fallback.hidden = true;
})();
