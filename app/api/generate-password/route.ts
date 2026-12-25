import { type NextRequest, NextResponse } from "next/server"
import { promises as fs } from "node:fs"
import path from "node:path"
import { randomInt } from "node:crypto"
import { z } from "zod"

const AVAILABLE_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10] as const
const SYMBOLS = "!@#$%&*?"
const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
  Ç: "C",
  Ğ: "G",
  İ: "I",
  Ö: "O",
  Ş: "S",
  Ü: "U",
  Â: "A",
  Î: "I",
  Û: "U",
}

const generatePasswordSchema = z.object({
  wordCount: z
    .number({ invalid_type_error: "Kelime sayısı bir sayı olmalıdır" })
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

type CapitalizeMode = z.infer<typeof generatePasswordSchema>["capitalize"]

interface GeneratedPasswordItem {
  password: string
  words: string[]
  wordLengths: number[]
  totalLength: number
  addedNumber?: string
  addedSymbol?: string
}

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
    const rawWords = fileContent
      .split(/\r?\n/)
      .map((word) => word.trim())
      .filter((word) => word.length > 0)

    const processedWords = excludeTurkishChars
      ? rawWords.map((word) => transliterateTurkish(word)).filter((word) => word.length > 0)
      : rawWords

    const words = Array.from(new Set(processedWords))
    wordListCache.set(cacheKey, words)
    return words
  } catch (error) {
    console.error(`Error reading file for ${length} letter words:`, error)
    return []
  }
}

function transliterateTurkish(text: string): string {
  return text
    .replace(/[çğıöşüâîûÇĞİÖŞÜÂÎÛ]/g, (char) => TURKISH_CHAR_MAP[char] ?? char)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
}

function applyCapitalization(word: string, mode: CapitalizeMode, excludeTurkishChars: boolean): string {
  if (mode === "none") return word
  const toUpper = (s: string) => (excludeTurkishChars ? s.toUpperCase() : s.toLocaleUpperCase("tr-TR"))

  if (mode === "all") return toUpper(word)
  if (mode === "first") {
    if (word.length === 0) return word
    return toUpper(word[0]) + word.slice(1)
  }
  return randomInt(0, 2) === 1 ? toUpper(word[0]) + word.slice(1) : word
}

function pickFromBuckets(
  buckets: string[][],
  totalPoolSize: number,
  usedWords: Set<string>,
  allowDuplicates: boolean,
): string {
  const maxAttempts = allowDuplicates ? 1 : 25

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let targetIndex = randomInt(0, totalPoolSize)
    for (const bucket of buckets) {
      if (targetIndex < bucket.length) {
        const candidate = bucket[targetIndex]
        if (allowDuplicates || !usedWords.has(candidate) || usedWords.size >= totalPoolSize) {
          usedWords.add(candidate)
          return candidate
        }
        break
      }
      targetIndex -= bucket.length
    }
  }

  if (!allowDuplicates && usedWords.size < totalPoolSize) {
    const unusedWords: string[] = []
    for (const bucket of buckets) {
      for (const word of bucket) {
        if (!usedWords.has(word)) {
          unusedWords.push(word)
        }
      }
    }
    if (unusedWords.length > 0) {
      const selected = unusedWords[randomInt(0, unusedWords.length)]
      usedWords.add(selected)
      return selected
    }
  }

  let targetIndex = randomInt(0, totalPoolSize)
  for (const bucket of buckets) {
    if (targetIndex < bucket.length) {
      const selected = bucket[targetIndex]
      usedWords.add(selected)
      return selected
    }
    targetIndex -= bucket.length
  }
  const fallback = buckets[0][0]
  usedWords.add(fallback)
  return fallback
}

function calculateEntropyBits(
  poolSize: number,
  wordCount: number,
  allowDuplicates: boolean,
  capitalize: CapitalizeMode,
  includeNumber: boolean,
  includeSymbol: boolean,
): number {
  let bits = 0
  if (allowDuplicates || poolSize <= wordCount) {
    bits += wordCount * Math.log2(Math.max(poolSize, 1))
  } else {
    for (let i = 0; i < wordCount; i++) {
      bits += Math.log2(poolSize - i)
    }
  }

  if (capitalize === "random") {
    bits += wordCount
  }
  if (includeNumber) {
    bits += Math.log2(90)
  }
  if (includeSymbol) {
    bits += Math.log2(SYMBOLS.length)
  }

  return Math.round(bits * 10) / 10
}

