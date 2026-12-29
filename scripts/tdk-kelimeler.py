#!/usr/bin/env python3
"""TDK Güncel Türkçe Sözlük madde başlarını harf sayısına göre txt dosyalarına ayırır.

Kullanım:
    python3 scripts/tdk-kelimeler.py                    # TDK'dan indirir
    python3 scripts/tdk-kelimeler.py --kaynak dosya.json # inmiş dosyayı kullanır
"""
import argparse
import json
import re
import unicodedata
import urllib.request
from collections import defaultdict
from pathlib import Path

URL = "https://sozluk.gov.tr/data/autocomplete.json"
ALFABE = "abcçdefgğhıijklmnoöprsştuüvyz"
# Şapkalı harfler sıralamada şapkasız halleriyle aynı yerde durur.
SAPKASIZ = str.maketrans("âîû", "aiu")
SIRA = {harf: i for i, harf in enumerate(ALFABE)}


def kucult(metin):
    return metin.replace("I", "ı").replace("İ", "i").lower()


def anahtar(metin):
    duz = kucult(metin).translate(SAPKASIZ)
    # Alfabede olmayan karakterler (boşluk, tire vb.) harflerden önce gelir.
    return [SIRA.get(h, ord(h) - 0x110000) for h in duz], metin


def oku(kaynak):
    if kaynak:
        ham = Path(kaynak).read_bytes()
    else:
        istek = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(istek, timeout=120) as yanit:
            ham = yanit.read()
    return [kayit["madde"] for kayit in json.loads(ham.decode("utf-8-sig"))]


def ayir(maddeler):
    """Tek kelimeleri uzunluğa göre, kalanları (boşluklu, tireli...) ayrı döndürür."""
    uzunluk, diger = defaultdict(set), set()
    for madde in maddeler:
        madde = re.sub(r"\s+", " ", unicodedata.normalize("NFC", madde)).strip()
        if not madde:
            continue
        if madde.isalpha():
            uzunluk[len(madde)].add(madde)
        else:
            diger.add(madde)
    return uzunluk, diger


def yaz(yol, kelimeler):
    yol.write_text("\n".join(sorted(kelimeler, key=anahtar)) + "\n", encoding="utf-8")


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--kaynak", help="Önceden indirilmiş autocomplete.json")
    p.add_argument("--cikti", default=Path(__file__).resolve().parent.parent / "tdk-kelimeler", type=Path)
    a = p.parse_args()

    maddeler = oku(a.kaynak)
    uzunluk, diger = ayir(maddeler)
    a.cikti.mkdir(parents=True, exist_ok=True)
    for n in sorted(uzunluk):
        yaz(a.cikti / f"{n}-harfli-kelimeler.txt", uzunluk[n])
        print(f"{n:>3} harfli: {len(uzunluk[n])}")
    if diger:
        yaz(a.cikti / "cok-kelimeli-ve-diger.txt", diger)
    print(f"Ham kayıt: {len(maddeler)}")
    print(f"Tek kelime: {sum(map(len, uzunluk.values()))}")
    print(f"Çok kelimeli ve diğer: {len(diger)}")


if __name__ == "__main__":
    main()
