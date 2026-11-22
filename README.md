# Türkçe Kelime Listesi Şifre Oluşturucu

3 ila 10 harfli **20.344** Türkçe kelimeden kriptografik olarak rastgele (`node:crypto` `randomInt`), güvenli ve akılda kalıcı parolalar üreten modern web uygulaması ve REST API (v2.0).

## Özellikler

- **Geniş Türkçe Kelime Havuzu:** `public/word-lists/` altında 3–10 harf uzunluklarına göre ayrılmış toplam **20.344** benzersiz Türkçe kelime.
- **Kriptografik Rastgelelik:** Kelime, sayı ve sembol seçimlerinde `crypto.randomInt` kullanımı.
- **Esnek Özelleştirme:**
  - Kelime sayısı (`1` – `10`)
  - Seçilebilir kelime uzunlukları (`3` – `10` harf)
  - Özel veya hazır ayırıcı karakterler (`-`, `.`, `_`, `/`, boşluk veya ayırıcısız, en fazla 5 karakter)
  - Büyük/küçük harf biçimi (`none`, `first`, `all`, `random` — Türkçe `tr-TR` uyumlu)
  - Sona 2 haneli rastgele sayı ve özel sembol (`!@#$%&*?`) ekleme
  - Türkçe karakterleri (`ç, ğ, ı, ö, ş, ü`) ASCII karşılıklarına dönüştürme seçeneği
  - Tekrar eden kelimelere izin verme veya engelleme
  - Tek seferde toplu üretim (`1` – `20` adet)
- **Güvenlik Analizi:** Her üretim için entropi (bit), güç seviyesi (`Zayıf`, `Orta`, `Güçlü`, `Çok Güçlü`) ve tahmini kırma süresi hesaplaması.
- **Modern Arayüz:** Açık/koyu tema desteği, parola gizleme/gösterme, tek tıkla kopyalama, yerel geçmiş ve dahili API dokümantasyonu/örnekleri.

## Teknoloji Yığını

- **Framework:** Next.js 15 (App Router) & React 19
- **Dil:** TypeScript
- **Stil & Bileşenler:** Tailwind CSS, shadcn/ui, Radix UI, Lucide Icons
- **Doğrulama:** Zod

## Kurulum ve Çalıştırma

Depoyu klonlayın ve bağımlılıkları yükleyin:

```bash
git clone https://github.com/KeremKuyucu/Turkish-Wordlist-Password-Creater.git
cd Turkish-Wordlist-Password-Creater
pnpm install
```

Geliştirme sunucusunu başlatın:

```bash
pnpm dev
```

Üretim derlemesi için:

```bash
pnpm build
pnpm start
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde çalışır.

## API Kullanımı (v2.0)

### `GET /api/generate-password`

API sürümünü, toplam kelime sayısını, uzunluklara göre kelime dağılımını ve örnek kullanım şemasını döndürür.

### `POST /api/generate-password`

Belirtilen parametrelere göre şifre üretir.

#### İstek Parametreleri (JSON)

| Parametre | Tür | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `wordCount` | `number` (`1`–`10`) | `4` | Kullanılacak kelime sayısı |
| `wordLengths` | `number[]` (`3`–`10`) | `[5, 6, 7]` | Kelime havuzuna dahil edilecek harf uzunlukları |
| `separator` | `string` (0–5 karakter) | `"-"` | Kelimeler arası ayırıcı |
| `count` | `number` (`1`–`20`) | `1` | Üretilecek şifre adedi |
| `capitalize` | `"none" \| "first" \| "all" \| "random"` | `"none"` | Büyük harf biçimi |
| `includeNumber` | `boolean` | `false` | Sona 2 haneli rastgele sayı ekle |
| `includeSymbol` | `boolean` | `false` | Sona özel sembol (`!@#$%&*?`) ekle |
| `excludeTurkishChars` | `boolean` | `false` | Türkçe karakterleri ASCII karşılıklarına çevir |
| `allowDuplicates` | `boolean` | `false` | Aynı kelimenin tekrar etmesine izin ver |

#### Örnek İstek

```bash
curl -X POST http://localhost:3000/api/generate-password \
  -H "Content-Type: application/json" \
  -d '{
    "wordCount": 4,
    "wordLengths": [5, 6, 7],
    "separator": "-",
    "count": 1,
    "capitalize": "first",
    "includeNumber": true,
    "includeSymbol": false,
    "excludeTurkishChars": false,
    "allowDuplicates": false
  }'
```

#### Örnek Yanıt

```json
{
  "passwords": [
    {
      "password": "Kalem-Defter-Kitap-Silgi-42",
      "words": ["Kalem", "Defter", "Kitap", "Silgi"],
      "wordLengths": [5, 6, 5, 5],
      "totalLength": 27,
      "addedNumber": "42"
    }
  ],
  "meta": {
    "count": 1,
    "wordCount": 4,
    "separator": "-",
    "poolSize": 10150,
    "entropyBits": 59.7,
    "strength": "Güçlü",
    "crackTimeEstimate": "~35 gün",
    "options": {
      "wordLengths": [5, 6, 7],
      "capitalize": "first",
      "includeNumber": true,
      "includeSymbol": false,
      "excludeTurkishChars": false,
      "allowDuplicates": false
    }
  }
}
```

## Kelime Listesi Dağılımı

| Harf Sayısı | Kelime Adedi |
| --- | --- |
| 3 harfli | 509 |
| 4 harfli | 1.399 |
| 5 harfli | 3.339 |
| 6 harfli | 3.311 |
| 7 harfli | 3.500 |
| 8 harfli | 3.553 |
| 9 harfli | 2.670 |
| 10 harfli | 2.063 |
| **Toplam** | **20.344** |

