# HeritageMap (Next.js)

Next.js 16.2.7 + React 19.2.7 + TypeScript 5 + Tailwind CSS v4 + react-map-gl v8.
Прод: heritagemap.ru на YC Serverless (API Gateway + контейнер). Состояние проекта (timeline, хвосты, следующий шаг): приватный паспорт проекта (репо avdeev-os, вне публичного периметра).

## Dev Commands

```bash
npm install
npm run dev           # Dev server
npm run build         # Production build
npx tsc --noEmit      # Type check (run before lint/test in CI)
npm run lint          # ESLint
npm test              # Jest + React Testing Library
npm run e2e           # Playwright E2E tests
npm run e2e:smoke     # Playwright smoke tests only
npm run e2e:interaction  # Playwright interaction tests only
npm run e2e:ui        # Playwright with UI mode
```

CI order: `tsc --noEmit` → `lint` → `test` → `build`. E2E workflow runs `build` then `e2e`.

## Процесс разработки

Владелец: Алексей Авдеев. Основной исполнитель - ИИ-агент (OpenCode). Соло-проект: ревью и мёрж - владелец, остальной цикл - агент.

### Источники истины

| Что | Где |
| --- | --- |
| Бэклог задач | GitHub issues (SSOT). Задача из чата → сначала issue, потом работа |
| Состояние проекта | приватный паспорт (avdeev-os) |
| Инфраструктура прода | `deploy/apigw-spec.yaml`; YC-грабли и рецепты - user-skill `yandex-cloud-cli` |
| Мониторинг | kuma-мониторы (реестр - приватный паспорт avdeev-os) |
| Аналитика | Я.Метрика 60367102 (API через приватный токен) + Вебмастер/GSC (цифры от владельца) |

### Цикл задачи (по умолчанию)

1. Единица работы - issue. Смежные мелкие issues можно везти одним PR (`Closes #A, closes #B`).
2. Ветка `feat|fix/<номер>-<slug>` → PR в main. В описании PR: что, зачем, чем проверено.
3. Локально до пуша, в порядке CI: `npx tsc --noEmit` → `npm run lint` → `npm test` → `npm run build`.
4. На PR зелёные `CI` + `E2E Tests`. E2E локально без реального Mapbox-токена невозможен - это норма, гейт в CI.
5. **Мёрж PR - единственная точка контроля владельца.** Всё после мёржа агент ведёт автономно.
6. После мёржа: дождаться гейтов своего SHA → живая верификация → закрыть issue с отчётом → синк паспорта.

### Hotfix-трек (прямой пуш в main)

Допустим для: revert, точечный фикс прода, правки CI/workflows, docs. Локальный прогон обязателен так же, как в PR-треке; гейты своего SHA отрабатывают штатно. Коммит-месседж помечает причину. Контроль владельца - постфактум в GH UI.

### Гейты и деплой

- Пуш в main → `CI` + `E2E Tests` + `Deploy YC Serverless` (прод = heritagemap.ru).
- Деплой запускается не на каждый пуш: `paths-ignore` (`**.md`, `e2e/**`) - docs/e2e-only пуши не строят образ, прод-ревизия легитимно отстаёт от main HEAD на docs-коммиты. Смешанный пуш (код+docs) деплоится. `concurrency` без cancel-in-progress: запущенный деплой не прерывается, но из очереди доживает только самый свежий (промежуточные SHA в пачке быстрых мержей вылетают как cancelled).
- Статусы: `gh run list --branch main` + фильтр по headSha; `--commit <sha>` может отдавать пусто по свежим ранам (наблюдено 2026-12-31: раны существовали, --commit молчал ~15 мин). Check-runs API не использовать (нужен пермишен `checks:read`).
- Финальный smoke: `GET /privacy` → 200 + живая проверка затронутых эндпоинтов.
- Branch protection: required checks `ci` + `e2e` - точные имена check-run'ов PR-прогонов; workflow-имена "CI"/"E2E Tests" не совпадают с контекстами и блокировали мёрж зелёных PR (BLOCKED, #85); `enforce_admins` off - прямой пуш от admin проходит (осознанная hotfix-лазейка).

