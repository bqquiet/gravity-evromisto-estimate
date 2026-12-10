<div align="center">

# Gravity × Євромісто

**Інтерактивний кошторис розумного дому, електрики та безпеки для квартир ЖК «Євромісто»**

[**Відкрити сайт ↗**](https://evromisto.gravity.com.ua/) · [Переглянути планування](https://evromisto.gravity.com.ua/#apartments) · [Зразок PDF](https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf)

**6 планувань** від 39 до 87 м² · **4 комплектації** · **24 PDF-кошториси**

</div>

---

## Від плану квартири до кошторису

Власник квартири може оцінити бюджет ще до консультації з Gravity. У конфігураторі видно, де розташовані системи, що входить до кожного пакета й скільки коштує вибрана комплектація.

1. **Обрати планування.** Відкрити креслення своєї квартири або завантажити власний план у PDF чи у вигляді зображення.
2. **Переглянути системи на плані.** Натиснути позначку, щоб побачити опис освітлення, клімат-контролю, сигналізації чи іншої системи.
3. **Порівняти комплектації.** Зіставити ціни за системами, переглянути кабелізацію окремо й завантажити кошторис або оригінальні PDF-пропозиції Gravity.

> **Спробувати на сайті.** [Квартира 64,5 м² · пакет «Розширений»](https://evromisto.gravity.com.ua/?apartment=64-5&tier=extended#estimate)

## Як влаштовано проєкт

| Частина | Що реалізовано |
| --- | --- |
| [Інтерактивний план](dist/client/app.js) | HTML, CSS і JavaScript без збірки. Адреса сторінки зберігає квартиру, пакет, вибрану кімнату або систему, тож посилання відтворює конфігурацію. |
| [Кошторис і PDF](scripts/build-quotes.py) | Сайт і генератор PDF беруть ціни з одних даних. Якщо сума рядків відрізняється від вихідного підсумку, таблиця зберігає цей підсумок і показує примітку. Генератор перевіряє формат А4, рядки й ціни готового PDF. |
| [Форма консультації](dist/server/) | Серверний обробник на Cloudflare Workers використовує D1 для обліку заявок і має інтеграції з KeyCRM та Telegram. |

## Локальний запуск

Потрібен Python 3. З кореня репозиторію запусти команду й відкрий [localhost:8000](http://localhost:8000/).

```bash
python -m http.server 8000 --directory dist/client
```

<details>
<summary>Налаштувати форму консультації</summary>

Під’єднай D1 у [конфігурації Worker](dist/server/wrangler.json), застосуй [SQL-міграцію](drizzle/) і задай змінні за шаблоном [`.env.example`](.env.example). Worker обробляє заявки через `POST /api/consultation`.

</details>

Ліцензія коду — [MIT](LICENSE).

---

## Скриншоти

[![Інтерактивний план квартири на десктопі](docs/evromisto-preview.png)](https://evromisto.gravity.com.ua/#plan)

| План на телефоні | PDF-кошторис |
| :---: | :---: |
| <a href="https://evromisto.gravity.com.ua/#plan"><img src="docs/evromisto-mobile.png" width="196" alt="Інтерактивний план на телефоні"></a> | <a href="https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf"><img src="docs/evromisto-quote.png" width="300" alt="Приклад PDF-кошторису для квартири 39 м²"></a> |

---

# 📫 Contact

- **Email:** [bakalejkoandrij@gmail.com](mailto:bakalejkoandrij@gmail.com)
- **LinkedIn:** [linkedin.com/in/andrii-bakaleiko](https://linkedin.com/in/andrii-bakaleiko)
- **GitHub:** [github.com/bqquiet](https://github.com/bqquiet)

---

<div align="center">
  <b>made by <a href="https://github.com/bqquiet">bqquiet</a></b>
</div>
