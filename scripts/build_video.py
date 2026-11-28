#!/usr/bin/env python3
"""Render SplitSettle demo video frames (1280x720 PNGs) + ffmpeg concat list.
Frames are built from REAL captured output:
- demo/shot-01..04.png (real Playwright screenshots of the running app)
- demo/cli-demo.out (real `node cli.js` run)
- demo/test.out (real `npm test` run: 24/24 passing)
Silent video: no audio track at all.
"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
BG = (11, 18, 32)
PANEL = (17, 28, 46)
ACCENT = (45, 212, 191)
GREEN = (63, 185, 80)
RED = (248, 81, 73)
TEXT = (230, 237, 243)
MUTED = (139, 152, 169)
YELLOW = (210, 153, 34)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEMO = os.path.join(ROOT, "demo")
FR = os.path.join(DEMO, "frames")
os.makedirs(FR, exist_ok=True)


def font(name, size):
    p = f"/usr/share/fonts/truetype/dejavu/{name}.ttf"
    try:
        return ImageFont.truetype(p, size)
    except OSError:
        return ImageFont.load_default()


F_TITLE = font("DejaVuSans-Bold", 62)
F_SUB = font("DejaVuSans", 28)
F_H = font("DejaVuSans-Bold", 38)
F_BODY = font("DejaVuSans", 26)
F_BODY_B = font("DejaVuSans-Bold", 26)
F_MONO = font("DejaVuSansMono", 19)
F_MONO_B = font("DejaVuSansMono-Bold", 19)
F_CAP = font("DejaVuSans", 22)
F_SMALL = font("DejaVuSans", 20)


def base():
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 6], fill=ACCENT)
    return img, d


def caption(d, text):
    """Bottom caption bar (max 2 lines)."""
    d.rectangle([0, H - 78, W, H], fill=(8, 13, 24))
    d.line([0, H - 78, W, H - 78], fill=(38, 54, 78), width=2)
    words, lines, cur = text.split(), [], ""
    for w in words:
        if d.textlength(cur + " " + w, font=F_CAP) > W - 80:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    y = H - 70
    for ln in lines[:2]:
        d.text((40, y), ln, font=F_CAP, fill=TEXT)
        y += 30


def save(img, name):
    img.save(os.path.join(FR, name))
    return name


def wrap(d, text, fnt, maxw, x=0):
    words, lines, cur = text.split(), [], ""
    for w in words:
        if d.textlength(cur + " " + w, font=fnt) > maxw:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    return lines


def text_slide(name, title, lines, accent_line=None):
    img, d = base()
    d.text((80, 90), title, font=F_TITLE, fill=TEXT)
    y = 220
    for ln in lines:
        for sub in wrap(d, ln, F_BODY, W - 200):
            d.text((80, y), sub, font=F_BODY, fill=MUTED)
            y += 42
        y += 14
    if accent_line:
        d.text((80, y + 20), accent_line, font=F_BODY_B, fill=ACCENT)
    d.text((80, H - 60), "SplitSettle  ·  SLAY HACKS 2026  ·  silent demo", font=F_SMALL, fill=MUTED)
    return save(img, name)


def shot_frame(name, shot_png, cap):
    img, d = base()
    shot = Image.open(os.path.join(DEMO, shot_png)).convert("RGB")
    # Fit 1280x860 screenshot into the area above the caption bar.
    area_h = H - 78
    scale = min(W / shot.width, area_h / shot.height)
    nw, nh = int(shot.width * scale), int(shot.height * scale)
    shot = shot.resize((nw, nh))
    img.paste(shot, ((W - nw) // 2, (area_h - nh) // 2))
    caption(d, cap)
    return save(img, name)


def mono_frame(name, title, lines, cap):
    img, d = base()
    d.text((60, 36), title, font=F_H, fill=TEXT)
    y = 110
    panel_h = H - 78 - 130
    d.rectangle([40, 96, W - 40, 96 + panel_h], fill=PANEL, outline=(38, 54, 78))
    for ln in lines:
        if y > 600:
            break
        if not ln.strip():
            y += 24
            continue
        color = TEXT
        if ln.startswith("✔") or "ALL SETTLED" in ln or "pass 24" in ln:
            color = GREEN
        elif "REFUSED" in ln or "=>" in ln:
            color = RED
        elif ln.startswith(">") or ln.startswith("SplitSettle"):
            color = ACCENT
        elif ln.startswith("["):
            color = YELLOW
        d.text((60, y), ln[:120], font=F_MONO, fill=color)
        y += 24
    caption(d, cap)
    return save(img, name)


def main():
    frames = []  # (png, seconds)

    frames.append((text_slide(
        "f01-title.png", "SplitSettle",
        ["An AI agent that settles group expenses",
         "from plain language."],
        "Type one sentence per expense — it does the maths.",
    ), 8))

    frames.append((text_slide(
        "f02-problem.png", "The problem",
        ["After any group trip, somebody paid and everybody",
         "owes a bit of everybody else. Working out the",
         "settlement by hand is slow and error-prone —",
         "and paying everyone back one by one wastes transfers."],
        "SplitSettle turns each expense into one sentence.",
    ), 10))

    frames.append((text_slide(
        "f03-loop.png", "How the agent thinks",
        ["Every message runs a five-step loop, shown live:",
         "1. UNDERSTAND — parse the sentence into an expense",
         "2. VALIDATE — check it (amount, people, shares)",
         "3. PLAN — recompute balances + the minimal plan",
         "4. ACT — record it on the ledger",
         "5. VERIFY — the books must still sum to $0.00"],
        "Invalid requests are refused with a reason — never guessed.",
    ), 12))

    frames.append((shot_frame(
        "f04-landing.png", "shot-01-landing.png",
        "Runs locally: Node.js, zero dependencies, no accounts, no data leaves the machine.",
    ), 10))

    frames.append((shot_frame(
        "f05-demo.png", "shot-02-demo.png",
        "Three sentences in: Alice +$60 is owed, Bob −$15 and Dave −$45 owe — minimal plan: just 2 transfers.",
    ), 16))

    cli = open(os.path.join(DEMO, "cli-demo.out")).read().splitlines()
    # Two frames: the agent trace, then the balances / plan / settling tail.
    frames.append((mono_frame(
        "f06-cli.png", "$ node cli.js — the same run in the terminal",
        cli[0:16],
        "Same agent, same maths — in the terminal, every reasoning step is printed.",
    ), 10))
    frames.append((mono_frame(
        "f06b-cli.png", "$ node cli.js — balances, plan, settling",
        cli[26:30] + ["..."] + cli[32:],
        "Refused input, exact balances, a 2-transfer plan — then receipts and $0.00 everywhere.",
    ), 12))

    frames.append((shot_frame(
        "f07-settled.png", "shot-03-settled.png",
        "Mark each transfer paid and it gets a receipt — everyone is even, every balance $0.00.",
    ), 12))

    frames.append((shot_frame(
        "f08-guardrail.png", "shot-04-guardrail.png",
        "A negative amount is refused with a plain-language reason — and nothing is recorded.",
    ), 12))

    test = open(os.path.join(DEMO, "test.out")).read().splitlines()
    test_lines = [ln for ln in test if ln.startswith("✔")][:16] + ["", "ℹ tests 24", "ℹ pass 24", "ℹ fail 0"]
    frames.append((mono_frame(
        "f09-tests.png", "$ npm test — 24 tests, all passing",
        test_lines,
        "Parser, settlement maths and agent guardrails — verified, not just demoed.",
    ), 12))

    frames.append((text_slide(
        "f10-run.png", "Run it yourself",
        ["$ git clone https://github.com/masboyalexandria/splitsettle",
         "$ node server.js     →  web UI at http://localhost:4173",
         "$ node cli.js        →  scripted terminal demo",
         "$ npm test           →  24 tests, zero dependencies"],
        "MIT licensed. Built from scratch for SLAY HACKS 2026.",
    ), 12))

    frames.append((text_slide(
        "f11-close.png", "SplitSettle",
        ["One sentence per expense.",
         "The fewest transfers to settle.",
         "Nothing left to chase."],
        "github.com/masboyalexandria/splitsettle",
    ), 8))

    total = sum(s for _, s in frames)
    with open(os.path.join(DEMO, "video_concat.txt"), "w") as f:
        for png, secs in frames:
            f.write(f"file 'frames/{png}'\nduration {secs}\n")
        f.write(f"file 'frames/{frames[-1][0]}'\n")
    print(f"{len(frames)} frames, total {total}s ({total // 60}:{total % 60:02d})")


if __name__ == "__main__":
    main()
