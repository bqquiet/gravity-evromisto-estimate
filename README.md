<div align="center">

# Gravity × Євромісто

**Інтерактивний план і кошторис розумного дому, електрики та безпеки для квартир ЖК «Євромісто».**

[**Відкрити сайт ↗**](https://evromisto.gravity.com.ua/) · [Інтерактивний план](https://evromisto.gravity.com.ua/#plan) · [Кошторис](https://evromisto.gravity.com.ua/#estimate)

![Vanilla JavaScript](https://img.shields.io/badge/Vanilla_JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare_D1-262626?style=for-the-badge&logo=cloudflare&logoColor=white)

</div>

## 🏠 Про проєкт

Сайт допомагає власникам квартир ЖК «Євромісто» підібрати комплектацію перед консультацією з Gravity. На плані можна побачити, де працюють освітлення, клімат-контроль, сигналізація та інші системи. У кошторисі поруч видно, які системи входять у кожен пакет і скільки вони коштують.

Для кожного із **6 планувань площею від 39 до 87 м²** є **4 комплектації**. Таблиця порівнює пакети за системами й показує кабелізацію окремо. До проєкту входять **24 PDF-кошториси** та **12 оригінальних PDF-пропозицій Gravity**.

## 🎨 Інтерфейс

[![Інтерактивний план квартири 87 м² на десктопі з позначками систем і вибором пакета](docs/evromisto-preview.png)](https://evromisto.gravity.com.ua/#plan)

| План на мобільному | Приклад PDF-кошторису |
| :---: | :---: |
| <a href="https://evromisto.gravity.com.ua/#plan"><img src="docs/evromisto-mobile.png" width="205" alt="Інтерактивний план квартири на телефоні"></a> | <a href="https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf"><img src="docs/evromisto-quote.png" width="315" alt="PDF-кошторис мінімального пакета для квартири 39 м²"></a> |

## 🧭 Як користуватися

1. Обери планування або завантаж власний план у PDF чи у вигляді зображення.
2. Натисни позначку на плані, щоб переглянути вибрану систему.
3. Порівняй комплектації за складом і ціною. Відкрий PDF-кошторис або завантаж PDF-пропозиції.

## 🚀 Локальний запуск

З кореня репозиторію запусти простий HTTP-сервер за допомогою Python 3.

```bash
python -m http.server 8000 --directory dist/client
```

Відкрий [http://localhost:8000](http://localhost:8000/). Фронтенд на HTML, CSS і JavaScript працює без збірки.

<details>
<summary><strong>Структура проєкту та серверна частина</strong></summary>

| Шлях | Призначення |
| --- | --- |
| [`dist/client/`](dist/client/) | Фронтенд, графіка, відео й PDF. |
| [`dist/server/`](dist/server/) | Cloudflare Worker для форми консультації. |
| [`drizzle/`](drizzle/) | SQL-міграція для Cloudflare D1. |
| [`scripts/build-quotes.py`](scripts/build-quotes.py) | Генерація та перевірка PDF-кошторисів. |

Репозиторій містить обробник `POST /api/consultation` з інтеграціями KeyCRM і Telegram. Для роботи форми під’єднай базу D1 у [`dist/server/wrangler.json`](dist/server/wrangler.json), застосуй SQL-міграцію та задай змінні й секрети Worker за шаблоном [`.env.example`](.env.example).

</details>

---

<div align="center">
  <b>Розробив <a href="https://github.com/bqquiet">Andrii BAKALEIKO · @bqquiet</a></b>
</div>
