import { type NextRequest, NextResponse } from "next/server"
import { promises as fs } from "node:fs"
import path from "node:path"
import { randomInt } from "node:crypto"
import { z } from "zod"
import { AVAILABLE_LENGTHS, generatePasswords, parseWordList, uniqueSortedLengths } from "@/lib/password"

const generatePasswordSchema = z.object({
  wordCount: z
    .number({ error: "Kelime sayısı bir sayı olmalıdır" })
    .int("Kelime sayısı tam sayı olmalıdır")
    .min(1, "Kelime sayısı en az 1 olmalıdır")
    .max(10, "Kelime sayısı en fazla 10 olabilir")
    .default(4),
  wordLengths: z
    .array(z.number().int().min(3, "Kelime uzunluğu en az 3 olabilir").max(10, "Kelime uzunluğu en fazla 10 olabilir"))
    .min(1, "En az bir kelime uzunluğu seçmelisiniz")
    .default([5, 6, 7]),
  separator: z.string().max(5, "Ayırıcı karakter en fazla 5 karakter olabilir").default("-"),
  count: z
    .number()
    .int()
    .min(1, "Üretim adedi en az 1 olmalıdır")
    .max(20, "Üretim adedi en fazla 20 olabilir")
    .default(1),
  capitalize: z.enum(["none", "first", "all", "random"]).default("none"),
  includeNumber: z.boolean().default(false),
  includeSymbol: z.boolean().default(false),
  excludeTurkishChars: z.boolean().default(false),
  allowDuplicates: z.boolean().default(false),
})

// Module-level cache so word lists are only read from disk once per server lifecycle
const wordListCache = new Map<string, string[]>()

async function getWordsFromFile(length: number, excludeTurkishChars = false): Promise<string[]> {
  const cacheKey = `${length}:${excludeTurkishChars ? "ascii" : "tr"}`
  const cached = wordListCache.get(cacheKey)
  if (cached) {
    return cached
  }

  try {
    const filePath = path.join(process.cwd(), "public", "word-lists", `${length}-harfli-kelimeler.txt`)
    const fileContent = await fs.readFile(filePath, "utf-8")
    const words = parseWordList(fileContent, excludeTurkishChars)
    wordListCache.set(cacheKey, words)
    return words
  } catch (error) {
    console.error(`Error reading file for ${length} letter words:`, error)
    return []
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null)
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json({ error: "Geçersiz JSON gövdesi" }, { status: 400 })
    }

    const parsed = generatePasswordSchema.safeParse(rawBody)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      return NextResponse.json(
        {
          error: firstIssue?.message ?? "Geçersiz istek parametreleri",
          issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        { status: 400 },
      )
    }

    const settings = parsed.data
    const buckets: string[][] = []

    for (const length of uniqueSortedLengths(settings.wordLengths)) {
      const words = await getWordsFromFile(length, settings.excludeTurkishChars)
      if (words.length === 0) {
        return NextResponse.json({ error: `${length} harfli kelimeler bulunamadı` }, { status: 404 })
      }
      buckets.push(words)
    }

    return NextResponse.json(generatePasswords(buckets, settings, randomInt), {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    console.error("Password generation error:", error)
    return NextResponse.json({ error: "Şifre oluşturulurken bir hata oluştu" }, { status: 500 })
  }
}

export async function GET() {
  const wordCountsByLength: Record<number, number> = {}
  let totalWords = 0

  await Promise.all(
    AVAILABLE_LENGTHS.map(async (len) => {
      const words = await getWordsFromFile(len)
      wordCountsByLength[len] = words.length
      totalWords += words.length
    }),
  )

  return NextResponse.json({
    message: "Türkçe Kelime Listesi Şifre Oluşturucu API",
    version: "2.0",
    totalWords,
    wordCountsByLength,
    availableWordLengths: [...AVAILABLE_LENGTHS],
    usage: {
      method: "POST",
      endpoint: "/api/generate-password",
      parameters: {
        wordCount: "number (1-10, varsayılan: 4) - Kullanılacak kelime sayısı",
        wordLengths: "number[] (3-10, varsayılan: [5,6,7]) - Seçilecek kelime uzunlukları",
        separator: 'string (0-5 karakter, varsayılan: "-") - Kelimeler arası ayırıcı',
        count: "number (1-20, varsayılan: 1) - Tek seferde üretilecek şifre adedi",
        capitalize: '"none" | "first" | "all" | "random" (varsayılan: "none") - Büyük harf biçimi',
        includeNumber: "boolean (varsayılan: false) - Sona 2 haneli rastgele sayı ekle",
        includeSymbol: "boolean (varsayılan: false) - Sona özel sembol ekle",
        excludeTurkishChars: "boolean (varsayılan: false) - Türkçe karakterleri (ç,ğ,ı,ö,ş,ü) ASCII yap",
        allowDuplicates: "boolean (varsayılan: false) - Aynı kelimenin tekrar etmesine izin ver",
      },
      example: {
        wordCount: 4,
        wordLengths: [5, 6, 7],
        separator: "-",
        count: 1,
        capitalize: "first",
        includeNumber: true,
        includeSymbol: false,
        excludeTurkishChars: false,
      },
    },
  })
}
