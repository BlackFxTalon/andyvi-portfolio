/* Форма контактов прототипа: проверка полей на клиенте. Отправки нет, форма ни к чему не подключена, и страница это прямо говорит. */
(() => {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.setAttribute('novalidate', '');
  const status = document.getElementById('form-status');
  const rules = {
    name: v => v.length < 1 ? 'Укажите имя.' : v.length > 80 ? 'Имя длиннее 80 символов.' : '',
    email: v => !v ? 'Укажите email.' : v.length > 254 ? 'Email длиннее 254 символов.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Введите корректный email.' : '',
    message: v => v.length < 10 ? 'Сообщение короче 10 символов.' : v.length > 5000 ? 'Сообщение длиннее 5000 символов.' : '',
  };
  const field = name => form.querySelector(`[data-field="${name}"]`);
  const show = (name, text) => {
    const box = field(name), input = box.querySelector('input,textarea'), err = box.querySelector('.err');
    box.classList.toggle('is-error', Boolean(text));
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
    err.textContent = text; err.hidden = !text;
  };
  const say = (text, kind) => {
    status.hidden = false; status.textContent = text;
    status.classList.toggle('is-error', kind === 'error');
    status.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  };
  Object.keys(rules).forEach(name => {
    const input = field(name).querySelector('input,textarea');
    input.addEventListener('blur', () => { if (input.value.trim() || field(name).classList.contains('is-error')) show(name, rules[name](input.value.trim())); });
    input.addEventListener('input', () => { if (field(name).classList.contains('is-error')) show(name, rules[name](input.value.trim())); });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const errors = Object.keys(rules).map(name => [name, rules[name](field(name).querySelector('input,textarea').value.trim())]);
    errors.forEach(([name, text]) => show(name, text));
    const first = errors.find(([, text]) => text);
    if (first) {
      say('Проверьте выделенные поля и отправьте сообщение ещё раз.', 'error');
      field(first[0]).querySelector('input,textarea').focus();
      return;
    }
    say('Это прототип: форма не подключена к отправке, сообщение никуда не ушло. Напишите в Telegram, MAX или на andyv@inbox.ru.', 'info');
  });
})();
