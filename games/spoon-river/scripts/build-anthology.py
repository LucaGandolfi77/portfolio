#!/usr/bin/env python3
"""Parses the complete public-domain Spoon River Anthology (1915/1916, Standard Ebooks XHTML)
into games/spoon-river/src/data/poems-data.js with all 246 entries in exact book order,
non-overlapping 3D cemetery coordinates, canonical landmark pairings, auto-detected voice
cross-references, and accurate spatial clues for the Pilgrimage Mission & Book Journal.
"""
import json
import math
import os
import re
import sys
import xml.etree.ElementTree as ET

NS = {"x": "http://www.w3.org/1999/xhtml"}
EPUB_NS = "{http://www.idpf.org/2007/ops}"

SRC_DIR = sys.argv[1] if len(sys.argv) > 1 else "/Users/lgandolfi/.gemini/antigravity/brain/98d40ce7-2cf5-4d7d-b8dc-692726503ffd/scratch/sra-book/src/epub/text"
OUT_FILE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "src", "data", "poems-data.js")

DISTRICTS = [
    {"id": "gate", "name": "The Hill Gate & Cypress Avenue", "color": "#e6b86a", "desc": "The wrought-iron archway, cypress avenue, and the stonecutter's yard."},
    {"id": "fountain", "name": "Fountain Square & Sundial Meadow", "color": "#7ec4cf", "desc": "The tiered stone fountain, brass sundial clearing, and western creek bridge."},
    {"id": "chapel", "name": "Hillside Chapel & Angel Square", "color": "#c9a8e6", "desc": "The limestone chapel lawn, weeping angel statue, and Doc Hill's autumn oak."},
    {"id": "grove", "name": "Lovers' & Dreamers' Grove", "color": "#8cc59e", "desc": "Weeping willows, prairie weeds, Celtic Cross knoll, and the whispering pines."},
    {"id": "terrace", "name": "The Marble Terrace & Mausoleum", "color": "#a8b8e0", "desc": "Tall obelisks, the old family mausoleum, and the town's stern moralists."},
    {"id": "crest", "name": "The River Crest & Pavilion", "color": "#e09f7d", "desc": "The high ridge and river pavilion overlooking the quiet waters of Spoon River."},
]

# Named 3D landmarks that exist in the Blender scene & generate real suggestions!
LANDMARKS = [
    {"id": "lm-arch", "name": "the Oak Hill Iron Arch", "short": "Iron Arch", "type": "hill_arch", "district": "gate", "x": 0.0, "z": 44.0, "r": 3.4},
    {"id": "lm-cypress-w", "name": "the West Cypress Avenue", "short": "Cypress Ave", "type": "cypress", "district": "gate", "x": -7.5, "z": 34.0, "r": 2.2},
    {"id": "lm-cypress-e", "name": "the East Cypress Avenue", "short": "Cypress Ave", "type": "cypress", "district": "gate", "x": 7.5, "z": 34.0, "r": 2.2},
    {"id": "lm-chisel", "name": "the Stonecutter's Chisel Bench", "short": "Chisel Bench", "type": "chisel_bench", "district": "gate", "x": 16.5, "z": 36.5, "r": 2.2},
    {"id": "lm-fountain", "name": "the Tiered Stone Fountain", "short": "Stone Fountain", "type": "stone_fountain", "district": "fountain", "x": 0.0, "z": 14.0, "r": 4.2},
    {"id": "lm-sundial", "name": "the Brass Sundial", "short": "Brass Sundial", "type": "sundial", "district": "fountain", "x": -28.0, "z": 22.0, "r": 3.0},
    {"id": "lm-bridge", "name": "the Arch Stone Footbridge", "short": "Stone Bridge", "type": "stone_bridge", "district": "fountain", "x": -48.0, "z": 10.0, "r": 3.6},
    {"id": "lm-oak", "name": "the Great Autumn Oak", "short": "Great Oak", "type": "autumn_oak", "district": "chapel", "x": 19.5, "z": 25.5, "r": 3.0},
    {"id": "lm-chapel", "name": "the Hillside Chapel", "short": "Hillside Chapel", "type": "hillside_chapel", "district": "chapel", "x": 40.0, "z": 16.0, "r": 5.5},
    {"id": "lm-angel", "name": "the Weeping Angel Statue", "short": "Weeping Angel", "type": "weeping_angel_statue", "district": "chapel", "x": 22.0, "z": 5.0, "r": 3.2},
    {"id": "lm-willow", "name": "the Weeping Willow Hollow", "short": "Weeping Willow", "type": "weeping_willow", "district": "grove", "x": -30.0, "z": -8.0, "r": 3.2},
    {"id": "lm-cross", "name": "the Celtic Cross Knoll", "short": "Celtic Cross", "type": "celtic_cross_landmark", "district": "grove", "x": -46.0, "z": -22.0, "r": 3.2},
    {"id": "lm-pines", "name": "the Whispering Pine Grove", "short": "Pine Grove", "type": "pine_tree", "district": "grove", "x": -34.0, "z": -38.0, "r": 3.6},
    {"id": "lm-mausoleum", "name": "the Old Family Mausoleum", "short": "Old Mausoleum", "type": "mausoleum", "district": "terrace", "x": 40.0, "z": -18.0, "r": 5.2},
    {"id": "lm-gazebo", "name": "the River Pavilion overlooking Spoon River", "short": "River Pavilion", "type": "gazebo", "district": "crest", "x": 0.0, "z": -44.0, "r": 4.8},
]

