# Gravity × Євромісто

Інтерактивний план і кошторис розумного дому, електрики та безпеки для квартир ЖК «Євромісто».

[**Відкрити сайт**](https://evromisto.gravity.com.ua/) · [Кошторис](https://evromisto.gravity.com.ua/#estimate) · [Приклад PDF](https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf)

## Про проєкт

- **6 планувань, 39–87 м².** Системи позначені на плані квартири. Можна також завантажити власний план.
- **4 комплектації.** Пакети можна порівняти за складом і ціною. Кабелізація виведена окремо.
- **24 PDF-кошториси та 12 оригінальних пропозицій Gravity.** Документи доступні для завантаження з відповідного планування.

## Локальний запуск

З кореня репозиторію запусти HTTP-сервер за допомогою Python 3.

```bash
python -m http.server 8000 --directory dist/client
```

Відкрий [http://localhost:8000](http://localhost:8000/). Для фронтенду на HTML, CSS і JavaScript збірка не потрібна.

<details>
<summary>Серверна частина та PDF</summary>

Форму консультації обробляє [Cloudflare Worker](dist/server/) на маршруті `POST /api/consultation` з інтеграціями KeyCRM і Telegram. Для запуску під’єднай D1 у [конфігурації Worker](dist/server/wrangler.json), застосуй [SQL-міграцію](drizzle/) і задай змінні за шаблоном [`.env.example`](.env.example).

[Скрипт Python](scripts/build-quotes.py) генерує й перевіряє PDF-кошториси.

</details>

Ліцензія коду — [MIT](LICENSE).

## Скриншоти

[![Інтерактивний план квартири на десктопі](docs/evromisto-preview.png)](https://evromisto.gravity.com.ua/#plan)

<p align="center">
  <a href="https://evromisto.gravity.com.ua/#plan"><img src="docs/evromisto-mobile.png" width="196" alt="Інтерактивний план на телефоні"></a>
  <a href="https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf"><img src="docs/evromisto-quote.png" width="300" alt="Приклад PDF-кошторису для квартири 39 м²"></a>
</p>

---

<div align="center">
  <b>made by <a href="https://github.com/bqquiet">bqquiet</a></b>
</div>