### Живая верификация и закрытие

- Верифицировать затронутую поверхность по живому проду (конкретные эндпоинты curl'ом), а не только 200 главной.
- Issue закрывает агент с комментарием: что сделано, чем проверено, и почему выбранное решение (если была развилка).
- Для закрытия нужен владелец (токены, DNS, внешние сервисы) → не закрывать: комментарий с точным запросом.

### Трекер (GitHub issues)

Бэклог - SSOT: каждая задача (фича, баг, инфра-хвост) живёт как issue; паспорт avdeev-os держит state и порядок, список задач не дублирует.

- Лейблы: тип - `bug`, `enhancement`, `chore` (инфра/процесс/доки); источник - `analytics` (находка из данных Метрики), `seo` (Вебмастер/GSC). Приоритет - порядком бэклога в паспорте, не лейблом.
- Интейк: задача из чата или находка ревью → сначала issue (агент заводит: тип + источник + цифры/контекст), потом работа. Баги от пользователей: канала пока нет (решение владельца [2026-12-18]) - источники багов: владелец, агент (мониторинг/аналитика), ревью.
- Гигиена: стейлы и дубли разбираются на аналитическом ревью (раз в 2 недели); закрытие - только отчётом (см. «Живая верификация и закрытие»).

### Классификация работ

| Тип | Лейбл | Источники | Поток |
| :--- | :--- | :--- | :--- |
| Фича | `enhancement` | идеи владельца, находки аналитики, внешние запросы | issue с «Проблема / Ценность / Критерии приёмки» (черновик AC - агент) → приоритет владельцем → цикл задачи → приёмка |
| Баг | `bug` | владелец, агент (мониторинг/аналитика), ревью | severity в теле issue → поток по серьёзности ниже |
| Техдолг | `chore` | агент/владелец/ревью | реестр issues с `chore` → слот на каждом ревью |

- **S1 (prod-down)**: сайт недоступен или сломан критический путь → hotfix-трек немедленно, отчёт постфактум.
- **S2 (существенный)**: сломана функция, обхода нет → PR-трек, вне очереди над фичами.
- **S3 (косметика)**: обход есть или редкий кейс → бэклог, приоритет на ревью.
- **Регрессия**: фикс бага едет вместе с тестом (e2e/unit), воспроизводящим баг, в том же PR/коммите; невоспроизводимое в тестах - оговорить явно в PR.
- **Приёмка фич**: по умолчанию мёрж PR = приёмка (критерии в issue, владелец видел их при ревью). Если фича визуальная/субъективная - агент после деплоя даёт живую ссылку и закрывает issue только после OK владельца.
- Внешние запросы фич: агент заводит issue, в работу - только после утверждения владельцем.

### Аналитика (раз в 2 недели)

Процедура: `/analytics` (файл в workspace heritagemap: `.opencode/command/analytics.md`). Ритм и baseline: паспорт avdeev-os → «📊 Аналитика».

- Данные: Я.Метрика (счётчик 60367102, приватный OAuth-токен, read; детали в приватном паспорте) - трафик, отказы, скорость, цели; Вебмастер и GSC - владелец приносит цифры из UI.
- Ревью отвечает на: тренд vs прошлый срез, эффект недавних релизов (сравнение до/после), индексацию sitemap, аномалии скорости.
- Выход: находки → issues (`analytics`/`seo`, цифры в описании); baseline и эффекты релизов → state-строки паспорта, не лог.
- Планирование work-блока: агент предлагает микс на следующие 2 недели (S2-баги вне очереди, топ-фичи по порядку паспорта, 1 chore из реестра; дедлайнные chores вне очереди) - владелец утверждает, утверждённое фиксируется в паспорте («Следующий шаг»).

### Синк доков (конец каждого цикла)

- Паспорт avdeev-os: timeline-строка релиза, чек-листы хвостов, «Следующий шаг».
- Этот AGENTS.md: секции Architecture / CI-CD / Quirks обновлять в том же изменении, если затронуты.

### Откат

- Код: `git revert` + прямой пуш в main (hotfix-трек) - деплой-поезд откатывает прод. Это самый быстрый путь.
- Платформа: платформенного фолбэка нет (Vercel-аккаунт удалён 2026-12-29); при деградации самой YC - redeploy образа на альтернативную платформу + DNS (runbook в паспорте).

### Owner-only (агенту не делать без явной команды)

Mapbox-токен (ротация, URL restrictions) · DNS/Cloudflare · бюджет и квоты YC · коммуникации (TG-чат проекта).

### Публичность и секреты

Репо публичный: коммиты, issues, PR и логи Actions публичны и индексируются.

- Секреты: только GH Actions secrets и `.env*` (gitignored). Гейт - gitleaks в CI. Утёкший секрет = немедленная ротация; удаление из истории само по себе не исправление.
- Уязвимости и слабости конфигурации (избыточные права, открытые прокси и т.п.) до исправления НЕ публиковать: трекуются в приватном паспорте; публичный issue - максимум нейтральное «hardening: <компонент>» без деталей вектора.
- Инфра-детали в публичных файлах - по минимуму: без приватных путей, ID внутренних систем, имён токенов; приватную БЗ называть «приватный паспорт» без путей.
- `NEXT_PUBLIC_*` публичен по дизайну (Mapbox-токен в бандле): компенсация - URL restrictions токена (owner-only).

### Грабли окружения

- YC-сборка: образ строго `linux/amd64` без attestations; standalone требует `HOSTNAME=0.0.0.0` и `PORT=8080`; лимит тела ответа 3.5MB. Подробности и логи: skill `yandex-cloud-cli` → `references/serverless.md`.
- Локальная сеть к Toolforge/Wikimedia из РФ флапает: упавшие локально SSR-fetch/галереи - не баг кода; сверяться с продом/CI (там зелёное).
- E2E требует реального `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` (секрет в GH).
- Тимбы Commons раздаёт `thumb.wikimedia.org` (URL с utm-параметрами): CSP `img-src` и `images.remotePatterns` обязаны держать этот хост (#41). Для TIF Commons сам выбирает формат тимба (`lossy-page1-*.jpg` / `lossless-page1-*.png`), ширина снапится в бакеты; оригинальный `.tif` браузером не рендерится - используем `<thumbnail>` commonsapi (thumbwidth) и responsiveUrls поиска.

## Runtime Requirements

- Node.js >=24 (Volta pins `24.15.0`)
- No additional local services required; app proxies external APIs via Next.js rewrites.

## Architecture

- **Entry**: `app/layout.tsx` → `app/page.tsx` redirects to map viewport (localStorage or geolocation)
- **API Gateway edge**: сканер-мусор (`.php`/`.asp`/`.aspx`/`.jsp`, `/.env`, `wp-*`/`phpmyadmin` префиксы) отсекается dummy-404 прямо на шлюзе (`deploy/apigw-spec.yaml`, #74): контейнер не вызывается, billed CPU floor 100ms не тратится. Мусор в подпапках (`/a/b.php`) идёт в контейнер.
- **Routing**: Next.js App Router
  - `/` — client-side redirect to `/lat/:lat/lon/:lon/zoom/:zoom`
  - `/:id` — server-side fetches monument info, redirects to `/lat/:lat/lon/:lon/zoom/12/:id`
  - `/lat/:lat/lon/:lon/zoom/:zoom/:id?` — main map page (`[[...slug]]` optional catch-all)
  - `/moscow`, `/saint-petersburg`, etc. — short city redirects from `app/lib/constants/shortLinks.ts`
- **Map page** (`app/lat/.../page.tsx`): async Server Component rendering `Map` (client) + optional `Sidebar`; og:image/twitter при id в slug - рендеримый тимб Commons через `getOgImageUrl` (единая логика с /:id, #98), при сбое/отсутствии фото - фолбэк `/heritagemap.png`
- **Map** (`app/components/Map.tsx`): client component using `react-map-gl/mapbox`, manual `supercluster` clustering; клик по кластеру - `fitBounds` по рамке листьев (padding 60, cap zoom 18). Слои оверлеев: единая z-шкала в `globals.css` (`--z-map-overlay` < `--z-sidebar` < `--z-toast`), новые оверлеи берут значение оттуда, точечные `z-[10000]` не заводить (#81/#83); при открытой панели класса `sidebar-open` на `<main>` сдвигает геокодер и поиск правее сайдбара
- **Monument page** (`app/components/MonumentPage.tsx`): RSC; фото объекта и галерея собираются server-side в `app/lib/server/upstream.ts` (таймауты, `unstable_cache`, классы ошибок); `app/components/PhotoGallery.tsx` - клиентский lightbox (сетка миниатюр + фуллскрин)
- **FullInfo** (`app/components/FullInfo.tsx`): image metadata from Commons API via DOMParser
- **Alerts** (`app/components/AlertProvider.tsx`): custom toast context
- **Sitemap**: `app/monuments/sitemap.ts` - чанки через `generateSitemaps()` (`/monuments/sitemap/[id].xml`, ≤10k URL); `app/sitemap.xml/route.ts` - самописный sitemap index (корневой метадата-роут конфликтует с этим путём), GET под force-static (#78), явный HEAD 200 без рантайм-генерации - дешёвая проба kuma 237
- **OG**: `app/[id]/opengraph-image` - nodejs runtime, PNG-байты кэшируются `unstable_cache` per id 24h (#61); кэш-заголовки через headers() в next.config.ts (#56)

## API Proxies

Configured in `next.config.ts` rewrites:

- `/_api/heritage` → `heritage.toolforge.org/api/api.php`
- `/_api/heritage_info` → `ru-monuments.toolforge.org/wikivoyage1.php`
- `/_api/ru_monument_image` → `magnustools.toolforge.org/commonsapi.php`

Галерея НЕ через прокси: собирается server-side в `upstream.ts` через Commons MediaWiki API.

## Toolchain Quirks

- **Tailwind v4**: CSS-first configuration in `app/globals.css` (`@import "tailwindcss"`, `@theme inline`). No `tailwind.config.js`.
- **Path alias**: `@/*` maps to `./*` in both TypeScript and Jest.
- **Mapbox GL import**: use `react-map-gl/mapbox` (not `react-map-gl`). Geocoder has no types; use `// @ts-expect-error`.
- **Jest mocks** (`jest.setup.ts`): `mapbox-gl`, `@mapbox/mapbox-gl-geocoder`, `@/app/components/AlertProvider`, and `@/app/lib/logger` are auto-mocked (мок logger покрывает и default-, и именованный импорт). Unit tests rely on these mocks.
- **E2E env**: Playwright tests require `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` to be set (E2E workflow sets it from secrets).
- **Playwright**: config in `e2e/playwright.config.ts`. Runs `npm run dev` automatically. Uses `--use-gl=swiftshader`. Tests are in `e2e/tests/*.spec.ts`. Fixtures in `e2e/fixtures/`.
- **Route Handlers и HEAD**: кэшируется только GET (`dynamic = 'force-static'` - явный opt-in), не-GET методы выполняют хендлер вживую на каждый запрос (HEAD на ISR-маршруте биллит рантайм-генерацию целиком); явно автодостраивается только `OPTIONS` (#76/#78: HEAD sitemap ~500ms → floor ~100ms с явным HEAD-хендлером). jsdom не определяет `Response` - тесты route-хендлеров с docblock `@jest-environment node`.

## CI/CD

- `.github/workflows/ci.yml` — typecheck, lint, test, build (push/PR в main)
- `.github/workflows/e2e.yml` — Playwright E2E (push/PR в main); на PR от `dependabot[bot]` job пропускается (Actions-секреты недоступны, #73): skipped = passing для required checks, валидация бампов - на main-пуше
- `.github/workflows/deploy-yc.yml` — деплой в YC Serverless (push в main; ждёт зелёные CI+E2E своего SHA, в конце smoke `/privacy`)

## Important Notes

- This is NOT the Next.js from training data. Read local docs in `node_modules/next/dist/docs/` before writing code.
