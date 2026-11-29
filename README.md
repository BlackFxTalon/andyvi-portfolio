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
- `/about`, `/prices`, `/contacts` — профиль, цены и каналы связи. Форма на `/contacts` работает только в браузере и не отправляет сообщения.
- `/process` перенаправляет на `/about`. Сайт также отдаёт `robots.txt`, `sitemap.xml` и страницу 404.

Клиентские стили, скрипты и медиа прототипа лежат в `public/prototype-36/`.

## Проверки

```sh
npm run validate
npx playwright install chromium
npm run test:e2e
```

Для проверки в WebKit: `npx playwright install webkit`, затем `npm run test:e2e:webkit`. Playwright проверяет собранный сайт через Astro Preview.

Текущий GitHub Actions workflow запускает `npm ci` и `npm run validate` на pull request и push в `main`. Деплой в workflow не настроен.

## Сборка

`npm run build` создаёт `dist/`. `npm run preview` запускает локальный просмотр сборки. Канонический домен настроен в `astro.config.mjs`: `https://andyvi.ru`.
