import { parseWordList } from "@/lib/password"

const files = new Map<number, Promise<string>>()
const lists = new Map<string, string[]>()

async function download(length: number): Promise<string> {
  const res = await fetch(`/word-lists/${length}-harfli-kelimeler.txt`).catch(() => null)
  if (!res?.ok) throw new Error("Kelime listesi indirilemedi. Bağlantınızı kontrol edip yeniden deneyin.")
  return res.text()
}

/** Kelime listesini tarayıcıya indirir. Her liste sayfa açık kaldığı sürece bir kez iner. */
export async function loadWordList(length: number, excludeTurkishChars: boolean): Promise<string[]> {
  const key = `${length}:${excludeTurkishChars}`
  const cached = lists.get(key)
  if (cached) return cached

  let file = files.get(length)
  if (!file) {
    file = download(length)
    files.set(length, file)
    // Başarısız indirme saklanmasın, "Yenile" yeniden denesin
    file.catch(() => files.delete(length))
  }

  const words = parseWordList(await file, excludeTurkishChars)
  if (words.length === 0) throw new Error(`${length} harfli kelimeler bulunamadı`)
  lists.set(key, words)
  return words
}