BENCHES = [
    {"id": "bench-arch", "name": "Cypress Avenue Bench", "district": "gate", "x": 5.2, "z": 36.8, "rotY": -1.15, "viewNote": "Beneath the dark cypresses beside the Oak Hill entrance."},
    {"id": "bench-fountain", "name": "Fountain Plaza Bench", "district": "fountain", "x": -5.6, "z": 16.6, "rotY": 0.72, "viewNote": "Listening to the hush around the tiered stone fountain."},
    {"id": "bench-sundial", "name": "Sundial Meadow Bench", "district": "fountain", "x": -24.0, "z": 26.2, "rotY": -2.4, "viewNote": "Resting beside the brass sundial on the western lawn."},
    {"id": "bench-chapel", "name": "Hillside Chapel Bench", "district": "chapel", "x": 32.0, "z": 20.5, "rotY": -1.1, "viewNote": "Warm amber light spilling from the hillside chapel windows."},
    {"id": "bench-angel", "name": "Angel Square Bench", "district": "chapel", "x": 18.0, "z": 9.4, "rotY": 2.35, "viewNote": "In the quiet shadow of the marble weeping angel."},
    {"id": "bench-willow", "name": "Weeping Willow Bench", "district": "grove", "x": -25.8, "z": -4.2, "rotY": -0.85, "viewNote": "Under the trailing boughs of Lovers' Grove."},
    {"id": "bench-mausoleum", "name": "Marble Terrace Bench", "district": "terrace", "x": 32.5, "z": -14.2, "rotY": 1.85, "viewNote": "Among the marble obelisks and the old family vault."},
    {"id": "bench-river", "name": "Spoon River Overlook Bench", "district": "crest", "x": 0.0, "z": -49.4, "rotY": math.pi, "viewNote": "Gazing across the moonlit ribbon of Spoon River far below."},
]

