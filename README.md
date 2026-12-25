# Türkçe Parola Üretici

Türkçe kelimelerden akılda kalıcı, rastgele parolalar üreten web uygulaması ve API.

```text
Düzlem-Miftah-Allame-Parka-85
```

Kelimeler **41.500** kelimelik bir listeden, Node.js'in kriptografik rastgele sayı üreteciyle (`crypto.randomInt`) seçilir.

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
| Akılda kalıcı | 3 kelime | `Motris-Roda-Kancur` | 41,2 bit | Orta |
| Günlük | 4 kelime, sayı | `Düzlem-Miftah-Allame-Parka-85` | 63,3 bit | Güçlü |
| En güçlü | 6 kelime, sayı, sembol | `öküzlük.keten.Eterlemek.kurban.Anlatıcı.metrajlı.21&` | 105,6 bit | Çok Güçlü |
| İngilizce klavye | 4 kelime, sayı, ASCII | `Adama_Sisli_Cazirti_Agmak_45` | 63,8 bit | Güçlü |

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
    "poolSize": 18844,
    "entropyBits": 63.3,
    "strength": "Güçlü",
    "crackTimeEstimate": "~18 yıl",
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

Entropi, saldırganın kelime listesini ve seçtiğiniz ayarları bildiği varsayılarak hesaplanır. Her kelime, havuz büyüklüğünün ikilik logaritması kadar bit ekler (18.844 kelimelik havuzda yaklaşık 14,2 bit). Sayı 6,5 bit, sembol 3 bit, rastgele büyük harf ise kelime başına 1 bit ekler.

| Entropi | Güç |
| --- | --- |
| 38 bitin altı | Zayıf |
| 38–55 bit | Orta |
| 55–75 bit | Güçlü |
| 75 bit ve üzeri | Çok Güçlü |

Kırılma süresi, saniyede 10 milyar deneme yapan bir saldırgana göre ortalama değerdir. Bu, hızlı bir özet (hash) algoritmasına yapılan çevrimdışı GPU saldırısına karşılık gelir.

## Gizlilik

Parolalar tarayıcıda değil, sunucuda üretilir. Uygulama kodu parolaları kaydetmez veya günlüğe yazmaz, yanıtlar da `Cache-Control: no-store` başlığıyla döner. Parolanın ağ üzerinden hiç geçmemesini istiyorsanız uygulamayı kendi bilgisayarınızda çalıştırın.

## Kelime listeleri

Listeler `public/word-lists/` klasöründe, her satırda bir kelime olacak şekilde durur. Tekrarlanan satırlar yüklenirken elenir.

| Harf sayısı | Kelime |
| --- | ---: |
| 3 | 775 |
| 4 | 2.109 |
| 5 | 5.549 |
| 6 | 5.886 |
| 7 | 7.409 |
| 8 | 8.051 |
| 9 | 6.158 |
| 10 | 5.563 |
| **Toplam** | **41.500** |

## Proje yapısı

```text
app/page.tsx                         Arayüz
app/api/generate-password/route.ts   Üretim, entropi hesabı ve doğrulama
app/globals.css                      Renkler ve tema
public/word-lists/                   Kelime listeleri
components/ui/                       shadcn/ui bileşenleri
```

Next.js 15, React 19, TypeScript, Tailwind CSS, Radix UI ve Zod ile geliştirildi.
