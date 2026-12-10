"""Build the website's apartment quotes using Node.js, ReportLab, and pypdf."""

import io
import json
import os
import subprocess
from argparse import ArgumentParser
from pathlib import Path

from pypdf import PdfReader
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas


SITE = Path(__file__).resolve().parents[1]
OUTPUT = SITE / "dist" / "client" / "quotes"
ROOM_TYPES = {1: "Однокімнатна", 2: "Двокімнатна", 3: "Трикімнатна"}
BRAND = "Gravity × Evromisto"
INK = HexColor("#223c2b")
GREEN = HexColor("#315b40")
MUTED = HexColor("#506758")
RULE = HexColor("#dbe6db")
WASH = HexColor("#f0f5ee")
DARK = HexColor("#244936")
REGULAR = "Quote"
BOLD = "Quote Bold"
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN = 42
CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN
MISMATCH_NOTE = "Сума рядків відрізняється від підсумку в PDF."
CABLE_NOTE = (
    "У джерелах є ціни для окремих систем. Загальної суми кабелізації немає. "
    "Тире позначає відсутню ціну."
)


def load_source():
    program = """
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
for (const path of ['dist/client/data.js', 'dist/client/apartments.js']) {
  vm.runInContext(readFileSync(path, 'utf8'), context, { filename: path });
}
const source = vm.runInContext('({ tiers: apartmentData.tiers, apartments, cablingCategories, cablingEstimates })', context);
process.stdout.write(JSON.stringify(source));
"""
    result = subprocess.run(
        ["node", "-e", program], cwd=SITE, capture_output=True,
        text=True, encoding="utf-8", check=True,
    )
    return json.loads(result.stdout)


def register_fonts():
    windows_fonts = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    candidates = [
        (windows_fonts / "arial.ttf", windows_fonts / "arialbd.ttf"),
        (
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
            Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        ),
    ]
    for regular, bold in candidates:
        if regular.is_file() and bold.is_file():
            pdfmetrics.registerFont(TTFont(REGULAR, str(regular)))
            pdfmetrics.registerFont(TTFont(BOLD, str(bold)))
            return
    raise RuntimeError("Install Arial or DejaVu Sans to build the Cyrillic PDFs.")


def money(amount):
    if amount is None:
        return "-"
    return f"{amount:,}".replace(",", "\u00a0") + "\u00a0€"


def package_price(amount):
    return "Поза пакетом" if amount == 0 else money(amount)


def text(canvas, value, x, y, size, color=INK, font=REGULAR, right=False):
    canvas.setFont(font, size)
    canvas.setFillColor(color)
    draw = canvas.drawRightString if right else canvas.drawString
    draw(x, y, value)


def paragraph(canvas, value, x, top, width, size=8.7, leading=11):
    lines = simpleSplit(value, REGULAR, size, width)
    for index, line in enumerate(lines):
        text(canvas, line, x, top - index * leading, size, MUTED)
    return top - len(lines) * leading


def table(canvas, entries, x, top, width, compact=False, format_price=money):
    font_size = 9.4 if compact else 10
    for index, (label, amount) in enumerate(entries):
        price = format_price(amount)
        price_width = pdfmetrics.stringWidth(price, BOLD, font_size)
        lines = simpleSplit(label, REGULAR, font_size, width - price_width - 31)
        height = max(20, 10 + 11 * len(lines))
        if index % 2 == 0:
            canvas.setFillColor(WASH)
            canvas.rect(x, top - height, width, height, stroke=0, fill=1)
        for row, line in enumerate(lines):
            text(canvas, line, x + 9, top - 13 - row * 11, font_size)
        text(canvas, price, x + width - 9, top - 13, font_size, GREEN, BOLD, right=True)
        top -= height
    canvas.setStrokeColor(RULE)
    canvas.line(x, top, x + width, top)
    return top