PATHS = [
    [[0, 52], [0, 44], [0, 32], [0, 18.5]],
    [[0, 9.5], [0, -8], [0, -26], [0, -39]],
    # Ring around Stone Fountain
    [[0, 18.5], [-4.5, 17], [-5.2, 14], [-4.5, 11], [0, 9.5], [4.5, 11], [5.2, 14], [4.5, 17], [0, 18.5]],
    # West avenue through Sundial, Bridge, Willow, Cross, Pines to Crest
    [[-5.2, 14], [-18, 18], [-28, 17.5], [-42, 12], [-46, 2], [-34, -8], [-40, -22], [-32, -34], [-14, -40], [-4.5, -43]],
    # East avenue through Great Oak, Angel, Chapel, Mausoleum to Crest
    [[5.2, 14], [18, 16], [24, 12], [34, 15], [36, 4], [32, -8], [34, -20], [28, -34], [14, -40], [4.5, -43]],
    # South cross-avenue inside gate
    [[-22, 34], [-8, 34], [0, 32], [8, 34], [22, 34]],
    # Mid cross-avenue
    [[-28, -6], [-14, -8], [0, -8], [16, -8], [32, -8]],
    # North crest walk around River Pavilion
    [[-16, -40], [-5, -44], [0, -48.5], [5, -44], [16, -40]],
]

MODEL_DESC = {
    "hill_arch": "the grand wrought-iron Oak Hill entrance archway",
    "boat_monument": "a chiseled marble boat with a furled sail",
    "angel_pedestal": "a marble winged angel statue on a granite pedestal",
    "urn_weed": "a marble block topped by an urn with a flowering weed",
    "unmarked_stone": "a low, sunken, unmarked mossy stone",
    "fiddle_stone": "a warm sandstone tablet carved with a fiddle and clover",
    "poet_pedestal": "a fluted marble column topped by a draped classical urn",
    "obelisk": "a tall stepped marble obelisk",
    "headstone_gothic": "a tall pointed Gothic Revival headstone",
    "headstone_arch": "a weathered rounded-top limestone headstone",
    "celtic_cross_stone": "a carved limestone Celtic ring-cross",
    "open_book_stone": "a sculpted marble lectern bearing an open stone book",
}

# Canon fixed placements for the most iconic landmarks & pairs
FIXED_MONUMENTS = {
    "the-hill":               {"district": "gate", "model": "hill_arch", "x": 0.0, "z": 44.0, "rotY": 0.0},
    "hod-putt":               {"district": "gate", "model": "headstone_arch", "x": -11.5, "z": 38.5, "rotY": 0.25},
    "ollie-mcgee":            {"district": "gate", "model": "headstone_gothic", "x": -16.5, "z": 31.0, "rotY": 0.35},
    "fletcher-mcgee":         {"district": "gate", "model": "headstone_arch", "x": -12.8, "z": 30.2, "rotY": 0.25},
    "richard-bone":           {"district": "gate", "model": "poet_pedestal", "x": 14.0, "z": 37.5, "rotY": -0.35},
    "doc-hill":               {"district": "chapel", "model": "headstone_arch", "x": 16.5, "z": 24.5, "rotY": -0.4},
    "chase-henry":            {"district": "terrace", "model": "urn_weed", "x": 18.0, "z": -12.5, "rotY": -0.45},
    "judge-somers":           {"district": "terrace", "model": "unmarked_stone", "x": 22.0, "z": -12.0, "rotY": -0.55},
    "minerva-jones":          {"district": "terrace", "model": "headstone_gothic", "x": 28.0, "z": -21.0, "rotY": -0.7},
    "doctor-meyers":          {"district": "terrace", "model": "obelisk", "x": 23.0, "z": -24.5, "rotY": -0.4},
    "mrs-meyers":             {"district": "terrace", "model": "headstone_arch", "x": 26.8, "z": -25.2, "rotY": -0.5},
    "hamilton-greene":        {"district": "terrace", "model": "obelisk", "x": 18.5, "z": -28.0, "rotY": -0.3},
    "elsa-wertman":           {"district": "terrace", "model": "headstone_arch", "x": 23.0, "z": -30.2, "rotY": -0.45},
    "anne-rutledge":          {"district": "grove", "model": "poet_pedestal", "x": -27.5, "z": -11.5, "rotY": 0.55},
    "fiddler-jones":          {"district": "grove", "model": "fiddle_stone", "x": -20.5, "z": -15.0, "rotY": 0.35},
    "lucinda-matlock":        {"district": "grove", "model": "headstone_arch", "x": -33.5, "z": -18.0, "rotY": 0.6},
    "davis-matlock":          {"district": "grove", "model": "headstone_arch", "x": -37.2, "z": -18.6, "rotY": 0.65},
    "petit-the-poet":         {"district": "grove", "model": "poet_pedestal", "x": -31.0, "z": -35.5, "rotY": 0.7},
    "hare-drummer":           {"district": "grove", "model": "headstone_arch", "x": -22.5, "z": -33.5, "rotY": 0.4},
    "trainor-the-druggist":   {"district": "crest", "model": "headstone_arch", "x": -9.0, "z": -22.5, "rotY": 0.2},
    "benjamin-pantier":       {"district": "crest", "model": "headstone_gothic", "x": -6.2, "z": -28.0, "rotY": 0.25},
    "mrs-benjamin-pantier":   {"district": "crest", "model": "headstone_arch", "x": -2.2, "z": -28.0, "rotY": -0.3},
    "reuben-pantier":         {"district": "crest", "model": "headstone_arch", "x": -10.0, "z": -28.5, "rotY": 0.3},
    "knowlt-hoheimer":        {"district": "crest", "model": "angel_pedestal", "x": 10.5, "z": -39.5, "rotY": -0.25},
    "lydia-puckett":          {"district": "crest", "model": "headstone_arch", "x": 14.2, "z": -38.5, "rotY": -0.35},
    "george-gray":            {"district": "crest", "model": "boat_monument", "x": -10.5, "z": -39.5, "rotY": 0.2},
    "the-spooniad":           {"district": "crest", "model": "open_book_stone", "x": -5.6, "z": -45.2, "rotY": 0.55},
    "epilogue":               {"district": "crest", "model": "open_book_stone", "x": 5.6, "z": -45.2, "rotY": -0.55},
}


