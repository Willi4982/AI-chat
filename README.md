# AI Chat (Next.js 16 + Bun + SQLite + XLSX + Vercel AI SDK)

Repository: добавьте ссылку на репозиторий при публикации.

## Требования
- Bun 1.3+
- `OPENAI_API_KEY` в `.env.local`

## Установка
```bash
bun install
```

## Переменные окружения
Создайте `.env.local`:
```bash
OPENAI_API_KEY=your_key_here
```

## Разработка
```bash
bun dev
```

## Сборка и запуск
```bash
bun build
bun start
```

## База данных
- Файл SQLite: `.data/app.db`
- Авто‑инициализация при первом запуске (таблицы, индексы, WAL, foreign keys)

## Треды и чат
- Слева список тредов, активный тред выделен.
- Новый тред создаётся при первом сообщении пользователя; заголовок берётся из первого ввода пользователя.
- `useChat` стримит ответы из `/api/chat` и сохраняет сообщения user/assistant в БД по треду.
- При переключении тредов история подгружается из базы.

## Generative UI tools и подтверждения
Клиентские tools:
- `openTable` (открывает модалку таблицы)
- `highlightCells` (подсвечивает диапазон в модалке)

Серверные tools:
- `getRange` (чтение ячеек)
- `explainFormula` (объяснение формулы)
- `updateCell` (нуждаетcя в подтверждении)
- `createSheet` (нуждаетcя в подтверждении)
- `deleteSheet` (нуждаетcя в подтверждении)

Все update/delete/create действия требуют карточку подтверждения с понятным описанием действия.

## Таблица (XLSX)
- Файл: `data/example.xlsx` (можно переопределить через `XLSX_PATH`)
- Формат mentions: `@Sheet!A1:B3`
- `getRange` возвращает данные и рендерит превью таблицы в чате
- Клик по превью открывает модалку с гридом
- Выделите диапазон мышью и нажмите "Insert mention", чтобы вставить mention в поле ввода
- Mentions распознаются ассистентом и мапятся на tools

## E2E тесты (Playwright)
```bash
bun test:e2e
```
- Используется реальная модель; нужен `OPENAI_API_KEY`, запросы тарифицируются
- Тесты покрывают треды, персистентность, превью/модалку таблицы, approvals (approve + deny), create/delete sheet, обновления XLSX

## Структура проекта
- `src/app/api/chat/route.ts` - AI streaming + tools + persistence
- `src/app/api/threads` - эндпоинты тредов (CRUD)
- `src/lib/db` - доступ к SQLite и репозитории
- `src/lib/xlsx` - работа с XLSX
- `src/components` - UI чата, tool/approval UI, превью/модалка таблицы
- `e2e/chat.spec.ts` - Playwright тесты

## Статус
Реализовано:
- Треды, персистентность сообщений, стриминг чата через `useChat`
- Клиентские tools и UI подтверждений
- XLSX tools (read/update/create/delete), превью таблицы + модалка + mentions
- Playwright e2e тесты

Частично:
- Форсинг tool вызовов включён только в e2e, чтобы не мешать обычному использованию

Ограничения:
- Только Bun рантайм (используются `bun:sqlite`, `Bun.file`, `Bun.write`)
- Лок для XLSX на уровне процесса; для мульти-инстанс нужен внешний лок
- Инвайты только логируются, без реальной отправки