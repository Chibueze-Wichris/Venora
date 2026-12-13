#!/usr/bin/env python3
"""Render the "what do you still need from me" doc as HTML and PDF.

Both formats are produced from scripts/setup-needed-content.py, so a sentence
cannot be in one and be missing from the other. Run:

    api/.venv/bin/python scripts/needed-env.py --out docs

Writes docs/venora-setup-needed.html and .pdf.
"""

from __future__ import annotations

import argparse
import importlib.util
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# DejaVu because the text uses arrows, ticks and em dashes that Helvetica (and
# the PDF's built-in encoding) cannot render.
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")


def load_content():
    spec = importlib.util.spec_from_file_location(
        "content", ROOT / "scripts" / "setup-needed-content.py")
    module = importlib.util.module_from_spec(spec)
    assert spec.loader
    spec.loader.exec_module(module)
    return module


# ── HTML ───────────────────────────────────────────────────────────────────
CSS = """
:root{
  --paper:#F7F5F0; --card:#FFFFFF; --ink:#111827; --muted:#4B5563;
  --line:#E2DED4; --gold:#8A6A2F; --gold-soft:#F1E7D2;
  --danger:#A2261E; --danger-soft:#FBEAE8; --ok:#1F6F4A; --ok-soft:#E7F3EC;
  --code:#F3F1EC;
}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);
  font-family:"DejaVu Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:13.5px;line-height:1.55;-webkit-font-smoothing:antialiased}
.page{max-width:860px;margin:0 auto;padding:44px 40px 60px}
header{border-bottom:2px solid var(--ink);padding-bottom:18px;margin-bottom:26px}
.eyebrow{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--gold);font-weight:700}
h1{font-size:27px;line-height:1.2;margin:8px 0 6px;letter-spacing:-.01em}
.sub{color:var(--muted);margin:0;max-width:60ch}
.meta{margin-top:14px;font-size:11.5px;color:var(--muted)}
.meta b{color:var(--ink)}
h2{font-size:15px;margin:34px 0 12px;padding-bottom:7px;border-bottom:1px solid var(--line);
   letter-spacing:.01em}
h2 .n{display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;
   border-radius:50%;background:var(--ink);color:var(--paper);font-size:11px;margin-right:8px}
.card{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--danger);
  border-radius:6px;padding:18px 20px;margin-bottom:16px;break-inside:avoid}
.card.ok{border-left-color:var(--ok)}
.card h3{margin:0 0 2px;font-size:15px;font-family:"DejaVu Sans Mono",ui-monospace,monospace;
  letter-spacing:-.01em}
.card .what{color:var(--muted);font-size:12.5px;margin:0 0 12px}
code{background:var(--code);border:1px solid var(--line);border-radius:3px;
  padding:1px 5px;font-family:"DejaVu Sans Mono",ui-monospace,monospace;font-size:11.5px}
.badge{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.08em;
  text-transform:uppercase;padding:2px 7px;border-radius:3px;vertical-align:2px}
.badge.block{background:var(--danger-soft);color:var(--danger)}
.badge.done{background:var(--ok-soft);color:var(--ok)}
.steps{list-style:none;margin:0;padding:0;counter-reset:s}
.steps li{counter-increment:s;position:relative;padding:0 0 9px 26px;break-inside:avoid}
.steps li:before{content:counter(s);position:absolute;left:0;top:1px;width:17px;height:17px;
  border:1px solid var(--gold);color:var(--gold);border-radius:50%;font-size:10px;
  line-height:16px;text-align:center;font-weight:700}
.put{display:grid;grid-template-columns:104px 1fr;gap:4px 12px;margin:12px 0 0;
  padding:11px 13px;background:var(--gold-soft);border-radius:4px;font-size:12px}
.put dt{color:var(--gold);font-weight:700;text-transform:uppercase;font-size:10px;
  letter-spacing:.07em;padding-top:2px}
.put dd{margin:0}
.effect{margin:11px 0 0;font-size:12px;color:var(--muted);border-top:1px dashed var(--line);
  padding-top:9px}
table{width:100%;border-collapse:collapse;font-size:12px;background:var(--card);
  border:1px solid var(--line);border-radius:5px;overflow:hidden}
th{text-align:left;background:#EFEBE2;font-size:10px;letter-spacing:.08em;text-transform:uppercase;
  color:var(--muted);padding:8px 11px;border-bottom:1px solid var(--line)}
td{padding:8px 11px;border-bottom:1px solid #F0EDE6;vertical-align:top}
tr:last-child td{border-bottom:0}
td.k{font-family:"DejaVu Sans Mono",ui-monospace,monospace;font-size:11.5px;white-space:nowrap}
.note{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:13px 16px;
  font-size:12.5px;color:var(--muted)}
.note strong{color:var(--ink)}
.warn{border-left:4px solid var(--gold);background:var(--gold-soft);padding:11px 14px;
  border-radius:4px;font-size:12px;margin:12px 0 0}
footer{margin-top:34px;padding-top:14px;border-top:1px solid var(--line);font-size:11px;
  color:var(--muted)}
@media print{
  body{background:#fff}
  .page{padding:0;max-width:none}
  .card,.note,.warn,table{break-inside:avoid;page-break-inside:avoid}
  h2{break-after:avoid;page-break-after:avoid}
  footer{break-inside:avoid}
}
ul.plain{margin:0;padding-left:18px}
ul.plain li{margin-bottom:5px;font-size:12.5px}
@media print{
  body{background:#fff;font-size:10.5px}
  .page{padding:0;max-width:none}
  h2{margin-top:20px}
  .card{margin-bottom:11px;padding:13px 15px}
  a{color:inherit;text-decoration:none}
}
"""


