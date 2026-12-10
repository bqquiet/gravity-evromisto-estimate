# Gravity Evromisto

Interactive floor plans and smart-home estimates for the Evromisto residential complex.

**[🖥️ Open the website](https://evromisto.gravity.com.ua/)**

---

## 🏠 Features

- **6 floor plans** from 39 to 87 m² with interactive system markers
- **4 packages** with side-by-side comparison of content and price
- **24 PDF estimates** and 12 original Gravity proposals
- **Custom plan upload** as PDF or image

## 📸 Preview

<table>
  <tr>
    <td><img src="docs/evromisto-home.jpg" alt="Home screen"></td>
    <td><img src="docs/evromisto-plan.jpg" alt="Interactive 87 m² floor plan"></td>
  </tr>
  <tr>
    <td align="center"><sub>Home screen</sub></td>
    <td align="center"><sub>Interactive plan, 87 m²</sub></td>
  </tr>
</table>

## 🛠️ Stack

`HTML` `CSS` `JavaScript` · `Cloudflare Workers` `D1` · `Python`

## 📁 Structure

```
dist/      built site
docs/      screenshots
drizzle/   database migrations
scripts/   utility scripts
```

## ⚡ Getting started

PDF quotes are generated from the site data (`dist/client/data.js`, `dist/client/apartments.js`).

**Requirements:** Node.js, Python 3.10+, and Arial or DejaVu Sans installed (needed for Cyrillic in PDFs).

```bash
pip install reportlab pypdf

python scripts/build_quotes.py            # build 24 quotes into dist/client/quotes
python scripts/build_quotes.py --check    # validate existing PDFs against site data
```

---

## 📬 Contact

- **Email:** [bakalejkoandrij@gmail.com](mailto:bakalejkoandrij@gmail.com)
- **LinkedIn:** [linkedin.com/in/andrii-bakaleiko](https://linkedin.com/in/andrii-bakaleiko)
- **GitHub:** [github.com/bqquiet](https://github.com/bqquiet)

---

<p align="center"><b>made by <a href="https://github.com/bqquiet">bqquiet</a></b></p>