def make_quote(apartment, package, tier, cable_rows):
    area = str(apartment["area"]).replace(".", ",")
    subtitle = f"{ROOM_TYPES[apartment['rooms']]} квартира · {area} м²"
    groups = apartment["prices"]
    subtotals = [(group["name"], group["totals"][tier]) for group in groups]
    total = sum(value for _, value in subtotals)
    details = [
        (group["name"], group["totals"][tier], [(label, values[tier]) for label, values in group["rows"]])
        for group in groups if group["rows"]
    ]

    buffer = io.BytesIO()
    canvas = Canvas(buffer, pagesize=A4, invariant=1, pageCompression=1)
    canvas.setTitle(f"Кошторис · {subtitle} · {package}")
    canvas.setAuthor(BRAND)
    canvas.setSubject("Концептуальний кошторис систем розумного дому")

    text(canvas, BRAND, MARGIN, PAGE_HEIGHT - 48, 14, GREEN, BOLD)
    canvas.setStrokeColor(RULE)
    canvas.line(MARGIN, PAGE_HEIGHT - 62, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 62)
    text(canvas, "Кошторис розумної квартири", MARGIN, PAGE_HEIGHT - 105, 27, INK, BOLD)
    text(canvas, subtitle, MARGIN, PAGE_HEIGHT - 126, 12, MUTED)

    card_top = PAGE_HEIGHT - 146
    canvas.setFillColor(DARK)
    canvas.roundRect(MARGIN, card_top - 65, CONTENT_WIDTH, 65, 10, stroke=0, fill=1)
    text(canvas, f"Пакет «{package}»", MARGIN + 16, card_top - 27, 13, white, BOLD)
    text(canvas, "Сума за розділами", MARGIN + 16, card_top - 45, 10, HexColor("#dbe9d8"))
    text(canvas, money(total), PAGE_WIDTH - MARGIN - 16, card_top - 41, 27, white, BOLD, right=True)

    top = card_top - 88
    text(canvas, "Підсумки за системами", MARGIN, top, 14, GREEN, BOLD)
    top = table(canvas, subtotals, MARGIN, top - 9, CONTENT_WIDTH, format_price=package_price) - 23

    column_gap = 19
    column_width = (CONTENT_WIDTH - column_gap) / 2
    ends = []
    for index, (name, subtotal, rows) in enumerate(details):
        x = MARGIN + index * (column_width + column_gap)
        text(canvas, name, x, top, 12, GREEN, BOLD)
        end = table(canvas, rows, x, top - 9, column_width, compact=True, format_price=package_price)
        if sum(value for _, value in rows) != subtotal:
            end = paragraph(canvas, MISMATCH_NOTE, x, end - 12, column_width)
        ends.append(end)

    top = min(ends) - 26
    text(canvas, "Кабелізація", MARGIN, top, 14, GREEN, BOLD)
    text(canvas, "Оцінюється окремо", PAGE_WIDTH - MARGIN, top, 9.5, MUTED, right=True)
    top = table(canvas, cable_rows, MARGIN, top - 9, CONTENT_WIDTH)
    top = paragraph(canvas, CABLE_NOTE, MARGIN, top - 13, CONTENT_WIDTH)
    if top < 76:
        raise ValueError(f"Quote does not fit for {apartment['id']} / {package}")

    canvas.setStrokeColor(RULE)
    canvas.line(MARGIN, 65, PAGE_WIDTH - MARGIN, 65)
    paragraph(
        canvas,
        "Джерело сум за розділами - підсумкові сторінки двох PDF для обраної квартири. "
        "Пристрої, якими керує клімат-контроль, оцінюють окремо.",
        MARGIN, 51, CONTENT_WIDTH,
    )
    canvas.showPage()
    canvas.save()

    entries = [("Сума за розділами", money(total))]
    entries.extend((label, package_price(amount)) for label, amount in subtotals)
    entries.extend((label, package_price(amount)) for _, _, rows in details for label, amount in rows)
    entries.extend((label, money(amount)) for label, amount in cable_rows)
    mismatches = sum(sum(value for _, value in rows) != subtotal for _, subtotal, rows in details)
    return buffer.getvalue(), subtitle, entries, mismatches


def verify_pdf(data, subtitle, package, entries, mismatches):
    reader = PdfReader(io.BytesIO(data))
    if len(reader.pages) != 1:
        raise ValueError(f"Expected one page for {subtitle} / {package}")
    page = reader.pages[0]
    if abs(float(page.mediabox.width) - PAGE_WIDTH) > 0.01 or abs(float(page.mediabox.height) - PAGE_HEIGHT) > 0.01:
        raise ValueError(f"Expected A4 for {subtitle} / {package}")
    content = " ".join(page.extract_text().split())
    required = [BRAND, subtitle, f"Пакет «{package}»", "Загальної суми кабелізації немає."]
    if any(phrase not in content for phrase in required) or content.count(MISMATCH_NOTE) != mismatches:
        raise ValueError(f"Quote headings or source notes differ for {subtitle} / {package}")

    cursor = 0
    for label, price in entries:
        phrase = " ".join(f"{label} {price}".split())
        start = content.find(phrase, cursor)
        if start < 0:
            raise ValueError(f"Missing quote row for {subtitle} / {package}: {phrase}")
        cursor = start + len(phrase)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate the PDFs already in dist/quotes against the site data.")
    args = parser.parse_args()
    source = load_source()
    register_fonts()
    if not args.check:
        OUTPUT.mkdir(parents=True, exist_ok=True)
    count = 0
    for apartment in source["apartments"]:
        identifier = apartment["id"]
        for tier, package in enumerate(source["tiers"]):
            cable_rows = [
                (label, values[tier]) for label, values in zip(
                    source["cablingCategories"], source["cablingEstimates"][identifier], strict=True,
                )
            ]
            data, subtitle, entries, mismatches = make_quote(apartment, package, tier, cable_rows)
            target = OUTPUT / f"evromisto-{identifier}-{tier + 1}.pdf"
            verify_pdf(target.read_bytes() if args.check else data, subtitle, package, entries, mismatches)
            if not args.check:
                target.write_bytes(data)
            count += 1
    result = "Verified" if args.check else "Built and verified"
    print(f"{result} {count} single-page A4 quotes in {OUTPUT}")


if __name__ == "__main__":
    main()
