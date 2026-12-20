# ExtaEasy

**Web app + Telegram Mini App + bot — one server (`server.py`).**

- `webapp/` — the app v0.2 (light design): Today (daily insight), Us (question of the day, answer privately → reveal together), Body (biomechanics: variations, angle and pace → tonight's three), Profile. Plain ES modules, no build step. Source of truth: the `extaeasy-app` project (copy its `index.html`, `src/` and `public/` here).
- `webapp-legacy/index.html` — the previous app, still served at `/legacy/`.
- `server.py` — serves the app at `/`, the OpenAI endpoint at `/api/llm` (key stays on the server, 20 requests/min per client), and runs the Telegram bot: `/start` → «Open ExtaEasy», plus a menu button that opens the app.
- The old bot flows (`main.py`, `handlers/`) are kept but not started.

## Run locally

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn server:app --reload
```
Open http://127.0.0.1:8000. (Inside Telegram the app needs a public https link — that comes with the deploy.)

`.env`:
```
BOT_TOKEN=...
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
WEBAPP_URL=https://<your-railway-domain>
```

## Deploy (Railway)

1. Commit & push to GitHub.
2. railway.com → New Project → Deploy from GitHub repo → `ExtaEasy_bot`.
3. Service → Settings → Networking → **Generate Domain**. Copy it (https://….up.railway.app).
4. Variables: `BOT_TOKEN`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `WEBAPP_URL` = that domain.
5. Railway redeploys. Open the domain in a browser — that's the web app. Open the bot in Telegram → /start → «Open ExtaEasy» — that's the Mini App.
6. Stop any local copy of the bot first: one token, one running instance.

---

# ExtaEasy bot v2

Подбор новых поз под тела и предпочтения пары + объяснение «почему тебе подходит».

## Как устроено

- `handlers/flow_v2.py` — весь сценарий бота: роль → 7 вопросов «профиль комфорта» → (по желанию) описание любимой позы текстом/голосом → 3 карточки → ещё / размер / позвать партнёра.
- `logic/profile.py` — вопросы квиза и как каждый ответ влияет на параметры поз.
- `logic/recommender.py` — формула. Ранжирует 40 поз и раскладывает балл на причины.
- `logic/llm.py` — OpenAI: голос → текст, описание → параметры, объяснение результатов. Без ключа бот работает, просто без этих функций.
- `logic/vectors.py` — параметры поз (+3 новых: `clit_access`, `lumbar_flexion`, `lumbar_extension`, пока оценены по тегам).
- `logic/deep.py` + `handlers/deep_flow.py` — углублённый профиль (5 блоков) → сообщение «Как со мной» → позы с учётом профиля.
- `storage.py` — SQLite: профиль, 18+, `/forget`. Шифрование при заданном `DATA_KEY`.
- `data/poses.json` — 40 поз.
- `_backup_v1/` — копия старой версии (не уходит в git).

## Запуск локально

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py
```

`.env`:
```
BOT_TOKEN=...
OPENAI_API_KEY=sk-...        # необязательно
OPENAI_MODEL=gpt-4o-mini     # необязательно
DATA_KEY=...                 # ключ шифрования, см. ниже
```

Сгенерировать `DATA_KEY` один раз:
```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```
Не теряй его: без него сохранённые профили не прочитать.

## Деплой (Railway)

1. Закоммить и запушь проект на GitHub (`.env` в git не попадает).
2. railway.com → New Project → Deploy from GitHub repo → выбрать репозиторий.
3. Variables → добавить `BOT_TOKEN`, `OPENAI_API_KEY`, `DATA_KEY` и `DB_PATH=/data/extaeasy.db`.
   Сервис → Settings → **Volumes** → подключить диск с путём `/data` (иначе база стирается при каждом деплое).
4. Railway сам поставит зависимости и запустит `python main.py` (см. `Procfile`).
5. Локальный бот при этом должен быть выключен: один токен — один запущенный экземпляр.
