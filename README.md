<div align="center">

# Gravity × Євромісто

Інтерактивний план і кошторис розумного дому, електрики та безпеки.

[**Відкрити сайт ↗**](https://evromisto.gravity.com.ua/) · [Кошторис](https://evromisto.gravity.com.ua/#estimate) · [Зразок PDF](https://evromisto.gravity.com.ua/quotes/evromisto-39-1.pdf)

</div>

---

## Про проєкт

Сайт допомагає власникам квартир ЖК «Євромісто» обрати планування, зрозуміти, де працюють системи розумного дому, і оцінити вартість комплектації перед консультацією з Gravity.

- **План квартири.** Шість планувань від 39 до 87 м² з позначками освітлення, клімату й безпеки. Можна також завантажити власний план.
- **Порівняння пакетів.** Чотири комплектації з цінами за системами й окремим розділом кабелізації.
- **Документи.** 24 PDF-кошториси й 12 оригінальних пропозицій Gravity.

## Локальний запуск

Запусти команду з кореня репозиторію та відкрий [localhost:8000](http://localhost:8000/).

```bash
python -m http.server 8000 --directory dist/client
```

<details>
<summary>Серверна частина та генерація PDF</summary>

Фронтенд на HTML, CSS і JavaScript запускається без збірки. Форму консультації обробляє [Cloudflare Worker](dist/server/) з інтеграціями KeyCRM і Telegram. Для форми під’єднай D1 у [конфігурації Worker](dist/server/wrangler.json), застосуй [SQL-міграцію](drizzle/) і задай змінні за шаблоном [`.env.example`](.env.example).

[Скрипт Python](scripts/build-quotes.py) генерує й перевіряє PDF-кошториси.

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