function getStrengthLabel(entropyBits: number): "Zayıf" | "Orta" | "Güçlü" | "Çok Güçlü" {
  if (entropyBits >= 75) return "Çok Güçlü"
  if (entropyBits >= 55) return "Güçlü"
  if (entropyBits >= 38) return "Orta"
  return "Zayıf"
}

function formatCrackTime(entropyBits: number): string {
  const guessesPerSecond = 1e10
  const averageSeconds = Math.pow(2, entropyBits - 1) / guessesPerSecond

  if (averageSeconds < 1) return "Anında"
  if (averageSeconds < 60) return `~${Math.round(averageSeconds)} saniye`
  const minutes = averageSeconds / 60
  if (minutes < 60) return `~${Math.round(minutes)} dakika`
  const hours = minutes / 60
  if (hours < 24) return `~${Math.round(hours)} saat`
  const days = hours / 24
  if (days < 365) return `~${Math.round(days)} gün`
  const years = days / 365.25
  if (years < 1000) return `~${Math.round(years)} yıl`
  if (years < 1e6) return `~${Math.round(years / 1000)} bin yıl`
  if (years < 1e9) return `~${Math.round(years / 1e6)} milyon yıl`
  if (years < 1e12) return `~${Math.round(years / 1e9)} milyar yıl`
  return "Milyarlarca yıl"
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

    const {
      wordCount,
      wordLengths,
      separator,
      count,
      capitalize,
      includeNumber,
      includeSymbol,
      excludeTurkishChars,
      allowDuplicates,
    } = parsed.data

    const uniqueLengths = Array.from(new Set(wordLengths)).sort((a, b) => a - b)

    const buckets: string[][] = []
    let poolSize = 0

    for (const length of uniqueLengths) {
      const words = await getWordsFromFile(length, excludeTurkishChars)
      if (words.length === 0) {
        return NextResponse.json({ error: `${length} harfli kelimeler bulunamadı` }, { status: 404 })
      }
      buckets.push(words)
      poolSize += words.length
    }

    const entropyBits = calculateEntropyBits(
      poolSize,
      wordCount,
      allowDuplicates,
      capitalize,
      includeNumber,
      includeSymbol,
    )
    const strength = getStrengthLabel(entropyBits)
    const crackTimeEstimate = formatCrackTime(entropyBits)

    const passwords: GeneratedPasswordItem[] = []

    for (let n = 0; n < count; n++) {
      const usedWords = new Set<string>()
      const selectedWords: string[] = []

      for (let i = 0; i < wordCount; i++) {
        let word = pickFromBuckets(buckets, poolSize, usedWords, allowDuplicates)
        word = applyCapitalization(word, capitalize, excludeTurkishChars)
        if (excludeTurkishChars) {
          word = transliterateTurkish(word)
        }
        selectedWords.push(word)
      }

      let password = selectedWords.join(separator)
      let addedNumber: string | undefined
      let addedSymbol: string | undefined

      if (includeNumber) {
        addedNumber = String(randomInt(10, 100))
        password = `${password}${separator}${addedNumber}`
      }

      if (includeSymbol) {
        addedSymbol = SYMBOLS[randomInt(0, SYMBOLS.length)]
        password = `${password}${addedSymbol}`
      }

      passwords.push({
        password,
        words: selectedWords,
        wordLengths: selectedWords.map((word) => word.length),
        totalLength: password.length,
        ...(addedNumber ? { addedNumber } : {}),
        ...(addedSymbol ? { addedSymbol } : {}),
      })
    }

    return NextResponse.json(
      {
        passwords,
        meta: {
          count: passwords.length,
          wordCount,
          separator,
          poolSize,
          entropyBits,
          strength,
          crackTimeEstimate,
          options: {
            wordLengths: uniqueLengths,
            capitalize,
            includeNumber,
            includeSymbol,
            excludeTurkishChars,
            allowDuplicates,
          },
        },
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    )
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
