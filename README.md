# AndyVi Portfolio

Персональное портфолио frontend-разработчика AndyVi. Прототип 36 перенесён в Astro-страницы и компоненты.

## Локальный запуск

Требуемые версии: Node.js 24.17.0 и npm 11.6.2 (`package.json`).

```sh
npm ci
npm run dev
```

По умолчанию сайт доступен на `http://localhost:4321`.

## Страницы и контент

- `/` — главная с интерактивными окнами.
- `/works` и `/works/<slug>` — каталог и кейсы. Данные каталога находятся в `src/data/catalog.json`, содержимое кейсов — в `src/components/cases/`.
- `/about`, `/prices`, `/contacts` — профиль, цены и каналы связи. Форма на `/contacts` включается только при сборке с `PUBLIC_CONTACT_WEBHOOK_URL` и `PUBLIC_SMARTCAPTCHA_SITE_KEY`; без настройки или без JavaScript работают прямые контакты. Подключение n8n и порядок выпуска описаны в [инструкции](integrations/n8n/contact/README.md).
- `/process` перенаправляет на `/about`. Сайт также отдаёт `robots.txt`, `sitemap.xml` и страницу 404.

Клиентские стили, скрипты и медиа прототипа лежат в `public/prototype-36/`.

## Проверки

```sh
npm run validate
npx playwright install chromium
npm run test:e2e
```

Для проверки в WebKit: `npx playwright install webkit`, затем `npm run test:e2e:webkit`. Playwright проверяет статическую сборку.

## GitHub Pages

Локально `npm run build` собирает сайт для корня (`/`), а `npm run preview` открывает `dist/`. Чтобы воспроизвести Pages-профиль в POSIX-shell:

```sh
PORTFOLIO_TARGET=pages npm run validate
PORTFOLIO_TARGET=pages PLAYWRIGHT_SKIP_BUILD=1 npm run test:e2e
```

В PowerShell задайте переменные через `$env:PORTFOLIO_TARGET = "pages"` и `$env:PLAYWRIGHT_SKIP_BUILD = "1"`. Профиль Pages собирает сайт для `https://blackfxtalon.github.io/andyvi-portfolio/` и не меняет DNS `andyvi.ru`.

1. Перед первой публикацией выберите **Settings → Pages → Build and deployment → Source → GitHub Actions**.
2. CI проверяет PR в `main` без публикации. После push в `main` GitHub Pages получает тот же `dist/`, который прошёл Chromium, а smoke-проверка подтверждает SHA и работоспособность опубликованного сайта.
3. Если опубликованная версия сломана, создайте PR с revert ошибочного изменения (не переписывая историю `main`). После merge дождитесь зелёных проверок и smoke-теста для SHA восстановленной сборки. Если первая публикация ещё не прошла, исправьте проблему и повторите релиз — откатываться пока не на что.