def clean_text(s):
    s = s.replace("\u2060", "").replace("\u00a0", " ")
    s = re.sub(r"[ \t]+", " ", s)
    return s.strip()


def extract_poem_from_article(art):
    h2 = art.find(".//x:h2", NS)
    title = clean_text("".join(h2.itertext())) if h2 is not None else art.attrib.get("id", "Untitled")
    # Remove any superscript note references before extracting text
    paragraphs = []
    for p in art.findall(".//x:p", NS):
        # Skip pure empty paragraphs
        lines = []
        buf = []

        def walk(node):
            tag = node.tag.split("}")[-1]
            if tag == "a" and node.attrib.get(f"{EPUB_NS}type") == "noteref":
                if node.tail:
                    buf.append(node.tail)
                return
            if tag == "br":
                lines.append(clean_text("".join(buf)))
                buf.clear()
                if node.tail:
                    buf.append(node.tail)
                return
            if node.text:
                buf.append(node.text)
            for child in node:
                walk(child)
            if node.tail and node is not p:
                buf.append(node.tail)

        walk(p)
        rem = clean_text("".join(buf))
        if rem:
            lines.append(rem)
        text = "\n".join(line for line in lines if line)
        if text:
            paragraphs.append(text)
    return art.attrib.get("id", ""), title, "\n\n".join(paragraphs)


def extract_epilogue(path):
    root = ET.parse(path).getroot()
    sec = root.find(".//x:section", NS)
    blocks = []
    for child in sec:
        tag = child.tag.split("}")[-1]
        if tag == "h2":
            continue
        if tag == "p":
            txt = clean_text("".join(child.itertext()))
            if txt:
                blocks.append(f"[{txt}]")
        elif tag == "table":
            rows = []
            for tr in child.findall(".//x:tr", NS):
                tds = tr.findall("x:td", NS)
                if len(tds) == 2:
                    who = clean_text("".join(tds[0].itertext()))
                    # handle multi-line verse inside td
                    parts = []
                    buf = []
                    for node in tds[1].iter():
                        t = node.tag.split("}")[-1]
                        if t == "br":
                            parts.append(clean_text("".join(buf)))
                            buf.clear()
                            if node.tail:
                                buf.append(node.tail)
                        elif node is tds[1]:
                            if node.text:
                                buf.append(node.text)
                        else:
                            if node.text:
                                buf.append(node.text)
                            if node.tail:
                                buf.append(node.tail)
                    rem = clean_text("".join(buf))
                    if rem:
                        parts.append(rem)
                    speech = "\n  ".join(x for x in parts if x)
                    if who:
                        rows.append(f"{who}: {speech}")
                    elif speech:
                        rows.append(f"  {speech}")
                elif len(tds) == 1:
                    txt = clean_text("".join(tds[0].itertext()))
                    if txt:
                        rows.append(f"[{txt}]")
            if rows:
                blocks.append("\n".join(rows))
    return "epilogue", "Epilogue", "\n\n".join(blocks)


