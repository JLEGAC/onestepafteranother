#!/usr/bin/env python3
"""Inventaire statique des couleurs : indications à confirmer dans un navigateur.

Usage : python scripts/audit-couleurs.py [--json]
Le script ne modifie aucun fichier et n'interprète pas la cascade CSS.
"""
from pathlib import Path
from collections import Counter
import json
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
PROPS = re.compile(r"^(?:color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|text-decoration-color|fill|stroke|box-shadow|text-shadow)$", re.I)
COLOURS = re.compile(r"#[a-f0-9]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\s*\(|(?<![\w-])(?:white|black|red|yellow|blue|green|gray|grey|orange|purple|transparent|currentColor)(?![\w-])", re.I)
VARIABLES = re.compile(r"var\(\s*--[\w-]+(?:\s*,\s*[^)]*)?\)", re.I)
COMMENTS = re.compile(r"/\*.*?\*/", re.S)
# Garde les sauts de ligne afin d'indiquer la position dans le fichier d'origine.
def strip_comments(text):
    return COMMENTS.sub(lambda m: re.sub(r"[^\n]", " ", m.group()), text)

def iter_rules(text):
    # Extrait les blocs sans sous-blocs ; les sélecteurs @media restent un contexte à vérifier.
    clean = strip_comments(text)
    for match in re.finditer(r"([^{}]+)\{([^{}]*)\}", clean):
        selector = match.group(1).strip()
        body = match.group(2)
        yield selector, body, clean.count("\n", 0, match.start(1)) + 1

def declarations(body):
    # Ne découpe pas sur les points-virgules dans une chaîne ou entre parenthèses.
    pieces, start, depth, quote, escape = [], 0, 0, None, False
    for i, char in enumerate(body):
        if quote:
            if escape: escape = False
            elif char == "\\": escape = True
            elif char == quote: quote = None
        elif char in "'\"": quote = char
        elif char == "(": depth += 1
        elif char == ")": depth = max(0, depth - 1)
        elif char == ";" and depth == 0:
            pieces.append(body[start:i]); start = i + 1
    pieces.append(body[start:])
    for piece in pieces:
        if ":" in piece:
            name, value = piece.split(":", 1)
            yield name.strip(), value.strip()

items = []
for css in sorted((ROOT / "styles").glob("*.css")):
    generated = css.name == "04-ambiances.css"
    for selector, body, line in iter_rules(css.read_text(encoding="utf-8")):
        for name, value in declarations(body):
            if name.startswith("--"): continue
            literal = bool(PROPS.fullmatch(name) and COLOURS.search(VARIABLES.sub("", value)))
            important = "!important" in value.lower()
            if literal or important:
                items.append({"fichier": str(css.relative_to(ROOT)), "ligne_approximative": line,
                    "selecteur": selector, "propriete": name, "valeur": value,
                    "couleur_litterale": literal, "important": important, "genere": generated})

js = []
for file in sorted((ROOT / "src").rglob("*.js")):
    for number, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1):
        # Détection large : inclut du dessin de jeu et des variables de dimensions.
        if re.search(r"\.style\.(?:color|background|backgroundColor|borderColor)\s*=|\.\s*(?:fillStyle|strokeStyle)\s*=|\bstyle\s*=", line, re.I):
            js.append({"fichier": str(file.relative_to(ROOT)), "ligne": number, "extrait": line.strip()[:240]})

if "--json" in sys.argv:
    print(json.dumps({"css": items, "javascript": js}, ensure_ascii=False, indent=2))
else:
    for f, n in Counter(item["fichier"] for item in items if not item["genere"]).items():
        print(f"{f}: {n} déclarations à examiner")
    print(f"Règles générées de palette : {sum(item['genere'] for item in items)} (valeurs attendues)")
    print(f"JavaScript : {len(js)} lignes de styles ou de dessin à examiner")
    print("Pour le détail : python scripts/audit-couleurs.py --json")
    print("Ces résultats sont des candidats ; ils ne prouvent ni l'utilisation ni l'échec du contraste.")
