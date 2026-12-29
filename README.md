# Türkçe Parola Üretici

Türkçe kelimelerden akılda kalıcı, rastgele parolalar üreten web uygulaması ve API.

```text
Düzlem-Miftah-Allame-Parka-85
```

Kelimeler TDK Güncel Türkçe Sözlük'ten alınan **47.759** kelimelik bir listeden, kriptografik rastgele sayılarla seçilir. Sitede parola tarayıcınızda üretilir ve cihazınızdan çıkmaz.

**[Canlı sürümü aç](https://turkish-wordlist-password-creater.vercel.app/)**

## Neler yapabilir?

- 1–10 kelimelik parolalar üretir, kelimelerin harf sayısını (3–10) siz seçersiniz.
- Kelimelerin arasına `-`, `.`, `_`, `/`, boşluk ya da en fazla 5 karakterlik kendi ayırıcınızı koyar.
- Sona iki haneli bir sayı ve `!@#$%&*?` sembollerinden birini ekler.
- Harfleri küçük, baş harfi büyük, tümü büyük ya da rastgele yazar. `i → İ` ve `ı → I` dönüşümü Türkçeye uygundur.
- Türkçe harfleri ASCII karşılıklarına çevirir (`ş → s`, `ğ → g`), İngilizce klavyede de yazılabilir.
- Her parolanın entropisini, güç seviyesini ve tahmini kırılma süresini gösterir.
- Arayüzden 10, API'den 20 parolaya kadar toplu üretim yapar.

Arayüzde ayarları değiştirdikçe parola anında yenilenir. Son 12 parola sekme açık kaldığı sürece listelenir. Açık ve koyu tema vardır.

## Hazır ayarlar

| Ayar | İçerik | Örnek | Entropi | Güç |
| --- | --- | --- | --- | --- |
| Akılda kalıcı | 3 kelime | `Motris-Roda-Kancur` | 41,4 bit | Orta |
| Günlük | 4 kelime, sayı | `Düzlem-Miftah-Allame-Parka-85` | 63,7 bit | Güçlü |
| En güçlü | 6 kelime, sayı, sembol | `öküzlük.keten.Eterlemek.kurban.Anlatıcı.metrajlı.21&` | 106,6 bit | Çok Güçlü |
| İngilizce klavye | 4 kelime, sayı, ASCII | `Adama_Sisli_Cazirti_Agmak_45` | 64,2 bit | Güçlü |

"Akılda kalıcı" ayarı, hızlı bir çevrimdışı saldırıya karşı yalnızca birkaç dakika dayanır. Önemli hesaplar için en az "Günlük" ayarını kullanın. Buradaki örnek parolaları kullanmayın.

## Kurulum

Node.js 18.18 veya üzeri ve [pnpm](https://pnpm.io/) gerekir.

```bash
git clone https://github.com/KeremKuyucu/Turkish-Wordlist-Password-Creater.git
cd Turkish-Wordlist-Password-Creater
pnpm install
pnpm dev
```

Uygulama `http://localhost:3000` adresinde açılır. Üretim sürümü için:

```bash
pnpm build
pnpm start
```

## API

### Parola üretme

`POST /api/generate-password`

```bash
curl -X POST http://localhost:3000/api/generate-password \
  -H "Content-Type: application/json" \
  -d '{"wordCount":4,"wordLengths":[5,6,7],"separator":"-","capitalize":"first","includeNumber":true}'
```

Bütün parametreler isteğe bağlıdır, ama gövde geçerli bir JSON nesnesi olmalıdır. Varsayılanlar için `{}` gönderin.

| Parametre | Tür | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `wordCount` | `number`, 1–10 | `4` | Paroladaki kelime sayısı |
| `wordLengths` | `number[]`, 3–10 | `[5, 6, 7]` | Seçilebilecek kelimelerin harf sayıları |
| `separator` | `string`, en fazla 5 karakter | `"-"` | Kelimelerin arasına gelen ayırıcı |
| `count` | `number`, 1–20 | `1` | Üretilecek parola adedi |
| `capitalize` | `"none"`, `"first"`, `"all"`, `"random"` | `"none"` | Büyük harf biçimi. `random`, her kelimenin baş harfini yarı olasılıkla büyütür |
| `includeNumber` | `boolean` | `false` | Sona 10–99 arası bir sayı ekler |
| `includeSymbol` | `boolean` | `false` | Sona `!@#$%&*?` sembollerinden birini ekler |
| `excludeTurkishChars` | `boolean` | `false` | Türkçe harfleri ASCII karşılıklarına çevirir |
| `allowDuplicates` | `boolean` | `false` | Aynı kelimenin bir parolada tekrar etmesine izin verir |

Yanıt:

```json
{
  "passwords": [
    {
      "password": "Düzlem-Miftah-Allame-Parka-85",
      "words": ["Düzlem", "Miftah", "Allame", "Parka"],
      "wordLengths": [6, 6, 6, 5],
      "totalLength": 29,
      "addedNumber": "85"
    }
  ],
  "meta": {
    "count": 1,
    "wordCount": 4,
    "separator": "-",
    "poolSize": 20239,
    "entropyBits": 63.7,
    "strength": "Güçlü",
    "crackTimeEstimate": "~24 yıl",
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

`addedNumber` ve `addedSymbol` yalnızca ilgili seçenek açıkken döner.

Geçersiz isteklerde `400` ve açıklayıcı bir mesaj döner:

```json
{
  "error": "Kelime sayısı en fazla 10 olabilir",
  "issues": [{ "path": "wordCount", "message": "Kelime sayısı en fazla 10 olabilir" }]
}
```

### Kelime listesi bilgisi

`GET /api/generate-password` toplam kelime sayısını, harf sayısına göre dağılımı ve parametrelerin özetini döndürür.

## Güç nasıl hesaplanıyor?

Entropi, saldırganın kelime listesini ve seçtiğiniz ayarları bildiği varsayılarak hesaplanır. Her kelime, havuz büyüklüğünün ikilik logaritması kadar bit ekler (20.239 kelimelik havuzda yaklaşık 14,3 bit). Sayı 6,5 bit, sembol 3 bit, rastgele büyük harf ise kelime başına 1 bit ekler.

| Entropi | Güç |
| --- | --- |
| 38 bitin altı | Zayıf |
| 38–55 bit | Orta |
| 55–75 bit | Güçlü |
| 75 bit ve üzeri | Çok Güçlü |

Kırılma süresi, saniyede 10 milyar deneme yapan bir saldırgana göre ortalama değerdir. Bu, hızlı bir özet (hash) algoritmasına yapılan çevrimdışı GPU saldırısına karşılık gelir.

## Gizlilik

Sitede parolalar tarayıcınızda, `crypto.getRandomValues` ile üretilir. Sunucudan yalnızca sayfa ve seçtiğiniz uzunluklardaki kelime listeleri iner, parola sunucuya gönderilmez.

API ise parolayı sunucuda, Node.js'in `crypto.randomInt` işleviyle üretir ve yanıtla gönderir. Uygulama kodu parolaları kaydetmez veya günlüğe yazmaz, yanıtlar da `Cache-Control: no-store` başlığıyla döner. API'yi kullanırken parolanın internetten geçmesini istemiyorsanız uygulamayı kendi bilgisayarınızda çalıştırın.

## Kelime listeleri

Listeler `public/word-lists/` klasöründe, her satırda bir kelime olacak şekilde durur. Kaynak, [TDK Güncel Türkçe Sözlük](https://sozluk.gov.tr) sitesinin arama listesidir (29 Aralık 2026). Tekrarlanan satırlar yüklenirken elenir.

| Harf sayısı | Kelime |
| --- | ---: |
| 3 | 778 |
| 4 | 2.130 |
| 5 | 5.687 |
| 6 | 6.302 |
| 7 | 8.250 |
| 8 | 9.239 |
| 9 | 7.758 |
| 10 | 7.615 |
| **Toplam** | **47.759** |

Bu projede yalnızca 3–10 harfli kelimeler kullanılır. Daha kısa ve daha uzun kelimeleri de içeren tam liste (1–25 harf, 63.838 kelime) ve listeyi oluşturan betik [turkce-kelime-listesi](https://github.com/KeremKuyucu/turkce-kelime-listesi) deposundadır.

## Proje yapısı

```text
app/page.tsx                         Arayüz
app/api/generate-password/route.ts   API ve parametre doğrulaması
lib/password.ts                      Parola üretimi ve entropi hesabı (site ve API ortak)
lib/word-lists.ts                    Kelime listelerini tarayıcıya indirme
app/globals.css                      Renkler ve tema
public/word-lists/                   Kelime listeleri
components/ui/                       shadcn/ui bileşenleri
```

Next.js 15, React 19, TypeScript, Tailwind CSS, Radix UI ve Zod ile geliştirildi.
