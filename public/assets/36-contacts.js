(() => {
  const form = document.getElementById('contact-form');
  const sitekey = form?.dataset.captchaSiteKey?.trim();
  if (!form?.dataset.contactEndpoint || !sitekey) return;

  let endpoint;
  try {
    endpoint = new URL(form.dataset.contactEndpoint);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.hash) return;
  } catch {
    return;
  }

  const status = document.getElementById('form-status');
  const sendOverlay = document.getElementById('contact-send-overlay');
  const fallback = document.getElementById('contact-fallback');
  const button = form.querySelector('[type=submit]');
  const captchaBox = document.getElementById('contact-captcha');
  const captchaStatus = document.getElementById('captcha-status');
  let widgetId;
  let token = '';
  const captchaUnavailable = 'Проверка на роботов недоступна. Попробуйте позже или напишите напрямую.';
  const showCaptcha = text => {
    captchaStatus.textContent = text;
    captchaStatus.hidden = !text;
  };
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
      return method.value === 'email' && value.length <= 254 && emailPattern.test(value) ? '' : 'Введите корректный email.';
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
  sendOverlay?.addEventListener('cancel', event => event.preventDefault());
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

    if (!token) {
      showCaptcha(widgetId === undefined ? captchaUnavailable : 'Подтвердите, что вы не робот.');
      return;
    }

    const body = { ...values, replyMethod: method.value, captchaToken: token };
    token = '';
    button.disabled = true;
    controls.forEach(input => { input.disabled = true; });
    try {
      sendOverlay?.showModal?.();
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
      } else if (response.status === 400 && result?.status === 'captcha_required') {
        say('Проверка не прошла. Пройдите её заново и повторите отправку.', true);
      } else if (response.status === 503 && result?.status === 'captcha_unavailable') {
        say(captchaUnavailable, true);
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
      token = '';
      try { window.smartCaptcha.reset(widgetId); } catch { showCaptcha(captchaUnavailable); }
      controls.forEach(input => { input.disabled = false; });
      button.disabled = false;
      if (sendOverlay?.open) {
        sendOverlay.close();
        status.focus();
      }
    }
  });

  form.noValidate = true;
  form.hidden = false;
  button.disabled = false;
  fallback.hidden = true;

  const script = document.createElement('script');
  script.src = 'https://smartcaptcha.cloud.yandex.ru/captcha.js?render=onload&onload=initContactCaptcha';
  script.onerror = () => showCaptcha(captchaUnavailable);
  window.initContactCaptcha = () => {
    try {
      const captcha = window.smartCaptcha;
      widgetId = captcha.render(captchaBox, { sitekey, hl: 'ru' });
      captcha.subscribe(widgetId, 'success', value => {
        token = button.disabled ? '' : value;
        showCaptcha('');
      });
      captcha.subscribe(widgetId, 'token-expired', () => {
        token = '';
        showCaptcha('Проверка истекла. Подтвердите её заново.');
      });
      for (const event of ['network-error', 'javascript-error']) {
        captcha.subscribe(widgetId, event, () => {
          token = '';
          showCaptcha(captchaUnavailable);
        });
      }
    } catch {
      widgetId = undefined;
      token = '';
      showCaptcha(captchaUnavailable);
    }
  };
  document.head.append(script);
})();