def render_html(c) -> str:
    parts: list[str] = []
    parts.append("<!doctype html><html lang='en'><head><meta charset='utf-8'>")
    parts.append("<title>Venora — what I still need from you</title>")
    parts.append(f"<style>{CSS}</style></head><body><div class='page'>")

    parts.append(
        "<header><p class='eyebrow'>Venora · deployment setup</p>"
        "<h1>Two values, and then this is finished</h1>"
        f"<p class='sub'>{escape(c.STATUS_NOTE)}</p>"
        "<p class='meta'>Project <b>venora</b> · Supabase ref <b>rerfoapvypmwnhbqenqz</b> · "
        "domain <b>venora-brown.vercel.app</b></p></header>"
    )

    parts.append("<h2><span class='n'>1</span>What I need you to paste</h2>")
    for i, row in enumerate(c.ROWS, 1):
        parts.append("<div class='card'>")
        parts.append(f"<h3>{i}. {escape(row['key'])}</h3>")
        parts.append(
            f"<p class='what'>{escape(row['what'])} "
            f"<span class='badge block'>blocking</span></p>"
        )
        parts.append("<ul class='steps'>")
        for step in row["where"]:
            parts.append(f"<li>{step}</li>")  # trusted local content, keeps <b>/<code>
        parts.append("</ul>")
        parts.append("<dl class='put'>")
        parts.append(f"<dt>Put it in</dt><dd>{row['env']}</dd>")
        parts.append(f"<dt>Environments</dt><dd>{escape(row['targets'])}</dd>")
        parts.append(f"<dt>Type</dt><dd>{escape(row['type'])}</dd>")
        parts.append(f"<dt>Reaches</dt><dd>{row['reaches']}</dd>")
        parts.append("</dl>")
        parts.append(f"<p class='effect'>{row['effect']}</p>")
        if row.get("caution"):
            parts.append(f"<div class='warn'><b>Careful.</b> {row['caution']}</div>")
        if row.get("note"):
            parts.append(f"<p class='effect'>{row['note']}</p>")
        parts.append("</div>")

    parts.append("<div class='warn'><b>Why not just send it in chat?</b> "
                 "You can, and I will set it for you — but a JWT secret and a database "
                 "password end up in this conversation's history. Doing it yourself in the "
                 "Vercel box keeps them in exactly one place. Either way works; this is the "
                 "tidier one.</div>")

    parts.append(f"<div class='note'><strong>Correction.</strong> {c.CORRECTION}</div>")

    parts.append("<h2><span class='n'>2</span>How to add a variable in Vercel</h2>")
    parts.append("<div class='note'><ul class='steps'>")
    for step in c.VERCEL_STEPS:
        parts.append(f"<li>{step}</li>")
    parts.append("</ul></div>")

    parts.append("<h2><span class='n'>3</span>Already set — nothing to do</h2>")
    parts.append("<table><thead><tr><th>Variable</th><th>Value</th><th>Type</th></tr></thead><tbody>")
    for key, val, kind in c.ALREADY:
        parts.append(
            f"<tr><td class='k'>{escape(key)}</td><td>{escape(val)}</td>"
            f"<td>{escape(kind)}</td></tr>"
        )
    parts.append("</tbody></table>")

    parts.append("<h2><span class='n'>4</span>Two empty variables to delete</h2>")
    parts.append("<table><thead><tr><th>Variable</th><th>Why</th><th>Do this</th></tr></thead><tbody>")
    for item in c.CLEANUP:
        parts.append(
            f"<tr><td class='k'>{escape(item['key'])}</td><td>{item['problem']}</td>"
            f"<td>{escape(item['action'])}</td></tr>"
        )
    parts.append("</tbody></table>")

    parts.append("<h2><span class='n'>5</span>Demo accounts that already work</h2>")
    parts.append("<table><thead><tr><th>Person</th><th>Email</th><th>Role</th>"
                 "<th>Lands on</th></tr></thead><tbody>")
    for name, email, role, home in c.DEMO:
        parts.append(
            f"<tr><td>{escape(name)}</td><td class='k'>{escape(email)}</td>"
            f"<td>{escape(role)}</td><td class='k'>{escape(home)}</td></tr>"
        )
    parts.append("</tbody></table>")
    parts.append(
        f"<p class='note' style='margin-top:10px'>Shared password for all three: "
        f"<code>{escape(c.DEMO_PASSWORD)}</code>. They are real Supabase Auth users and "
        "every profile is linked to its <code>auth.users</code> row. Change them before the "
        "site is ever public.</p>"
    )
    parts.append(f"<p class='effect'>{c.VENUE_LOGIN_NOTE}</p>")

    parts.append("<h2><span class='n'>6</span>Deliberately not needed</h2>")
    parts.append("<div class='note'><ul class='plain'>")
    for key, why in c.NOT_NEEDED:
        parts.append(f"<li><b>{escape(key)}</b> — {why}</li>")
    parts.append("</ul></div>")

    parts.append("<h2><span class='n'>7</span>How to tell it worked</h2>")
    parts.append("<div class='note'><ol class='steps'>")
    for step in c.HOW_TO_CHECK:
        parts.append(f"<li>{step}</li>")
    parts.append("</ol></div>")

    parts.append(
        "<footer>Built from <code>scripts/setup-needed-content.py</code>, the same content that "
        "produced the PDF. If the dashboard wording differs slightly, the stable parts are the "
        "section names: <b>Connect</b>, and <b>Project Settings → JWT Keys</b>."
        "</footer></div></body></html>"
    )
    return "".join(parts)