def load_all_poems():
    entries = []
    # 1. The Hill
    r_hill = ET.parse(os.path.join(SRC_DIR, "the-hill.xhtml")).getroot()
    for art in r_hill.findall(".//x:article", NS):
        pid, title, text = extract_poem_from_article(art)
        entries.append({"id": pid or "the-hill", "name": title, "poem": text})

    # 2. All 243 epitaphs in exact book order
    r_main = ET.parse(os.path.join(SRC_DIR, "spoon-river-anthology.xhtml")).getroot()
    for art in r_main.findall(".//x:article", NS):
        pid, title, text = extract_poem_from_article(art)
        if pid == "knowlt-hoehiemer":
            pid = "knowlt-hoheimer"
        entries.append({"id": pid, "name": title, "poem": text})

    # 3. The Spooniad
    r_sp = ET.parse(os.path.join(SRC_DIR, "the-spooniad.xhtml")).getroot()
    for art in r_sp.findall(".//x:article", NS):
        pid, title, text = extract_poem_from_article(art)
        entries.append({"id": pid or "the-spooniad", "name": title, "poem": text})

    # 4. Epilogue
    pid, title, text = extract_epilogue(os.path.join(SRC_DIR, "epilogue.xhtml"))
    entries.append({"id": pid, "name": title, "poem": text})

    return entries


def pick_model(entry, idx):
    if entry["id"] in FIXED_MONUMENTS:
        return FIXED_MONUMENTS[entry["id"]]["model"]
    low = (entry["name"] + " " + entry["poem"]).lower()
    if any(w in low for w in ("missionary ridge", "gettysburg", "shiloh", "chickamauga", "soldier", "war", "regiment", "cannon", "angel", "wings")):
        return "angel_pedestal"
    if any(w in low for w in ("fiddle", "violin", "music", "singer", "piano", "organ", "harp", "song")):
        return "fiddle_stone" if idx % 2 == 0 else "poet_pedestal"
    if any(w in low for w in ("poet", "verse", "book", "editor", "newspaper", "teacher", "school", "preacher", "minister", "bible", "scripture", "sermon", "library")):
        return "open_book_stone" if idx % 2 == 0 else "poet_pedestal"
    if any(w in low for w in ("judge", "banker", "congress", "senator", "mayor", "doctor", "attorney", "lawyer", "statesman", "wealth", "rich", "marble")):
        return "obelisk" if idx % 3 != 0 else "poet_pedestal"
    if any(w in low for w in ("priest", "church", "cross", "prayer", "heaven", "god", "jesus", "sin", "saint", "cathedral", "ireland", "irish")):
        return "celtic_cross_stone"
    if any(w in low for w in ("unmarked", "forgotten", "pauper", "jail", "hanged", "drunkard", "beggar", "shame")):
        return "unmarked_stone" if idx % 3 == 0 else "headstone_arch"
    # Rich natural variety across remaining stones
    cycle = ["headstone_arch", "headstone_gothic", "celtic_cross_stone", "poet_pedestal", "headstone_arch", "headstone_gothic", "open_book_stone", "obelisk"]
    return cycle[idx % len(cycle)]


def dist_to_paths(x, z):
    best = 999.0
    for poly in PATHS:
        for i in range(len(poly) - 1):
            ax, az = poly[i]
            bx, bz = poly[i + 1]
            dx, dz = bx - ax, bz - az
            lsq = dx * dx + dz * dz or 1.0
            t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / lsq))
            d = math.hypot(x - (ax + dx * t), z - (az + dz * t))
            if d < best:
                best = d
    return best


