import base64
import csv
import io
import math
import re
from pathlib import Path
from statistics import fmean
from zipfile import ZipFile

from docx import Document
from PIL import Image
from pptx import Presentation
from pypdf import PdfReader


def csv_summary(text):
    rows = list(csv.reader(io.StringIO(text)))
    if len(rows) < 2:
        raise ValueError("Expected a header and data rows.")
    stats = [f"{len(rows)-1} rows, {len(rows[0])} columns"]
    for i, key in enumerate(rows[0][:50]):
        try:
            vals = [float(r[i]) for r in rows[1:] if len(r) > i and r[i].strip()]
            if vals and all(map(math.isfinite, vals)):
                stats.append(f"{key}: count {len(vals)}, min {min(vals):g}, max {max(vals):g}, mean {fmean(vals):g}, sum {sum(vals):g}")
        except ValueError:
            continue
    return "\n".join(stats)


def extract(name, encoded):
    raw = base64.b64decode(encoded, validate=True)
    if not raw or len(raw) > 5_242_880:
        raise ValueError("Choose a nonempty file up to 5 MB.")
    ext = Path(name).suffix.lower()
    stream = io.BytesIO(raw)
    if ext in (".jpg", ".jpeg", ".png", ".webp"):
        with Image.open(stream) as img:
            if img.width * img.height > 20_000_000:
                raise ValueError("Image exceeds 20 megapixels.")
            img.verify()
        return "Vision", "", encoded
    if ext in (".docx", ".pptx"):
        with ZipFile(stream) as z:
            if sum(i.file_size for i in z.infolist()) > 32_000_000:
                raise ValueError("Document too large.")
        if ext == ".docx":
            text = "\n".join(p.text for p in Document(stream).paragraphs)
        else:
            text = "\n".join(s.text for slide in Presentation(stream).slides
                             for s in slide.shapes if s.has_text_frame)
    elif ext == ".pdf":
        text = "\n".join(p.extract_text() for p in PdfReader(stream).pages[:30])
    else:
        text = raw.decode("utf-8-sig")
        if ext == ".csv":
            return "Data Analyst", csv_summary(text) + "\n" + text[:10000], None
    if not text.strip():
        raise ValueError("No readable text found.")
    return "Document", text[:12000], None


def slides(task):
    deck = Presentation()
    slide = deck.slides.add_slide(deck.slide_layouts[0])
    slide.shapes.title.text = task["title"]
    slide.placeholders[1].text = "AURA  /  Workforce report"
    heading = "Overview"
    lines = []

    def flush():
        if lines:
            slide = deck.slides.add_slide(deck.slide_layouts[1])
            slide.shapes.title.text = heading[:65]
            slide.placeholders[1].text = "\n".join(lines)
            lines.clear()

    import textwrap
    for line in task["result"].replace("**", "").splitlines():
        if re.match("^#{1,6} ", line):
            flush()
            heading = line.lstrip("# ")
        else:
            for part in textwrap.wrap(line.strip("- "), 52):
                lines.append(part)
                if len(lines) == 7:
                    flush()
    flush()
    out = io.BytesIO()
    deck.save(out)
    return out.getvalue()
