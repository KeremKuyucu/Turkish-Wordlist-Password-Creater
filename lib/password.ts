// Parola üretiminin tamamı burada: site bunu tarayıcıda, API sunucuda çalıştırır.

export const AVAILABLE_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10]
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

export type CapitalizeMode = "none" | "first" | "all" | "random"

export interface PasswordSettings {
  wordCount: number
  wordLengths: number[]
  separator: string
  count: number
  capitalize: CapitalizeMode
  includeNumber: boolean
  includeSymbol: boolean
  excludeTurkishChars: boolean
  allowDuplicates: boolean
}

export interface GeneratedPasswordItem {
  password: string
  words: string[]
  wordLengths: number[]
  totalLength: number
  addedNumber?: string
  addedSymbol?: string
}

export interface PasswordResult {
  passwords: GeneratedPasswordItem[]
  meta: {
    count: number
    wordCount: number
    separator: string
    poolSize: number
    entropyBits: number
    strength: "Zayıf" | "Orta" | "Güçlü" | "Çok Güçlü"
    crackTimeEstimate: string
    options: Omit<PasswordSettings, "wordCount" | "separator" | "count">
  }
}

/** min dahil, max hariç. Kriptografik olmalı: sunucuda node:crypto, tarayıcıda webRandomInt. */
export type RandomInt = (min: number, max: number) => number

/** node:crypto randomInt'in tarayıcı karşılığı */
export const webRandomInt: RandomInt = (min, max) => {
  const range = max - min
  if (!Number.isSafeInteger(min) || !Number.isInteger(range) || range < 1 || range > 2 ** 32) {
    throw new RangeError("Geçersiz rastgele sayı aralığı")
  }
  // Aralığa tam bölünmeyen son dilim atılır, yoksa küçük sayılar daha sık çıkardı
  const limit = 2 ** 32 - (2 ** 32 % range)
  const buffer = new Uint32Array(1)
  do {
    crypto.getRandomValues(buffer)
  } while (buffer[0] >= limit)
  return min + (buffer[0] % range)
}

export const uniqueSortedLengths = (lengths: number[]) => Array.from(new Set(lengths)).sort((a, b) => a - b)

/** Her satırda bir kelime olan dosyayı, tekrarları eleyerek diziye çevirir. */
export function parseWordList(fileContent: string, excludeTurkishChars: boolean): string[] {
  const rawWords = fileContent
    .split(/\r?\n/)
    .map((word) => word.trim())
    .filter((word) => word.length > 0)

  const processedWords = excludeTurkishChars
    ? rawWords.map((word) => transliterateTurkish(word)).filter((word) => word.length > 0)
    : rawWords

  return Array.from(new Set(processedWords))
}

function transliterateTurkish(text: string): string {
  return text
    .replace(/[çğıöşüâîûÇĞİÖŞÜÂÎÛ]/g, (char) => TURKISH_CHAR_MAP[char] ?? char)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
}

function applyCapitalization(
  word: string,
  mode: CapitalizeMode,
  excludeTurkishChars: boolean,
  randomInt: RandomInt,
): string {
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
  randomInt: RandomInt,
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

function getStrengthLabel(entropyBits: number): PasswordResult["meta"]["strength"] {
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

/** buckets: seçilen her harf sayısı için, parseWordList'ten geçmiş ve boş olmayan bir kelime dizisi */
export function generatePasswords(buckets: string[][], settings: PasswordSettings, randomInt: RandomInt): PasswordResult {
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
  } = settings

  const poolSize = buckets.reduce((sum, words) => sum + words.length, 0)
  const entropyBits = calculateEntropyBits(
    poolSize,
    wordCount,
    allowDuplicates,
    capitalize,
    includeNumber,
    includeSymbol,
  )

  const passwords: GeneratedPasswordItem[] = []

  for (let n = 0; n < count; n++) {
    const usedWords = new Set<string>()
    const selectedWords: string[] = []

    for (let i = 0; i < wordCount; i++) {
      let word = pickFromBuckets(buckets, poolSize, usedWords, allowDuplicates, randomInt)
      word = applyCapitalization(word, capitalize, excludeTurkishChars, randomInt)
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

  return {
    passwords,
    meta: {
      count: passwords.length,
      wordCount,
      separator,
      poolSize,
      entropyBits,
      strength: getStrengthLabel(entropyBits),
      crackTimeEstimate: formatCrackTime(entropyBits),
      options: {
        wordLengths: uniqueSortedLengths(wordLengths),
        capitalize,
        includeNumber,
        includeSymbol,
        excludeTurkishChars,
        allowDuplicates,
      },
    },
  }
}