def generate_district_slots():
    """Generates plenty of clean, well-spaced cemetery grave plots inside each of the 6 districts."""
    boxes = {
        "gate":     (-32, 32, 23, 42),
        "fountain": (-60, -3, 1, 33),
        "chapel":   (4, 60, 0, 33),
        "grove":    (-62, -10, -45, -2),
        "terrace":  (10, 62, -45, -2),
        "crest":    (-24, 24, -48, -10),
    }
    used = []
    for m in FIXED_MONUMENTS.values():
        used.append((m["x"], m["z"]))

    def clear(x, z, min_d=3.2):
        if abs(x) > 62 or z < -48.5 or z > 42.5:
            return False
        if dist_to_paths(x, z) < 2.1:
            return False
        for lm in LANDMARKS:
            if math.hypot(x - lm["x"], z - lm["z"]) < lm["r"] + 1.65:
                return False
        for b in BENCHES:
            if math.hypot(x - b["x"], z - b["z"]) < 2.5:
                return False
        for ux, uz in used:
            if math.hypot(x - ux, z - uz) < min_d:
                return False
        return True

    slots = {d: [] for d in boxes}
    # Deterministic organic cemetery rows with gentle jitter
    for d, (x0, x1, z0, z1) in boxes.items():
        row = 0
        z = z1 - 1.2
        while z >= z0 + 0.8:
            x = x0 + 1.2 + (row % 2) * 1.65
            while x <= x1 - 0.8:
                jx = math.sin(x * 0.73 + z * 0.41) * 0.55
                jz = math.cos(x * 0.51 - z * 0.67) * 0.48
                px, pz = round(x + jx, 2), round(z + jz, 2)
                if clear(px, pz, 3.25):
                    slots[d].append((px, pz))
                    used.append((px, pz))
                x += 3.65
            z -= 3.65
            row += 1
    return slots


def compass_dir(dx, dz):
    """In Three.js scene, -Z is North (toward Spoon River), +Z is South (entrance), +X East, -X West."""
    ang = math.degrees(math.atan2(dx, -dz))  # 0 = North, 90 = East, -90 = West, 180 = South
    dirs = [
        (-22.5, 22.5, "north"),
        (22.5, 67.5, "northeast"),
        (67.5, 112.5, "east"),
        (112.5, 157.5, "southeast"),
        (-67.5, -22.5, "northwest"),
        (-112.5, -67.5, "west"),
        (-157.5, -112.5, "southwest"),
    ]
    for lo, hi, label in dirs:
        if lo <= ang < hi:
            return label
    return "south"


def make_inscription(name, poem):
    low = poem.lower()
    if name == "The Hill":
        return "OAK HILL CEMETERY · SPOON RIVER, ILLINOIS · EST. 1848"
    if name == "The Spooniad":
        return "THE SPOONIAD · FRAGMENT BY JONATHAN SWIFT SOMERS"
    if name == "Epilogue":
        return "EPILOGUE · VOICES BEHIND THE SCREEN OF LEAVES"
    if "unmarked" in low:
        return "[ AN UNMARKED, WEATHERED SLAB HALF-BURIED IN MOSS ]"
    if "pro patria" in low:
        return f"{name.upper()} · PRO PATRIA · MISSIONARY RIDGE"
    if "furled sail" in low:
        return f"{name.upper()} · AT REST IN THE HARBOR"
    if "beneath these weeds" in low:
        return f"{name.upper()} · 1813 – 1835 · SLEEPING BENEATH THE WEEDS"
    epithets = [
        "AT REST ON OAK HILL",
        "BELOVED CITIZEN OF SPOON RIVER",
        "GONE TO ETERNAL PEACE",
        "SLEEPING ON THE HILL",
        "IN LOVING MEMORY · SPOON RIVER",
        "FAITHFUL UNTO THE END",
    ]
    h = sum(ord(c) for c in name) % len(epithets)
    return f"{name.upper()} · {epithets[h]}"