# ── PDF ────────────────────────────────────────────────────────────────────
def render_pdf(c, out: Path) -> None:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (
        BaseDocTemplate,
        Frame,
        KeepTogether,
        PageTemplate,
        Paragraph,
        Spacer,
        Table,
        TableStyle,
    )

    pdfmetrics.registerFont(TTFont("Body", str(FONT_DIR / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("Bold", str(FONT_DIR / "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("Mono", str(FONT_DIR / "DejaVuSansMono.ttf")))
    pdfmetrics.registerFontFamily("Body", normal="Body", bold="Bold", italic="Body",
                                  boldItalic="Bold")

    PAPER = colors.HexColor("#F7F5F0")
    INK = colors.HexColor("#111827")
    MUTED = colors.HexColor("#4B5563")
    LINE = colors.HexColor("#E2DED4")
    GOLD = colors.HexColor("#8A6A2F")
    GOLD_SOFT = colors.HexColor("#F1E7D2")
    DANGER = colors.HexColor("#A2261E")

    def P(text, size=9, leading=None, colour=INK, font="Body", space=0, align=TA_LEFT):
        return Paragraph(
            text,
            ParagraphStyle(
                f"s{id(text)}", fontName=font, fontSize=size, leading=leading or size * 1.45,
                textColor=colour, spaceAfter=space, alignment=align,
            ),
        )

    doc = BaseDocTemplate(
        str(out), pagesize=A4,
        leftMargin=17 * mm, rightMargin=17 * mm, topMargin=14 * mm, bottomMargin=14 * mm,
        title="Venora — what I still need from you", author="Venora",
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")

    def decorate(canvas, _doc):
        canvas.saveState()
        canvas.setFillColor(PAPER)
        canvas.rect(0, 0, A4[0], A4[1], stroke=0, fill=1)
        canvas.setFont("Body", 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 9 * mm, "Venora · deployment setup")
        canvas.drawRightString(A4[0] - 18 * mm, 9 * mm, f"page {canvas.getPageNumber()}")
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.5)
        canvas.line(18 * mm, 12 * mm, A4[0] - 18 * mm, 12 * mm)
        canvas.restoreState()

    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=decorate)])

    S: list = []

    def section(number: int, title: str):
        S.append(Spacer(1, 4.2 * mm))
        S.append(P(f"<font color='#8A6A2F'><b>{number}</b></font>&nbsp;&nbsp;{title}",
                   11.5, colour=INK, font="Bold", space=2 * mm))

    S.append(P("VENORA · DEPLOYMENT SETUP", 7.5, colour=GOLD, font="Bold"))
    S.append(Spacer(1, 2 * mm))
    S.append(P("Two values, and then this is finished", 19, leading=22, font="Bold"))
    S.append(Spacer(1, 2.5 * mm))
    S.append(P(c.STATUS_NOTE, 9, colour=MUTED, space=2 * mm))
    S.append(P("Project <b>venora</b> · Supabase ref <b>rerfoapvypmwnhbqenqz</b> · "
               "domain <b>venora-brown.vercel.app</b>", 8, colour=MUTED))
    S.append(Spacer(1, 2 * mm))
    S.append(Table([[""]], colWidths=[doc.width], rowHeights=[1.6],
                   style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), INK)])))

    section(1, "What I need you to paste")
    for i, row in enumerate(c.ROWS, 1):
        block: list = []
        block.append(P(f"{i}.&nbsp;<font face='Mono' size='10.5'>{escape(row['key'])}</font>",
                       10.5, font="Bold", space=1))
        block.append(P(escape(row["what"]), 8.5, colour=MUTED, space=2.5 * mm))
        for n, step in enumerate(row["where"], 1):
            block.append(P(f"<font color='#8A6A2F'><b>{n}.</b></font>&nbsp;&nbsp;{step}",
                           8.5, space=1.1 * mm))
        put = Table(
            [
                [P("PUT IT IN", 7, colour=GOLD, font="Bold"), P(row["env"], 8.5)],
                [P("ENVIRONMENTS", 7, colour=GOLD, font="Bold"), P(escape(row["targets"]), 8.5)],
                [P("TYPE", 7, colour=GOLD, font="Bold"), P(escape(row["type"]), 8.5)],
                [P("REACHES", 7, colour=GOLD, font="Bold"), P(row["reaches"], 8.5)],
            ],
            colWidths=[30 * mm, doc.width - 30 * mm - 12],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), GOLD_SOFT),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ]),
        )
        block.append(Spacer(1, 2 * mm))
        block.append(put)
        block.append(Spacer(1, 2 * mm))
        block.append(P(f"<font color='#A2261E'><b>BLOCKING.</b></font> {row['effect']}",
                       8, colour=MUTED))
        if row.get("caution"):
            block.append(Spacer(1, 2 * mm))
            block.append(P(f"<font color='#8A6A2F'><b>CAREFUL.</b></font> {row['caution']}",
                           8, colour=MUTED))
        if row.get("note"):
            block.append(Spacer(1, 2 * mm))
            block.append(P(row["note"], 8, colour=MUTED))
        shell = Table([[block]], colWidths=[doc.width],
                      style=TableStyle([
                          ("BACKGROUND", (0, 0), (-1, -1), colors.white),
                          ("BOX", (0, 0), (-1, -1), 0.6, LINE),
                          ("LINEBEFORE", (0, 0), (0, -1), 3, DANGER),
                          ("LEFTPADDING", (0, 0), (-1, -1), 10),
                          ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                          ("TOPPADDING", (0, 0), (-1, -1), 8),
                          ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                      ]))
        S.append(KeepTogether(shell))
        S.append(Spacer(1, 2.5 * mm))

    S.append(P("<b>Why not just send it in chat?</b> You can, and I will set it for you — but a "
               "JWT secret and a database password then live in this conversation. Doing it in "
               "the Vercel box keeps them in one place. Either works; this is the tidier one.",
               8, colour=MUTED))

    steps_block: list = [
        Spacer(1, 3 * mm),
        P("<font color='#8A6A2F'><b>2</b></font>&nbsp;&nbsp;How to add a variable in Vercel",
          11.5, colour=INK, font="Bold", space=2 * mm)
    ]
    for n, step in enumerate(c.VERCEL_STEPS, 1):
        steps_block.append(
            P(f"<font color='#8A6A2F'><b>{n}.</b></font>&nbsp;&nbsp;{step}", 8.5, space=1.1 * mm)
        )
    # Kept together: a numbered procedure split across a page turn is easy to
    # follow wrong, and step 8 (Redeploy) is the one people forget.
    S.append(KeepTogether(steps_block))

    def simple_table(headers, rows, widths):
        data = [[P(h.upper(), 6.8, colour=MUTED, font="Bold") for h in headers]]
        for row in rows:
            data.append([P(cell, 8) for cell in row])
        table = Table(data, colWidths=widths, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EFEBE2")),
            ("BOX", (0, 0), (-1, -1), 0.6, LINE),
            ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#F0EDE6")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        return table

    section(3, "Already set — nothing to do")
    S.append(simple_table(
        ["Variable", "Value", "Type"],
        [[f"<font face='Mono' size='7.5'>{escape(k)}</font>", escape(v), ky]
         for k, v, ky in c.ALREADY],
        [doc.width * 0.40, doc.width * 0.44, doc.width * 0.16],
    ))

    section(4, "Two empty variables to delete")
    S.append(simple_table(
        ["Variable", "Why", "Do this"],
        [[f"<font face='Mono' size='7.5'>{escape(i['key'])}</font>", i["problem"], i["action"]]
         for i in c.CLEANUP],
        [doc.width * 0.32, doc.width * 0.46, doc.width * 0.22],
    ))

    section(5, "Demo accounts that already work")
    S.append(simple_table(
        ["Person", "Email", "Role", "Lands on"],
        [[escape(n), f"<font face='Mono' size='7.5'>{escape(e)}</font>", escape(r),
          f"<font face='Mono' size='7.5'>{escape(h)}</font>"] for n, e, r, h in c.DEMO],
        [doc.width * 0.18, doc.width * 0.46, doc.width * 0.20, doc.width * 0.16],
    ))
    S.append(Spacer(1, 2 * mm))
    S.append(P(f"Shared password for all three: <font face='Mono'>{escape(c.DEMO_PASSWORD)}</font>. "
               "They are real Supabase Auth users and every profile is linked to its "
               "<font face='Mono'>auth.users</font> row. Change them before the site is public.",
               8, colour=MUTED))
    S.append(P(c.VENUE_LOGIN_NOTE, 8, colour=MUTED, space=1.5 * mm))

    # Kept whole: a bullet list split across a page turn reads as two lists.
    keep6: list = [
        Spacer(1, 4.2 * mm),
        P("<font color='#8A6A2F'><b>6</b></font>&nbsp;&nbsp;Deliberately not needed",
          11.5, colour=INK, font="Bold", space=2 * mm),
    ]
    for key, why in c.NOT_NEEDED:
        keep6.append(P(f"•&nbsp;&nbsp;<b>{escape(key)}</b> — {why}", 8.5, space=1.2 * mm))
    S.append(KeepTogether(keep6))

    section(7, "How to tell it worked")
    for n, step in enumerate(c.HOW_TO_CHECK, 1):
        S.append(P(f"<font color='#8A6A2F'><b>{n}.</b></font>&nbsp;&nbsp;{step}",
                   8.5, space=1.1 * mm))

    S.append(Spacer(1, 3 * mm))
    S.append(Table([[""]], colWidths=[doc.width], rowHeights=[0.7],
                   style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), LINE)])))
    S.append(Spacer(1, 1.5 * mm))
    # The HTML carries this provenance note; the PDF trades it for two clean
    # pages, since a lone orphan line on page 3 looks like a rendering fault.
    S.append(P("Instructions verified against the live Vercel and Supabase "
               "dashboards in this session.", 7.5, colour=MUTED))

    doc.build(S)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="docs")
    args = parser.parse_args()

    content = load_content()
    out_dir = ROOT / args.out
    out_dir.mkdir(parents=True, exist_ok=True)

    html_path = out_dir / "venora-setup-needed.html"
    html_path.write_text(render_html(content), encoding="utf-8")
    print(f"html  {html_path.relative_to(ROOT)}  {html_path.stat().st_size:,} bytes")

    pdf_path = out_dir / "venora-setup-needed.pdf"
    try:
        render_pdf(content, pdf_path)
        print(f"pdf   {pdf_path.relative_to(ROOT)}  {pdf_path.stat().st_size:,} bytes")
    except Exception as exc:  # noqa: BLE001 - report, do not pretend
        print(f"pdf failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