def make_epithet(name, poem):
    if name == "The Hill":
        return "Oak Hill Cemetery — Prologue"
    if name == "The Spooniad":
        return "Mock-Epic Fragment of Spoon River"
    if name == "Epilogue":
        return "Voices of the Graveyard"
    first_line = poem.split("\n")[0].strip()
    if len(first_line) > 54:
        first_line = first_line[:51].rstrip(" ,;:-—") + "…"
    return first_line


def build_clues(m, all_monuments):
    x, z = m["x"], m["z"]
    dist_name = next(d["name"] for d in DISTRICTS if d["id"] == m["district"])
    stone_desc = MODEL_DESC.get(m["model"], "a weathered limestone headstone")

    # Sort landmarks by actual Euclidean distance from this tomb!
    lm_sorted = sorted(LANDMARKS, key=lambda lm: math.hypot(x - lm["x"], z - lm["z"]))
    lm1, lm2 = lm_sorted[0], lm_sorted[1]
    d1 = math.hypot(x - lm1["x"], z - lm1["z"])
    dir1 = compass_dir(x - lm1["x"], z - lm1["z"])

    if d1 < 5.5:
        loc1 = f"right beside {lm1['name']}"
    elif d1 < 13.0:
        loc1 = f"a short walk {dir1} of {lm1['name']}"
    else:
        loc1 = f"{dir1} of {lm1['name']}"

    clue1 = f"In {dist_name}: look for {stone_desc}, {loc1}."

    # Secondary landmark + nearest bench
    b_sorted = sorted(BENCHES, key=lambda b: math.hypot(x - b["x"], z - b["z"]))
    nb = b_sorted[0]
    db = math.hypot(x - nb["x"], z - nb["z"])
    dir2 = compass_dir(x - lm2["x"], z - lm2["z"])
    if db < 15.0:
        clue2 = f"Not far from the {nb['name']}, lying {dir2} of {lm2['name']}."
    else:
        clue2 = f"Walk {dir2} from {lm2['name']} (roughly {int(round(d1))} paces from {lm1['short']})."

    # Third clue: poetic whisper from the opening line
    first = m["poem"].split("\n")[0].strip()
    if len(first) > 68:
        first = first[:65].rstrip(" ,;:-—") + "…"
    clue3 = f"A whisper drifts from the stone: “{first}”"
    return [clue1, clue2, clue3]


def main():
    raw = load_all_poems()
    print(f"Parsed {len(raw)} entries from Spoon River Anthology.")
    slots = generate_district_slots()
    for d, s in slots.items():
        print(f"  District {d:10s}: {len(s)} available slots")

    # District rotation order for non-fixed poems so sequential pilgrimage explores the whole hill
    district_cycle = ["gate", "fountain", "chapel", "grove", "terrace", "crest"]
    slot_idx = {d: 0 for d in district_cycle}

    monuments = []
    for i, entry in enumerate(raw):
        book_num = i + 1
        pid = entry["id"]
        model = pick_model(entry, i)
        if pid in FIXED_MONUMENTS:
            fx = FIXED_MONUMENTS[pid]
            district = fx["district"]
            x, z, rotY = fx["x"], fx["z"], fx["rotY"]
        else:
            # Spread across districts so walking #1 -> #246 is an engaging tour of all landmarks
            pref_order = [district_cycle[(i + k) % len(district_cycle)] for k in range(len(district_cycle))]
            chosen = None
            for d in pref_order:
                if slot_idx[d] < len(slots[d]):
                    chosen = d
                    break
            if chosen is None:
                raise RuntimeError(f"Ran out of cemetery slots at poem #{book_num} ({entry['name']})")
            district = chosen
            x, z = slots[district][slot_idx[district]]
            slot_idx[district] += 1
            # Face gently toward the center avenue or south
            rotY = round(math.atan2(-x * 0.25, 14.0 - z) * 0.35, 2)

        radius = 2.3 if model == "hill_arch" else (1.25 if model in ("boat_monument", "obelisk", "angel_pedestal") else 1.0)
        monuments.append({
            "index": book_num,
            "id": pid,
            "name": entry["name"],
            "epithet": make_epithet(entry["name"], entry["poem"]),
            "stoneInscription": make_inscription(entry["name"], entry["poem"]),
            "district": district,
            "model": model,
            "x": x,
            "z": z,
            "rotY": rotY,
            "radius": radius,
            "poem": entry["poem"],
            "connections": [],
        })

    # Auto-detect genuine literary cross-references across ALL 246 poems!
    name_lookup = []
    for m in monuments:
        if m["id"] in ("the-hill", "the-spooniad", "epilogue"):
            continue
        # Use full name (and surname+first if distinctive)
        nm = m["name"]
        if len(nm) >= 6:
            name_lookup.append((m["id"], nm))

    by_id = {m["id"]: m for m in monuments}
    for m in monuments:
        found = []
        txt = m["poem"]
        for oid, oname in name_lookup:
            if oid == m["id"]:
                continue
            if oname in txt:
                found.append(oid)
        # Keep up to 5 closest/strongest literary references
        m["connections"] = found[:5]

    # Ensure bidirectional links for key canon pairs
    canon_pairs = [
        ("the-hill", "fiddler-jones"), ("the-hill", "hod-putt"), ("the-hill", "richard-bone"),
        ("ollie-mcgee", "fletcher-mcgee"), ("chase-henry", "judge-somers"),
        ("minerva-jones", "doctor-meyers"), ("doctor-meyers", "mrs-meyers"),
        ("hamilton-greene", "elsa-wertman"), ("trainor-the-druggist", "benjamin-pantier"),
        ("benjamin-pantier", "mrs-benjamin-pantier"), ("knowlt-hoheimer", "lydia-puckett"),
        ("lucinda-matlock", "davis-matlock"), ("george-gray", "richard-bone"),
        ("anne-rutledge", "william-h-herndon"),
    ]
    for a, b in canon_pairs:
        if a in by_id and b in by_id:
            if b not in by_id[a]["connections"]:
                by_id[a]["connections"].insert(0, b)
            if a not in by_id[b]["connections"]:
                by_id[b]["connections"].insert(0, a)

    # Generate accurate spatial clues for every single monument
    for m in monuments:
        m["clues"] = build_clues(m, monuments)

    # Sanity check spacing across all 246 monuments
    min_pair = 999.0
    for i in range(len(monuments)):
        for j in range(i + 1, len(monuments)):
            a, b = monuments[i], monuments[j]
            d = math.hypot(a["x"] - b["x"], a["z"] - b["z"])
            if d < min_pair:
                min_pair = d
    print(f"Minimum inter-monument spacing: {min_pair:.2f}m")

    os.makedirs(os.path.dirname(os.path.abspath(OUT_FILE)), exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write("/* Complete public-domain Spoon River Anthology (Edgar Lee Masters, 1915/1916)\n")
        f.write(" * Generated from Standard Ebooks public-domain XHTML by scripts/build-anthology.py\n")
        f.write(" */\n\n")
        f.write(f"export const DISTRICTS = {json.dumps(DISTRICTS, ensure_ascii=False, indent=2)};\n\n")
        f.write(f"export const LANDMARKS = {json.dumps(LANDMARKS, ensure_ascii=False, indent=2)};\n\n")
        f.write(f"export const BENCHES = {json.dumps(BENCHES, ensure_ascii=False, indent=2)};\n\n")
        f.write(f"export const PATHS = {json.dumps(PATHS, ensure_ascii=False)};\n\n")
        f.write(f"export const MONUMENTS = {json.dumps(monuments, ensure_ascii=False)};\n")

    kb = os.path.getsize(OUT_FILE) / 1024
    print(f"Wrote {OUT_FILE} ({kb:.1f} KB, {len(monuments)} entries)")


if __name__ == "__main__":
    main()
