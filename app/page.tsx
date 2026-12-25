"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { Check, Copy, Moon, RefreshCw, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

type CapitalizeMode = "none" | "first" | "all" | "random"

interface Settings {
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

interface GeneratedPasswordItem {
  password: string
  words: string[]
  wordLengths: number[]
  totalLength: number
  addedNumber?: string
  addedSymbol?: string
}

interface ApiPasswordResponse {
  passwords: GeneratedPasswordItem[]
  meta: {
    count: number
    wordCount: number
    separator: string
    poolSize: number
    entropyBits: number
    strength: "Zayıf" | "Orta" | "Güçlü" | "Çok Güçlü"
    crackTimeEstimate: string
    options: Omit<Settings, "wordCount" | "separator" | "count">
  }
}

interface HistoryEntry {
  id: string
  password: string
  entropyBits: number
  createdAt: string
}

const AVAILABLE_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10]
const HISTORY_LIMIT = 12

const DEFAULT_SETTINGS: Settings = {
  wordCount: 4,
  wordLengths: [5, 6, 7],
  separator: "-",
  count: 1,
  capitalize: "first",
  includeNumber: true,
  includeSymbol: false,
  excludeTurkishChars: false,
  allowDuplicates: false,
}

const LENGTH_SHORTCUTS = [
  { label: "Kısa", value: [3, 4] },
  { label: "Dengeli", value: [5, 6, 7] },
  { label: "Tümü", value: AVAILABLE_LENGTHS },
]

const SEPARATORS = [
  { label: "-", value: "-", title: "Tire" },
  { label: ".", value: ".", title: "Nokta" },
  { label: "_", value: "_", title: "Alt çizgi" },
  { label: "/", value: "/", title: "Eğik çizgi" },
  { label: "Boşluk", value: " " },
  { label: "Yok", value: "" },
]

const CAPITALIZE_OPTIONS: Option<CapitalizeMode>[] = [
  { value: "none", label: "küçük" },
  { value: "first", label: "Baş Harf" },
  { value: "all", label: "BÜYÜK" },
  { value: "random", label: "Rastgele" },
]

const PRESETS: { name: string; note: string; settings: Partial<Settings> }[] = [
  {
    name: "Akılda kalıcı",
    note: "3 kısa kelime",
    settings: {
      wordCount: 3,
      wordLengths: [4, 5, 6],
      separator: "-",
      capitalize: "first",
      includeNumber: false,
      includeSymbol: false,
      excludeTurkishChars: false,
    },
  },
  {
    name: "Günlük",
    note: "4 kelime ve rakam",
    settings: {
      wordCount: 4,
      wordLengths: [5, 6, 7],
      separator: "-",
      capitalize: "first",
      includeNumber: true,
      includeSymbol: false,
      excludeTurkishChars: false,
    },
  },
  {
    name: "En güçlü",
    note: "6 kelime, rakam ve sembol",
    settings: {
      wordCount: 6,
      wordLengths: [5, 6, 7, 8, 9],
      separator: ".",
      capitalize: "random",
      includeNumber: true,
      includeSymbol: true,
      excludeTurkishChars: false,
    },
  },
  {
    name: "İngilizce klavye",
    note: "ç, ğ, ş gibi harfler olmadan",
    settings: {
      wordCount: 4,
      wordLengths: [4, 5, 6, 7],
      separator: "_",
      capitalize: "first",
      includeNumber: true,
      includeSymbol: false,
      excludeTurkishChars: true,
    },
  },
]

// API'deki güç eşikleriyle aynı (route.ts, getStrengthLabel)
const STRENGTH_ZONES = [
  { label: "Zayıf", from: 0, to: 38 },
  { label: "Orta", from: 38, to: 55 },
  { label: "Güçlü", from: 55, to: 75 },
  { label: "Çok güçlü", from: 75, to: 110 },
]

const formatNumber = (n: number) => n.toLocaleString("tr-TR")

const matchesPreset = (settings: Settings, preset: Partial<Settings>) =>
  (Object.keys(preset) as (keyof Settings)[]).every((key) => String(settings[key]) === String(preset[key]))

/** Parolayı, satır sonunda bölünmeyecek parçalara ayırır: "Kelime-", "Kelime-", "78!" */
function toChunks(item: GeneratedPasswordItem, separator: string) {
  const chunks: { text: string; tail: string; kind: "word" | "extra" }[] = item.words.map((word, i) => ({
    text: word,
    tail: i < item.words.length - 1 || item.addedNumber ? separator : "",
    kind: "word",
  }))
  const extra = `${item.addedNumber ?? ""}${item.addedSymbol ?? ""}`
  if (extra) chunks.push({ text: extra, tail: "", kind: "extra" })
  return chunks
}

/** Punto, parola uzadıkça küçülür ve en uzun kelime satıra her zaman sığar. */
function passwordFontSize(item: GeneratedPasswordItem, separator: string, capitalize: CapitalizeMode) {
  const n = item.totalLength
  const byLength = n <= 24 ? 18 : n <= 36 ? 15 : n <= 56 ? 12 : n <= 85 ? 9.5 : 7.5
  const longest = Math.max(...toChunks(item, separator).map((c) => c.text.length + c.tail.length))
  const byWidth = 100 / (longest * (capitalize === "all" ? 0.76 : 0.62))
  return `min(${byLength}cqi, ${byWidth.toFixed(2)}cqi, var(--password-max))`
}

export default function PasswordGenerator() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [customSeparator, setCustomSeparator] = useState("")

  const [response, setResponse] = useState<ApiPasswordResponse | null>(null)
  const [wordCountsByLength, setWordCountsByLength] = useState<Record<number, number>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [origin, setOrigin] = useState("")
  const [actionsVisible, setActionsVisible] = useState(true)

  const requestRef = useRef<AbortController | null>(null)
  const hasStarted = useRef(false)
  const actionsRef = useRef<HTMLDivElement>(null)

  const { toast } = useToast()
  const { resolvedTheme, setTheme } = useTheme()

  const update = (patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch }))

  useEffect(() => {
    setOrigin(window.location.origin)
    fetch("/api/generate-password")
      .then((res) => res.json())
      .then((data) => data?.wordCountsByLength && setWordCountsByLength(data.wordCountsByLength))
      .catch(() => {
        // Sayılar yalnızca bilgi amaçlı, onlarsız da çalışır
      })
  }, [])

  const generate = useCallback(
    async (current: Settings) => {
      // Yalnızca en son isteğin yanıtı ekrana yazılsın
      requestRef.current?.abort()
      const controller = new AbortController()
      requestRef.current = controller
      setIsLoading(true)

      try {
        const res = await fetch("/api/generate-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(current),
          signal: controller.signal,
        })
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          throw new Error(err?.error || "Parola oluşturulamadı")
        }

        const data: ApiPasswordResponse = await res.json()
        if (controller.signal.aborted) return
        setResponse(data)

        const first = data.passwords[0]
        if (first) {
          const entry: HistoryEntry = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            password: first.password,
            entropyBits: data.meta.entropyBits,
            createdAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
          }
          // İlk kayıt ekrandaki paroladır, listede ondan öncekiler gösterilir
          setHistory((prev) => [entry, ...prev].slice(0, HISTORY_LIMIT + 1))
        }
      } catch (error) {
        if (controller.signal.aborted) return
        toast({
          title: "Parola oluşturulamadı",
          description: error instanceof Error ? error.message : "Bağlantınızı kontrol edip yeniden deneyin.",
          variant: "destructive",
        })
      } finally {
        if (requestRef.current === controller) setIsLoading(false)
      }
    },
    [toast],
  )

  // Her ayar değişikliği parolayı yeniler, böylece ekrandaki sonuç ayarlarla hep uyuşur
  useEffect(() => {
    const timer = setTimeout(() => generate(settings), hasStarted.current ? 150 : 0)
    hasStarted.current = true
    return () => clearTimeout(timer)
  }, [settings, generate])

  // Mobilde kopyala/yenile düğmeleri ekrandan çıkınca alttaki çubuk görünür
  useEffect(() => {
    const el = actionsRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setActionsVisible(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
    } catch {
      toast({
        title: "Kopyalanamadı",
        description: "Tarayıcı pano erişimine izin vermedi. Parolayı seçip elle kopyalayabilirsiniz.",
        variant: "destructive",
      })
    }
  }

  const toggleLength = (len: number) => {
    const { wordLengths } = settings
    if (!wordLengths.includes(len)) {
      update({ wordLengths: [...wordLengths, len].sort((a, b) => a - b) })
    } else if (wordLengths.length > 1) {
      update({ wordLengths: wordLengths.filter((l) => l !== len) })
    }
  }

  const primary = response?.passwords[0]
  const extras = response?.passwords.slice(1) ?? []
  const meta = response?.meta
  const previous = history.slice(1)

  const totalWords = Object.values(wordCountsByLength).reduce((a, b) => a + b, 0)
  const selectedWords = settings.wordLengths.reduce((sum, len) => sum + (wordCountsByLength[len] ?? 0), 0)
  const largestList = Math.max(1, ...Object.values(wordCountsByLength))

  const snippets = buildSnippets(settings, origin, response)

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Sonuç */}
      <div className="flex flex-col gap-8 bg-kobalt px-5 py-5 text-white sm:px-8 lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:overflow-y-auto lg:px-10 lg:py-8">
        <header className="flex items-center justify-between gap-4">
          <h1 className="font-bold">Türkçe Parola Üretici</h1>
          <div className="-mr-2 flex items-center">
            <a href="#api" className={cn(onKobalt, "press rounded-md px-3 py-2 hover:bg-white/10")}>
              API
            </a>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Açık/koyu temayı değiştir"
              className={cn(onKobalt, "press grid size-10 place-items-center rounded-md hover:bg-white/10")}
            >
              <Moon className="size-[18px] dark:hidden" />
              <Sun className="hidden size-[18px] dark:block" />
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col justify-center gap-8">
          <div className="[--password-max:4rem] [container-type:inline-size] lg:[--password-max:6.5rem]">
            <div className="flex min-h-[min(68cqi,15rem)] items-end lg:min-h-0">
              {primary && meta ? (
                <p
                  key={primary.password}
                  className="w-full select-all font-bold leading-[1.12] tracking-[-0.01em]"
                  style={{ fontSize: passwordFontSize(primary, meta.separator, meta.options.capitalize) }}
                >
                  {toChunks(primary, meta.separator).map((chunk, i) => (
                    <span
                      key={i}
                      className={cn(
                        "word-in inline-block whitespace-pre",
                        chunk.kind === "extra" ? "text-mercan" : i % 2 === 1 && "text-turkuaz",
                      )}
                      style={{ animationDelay: `${i * 25}ms` }}
                    >
                      {chunk.text}
                      <span className="font-normal text-white/60">{chunk.tail}</span>
                    </span>
                  ))}
                </p>
              ) : (
                <p className="text-white/80">
                  {isLoading || !hasStarted.current ? "Parola hazırlanıyor…" : "Henüz parola yok. Yenile'ye basın."}
                </p>
              )}
            </div>
          </div>

          <div ref={actionsRef} className="flex gap-3">
            <button
              type="button"
              disabled={!primary}
              onClick={() => primary && copyText(primary.password, "main")}
              className={cn(
                onKobalt,
                "press inline-flex h-12 min-w-[9.5rem] items-center justify-center gap-2 rounded-lg bg-white px-5 font-bold text-[#17309a] hover:bg-white/90 disabled:opacity-50",
              )}
            >
              {copiedKey === "main" ? <Check className="size-5" /> : <Copy className="size-5" />}
              {copiedKey === "main" ? "Kopyalandı" : "Kopyala"}
            </button>
            <button
              type="button"
              onClick={() => generate(settings)}
              className={cn(
                onKobalt,
                "press inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white/15 px-5 font-bold hover:bg-white/25",
              )}
            >
              <RefreshCw className="size-5" />
              Yenile
            </button>
          </div>
        </div>

        <StrengthRuler meta={meta} length={primary?.totalLength} />
      </div>

      {/* Ayarlar */}
      <main className="px-5 pb-32 pt-10 sm:px-8 lg:px-12 lg:pb-16 lg:pt-8 xl:px-16">
        <div className="mx-auto max-w-[44rem] space-y-14 lg:mx-0">
          <section aria-labelledby="presets-title">
            <h2 id="presets-title" className="text-xl font-bold">
              Hazır ayarlar
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {PRESETS.map((preset) => {
                const active = matchesPreset(settings, preset.settings)
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCustomSeparator("")
                      update(preset.settings)
                    }}
                    className={cn(
                      focusRing,
                      "press rounded-lg px-4 py-3 text-left",
                      active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent",
                    )}
                  >
                    <span className="block font-bold">{preset.name}</span>
                    <span className={cn("block text-sm", active ? "opacity-85" : "text-muted-foreground")}>
                      {preset.note}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section aria-labelledby="settings-title" className="space-y-9">
            <h2 id="settings-title" className="text-xl font-bold">
              Ayarlar
            </h2>

            <Choice
              legend="Kelime sayısı"
              name="wordCount"
              value={settings.wordCount}
              onChange={(wordCount) => update({ wordCount })}
              className="grid grid-cols-5 sm:grid-cols-10"
              options={Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
            />

            <fieldset>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <legend className="float-left font-bold">Kelimelerin harf sayısı</legend>
                <div className="-mr-2 flex text-sm">
                  {LENGTH_SHORTCUTS.map((shortcut) => (
                    <button
                      key={shortcut.label}
                      type="button"
                      onClick={() => update({ wordLengths: [...shortcut.value] })}
                      className={cn(focusRing, "press rounded-md px-2 py-1.5 text-primary hover:bg-muted")}
                    >
                      {shortcut.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-8 gap-1 sm:gap-2">
                {AVAILABLE_LENGTHS.map((len) => {
                  const count = wordCountsByLength[len] ?? 0
                  const active = settings.wordLengths.includes(len)
                  return (
                    <label key={len} className="group relative cursor-pointer select-none text-center">
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={active}
                        onChange={() => toggleLength(len)}
                        aria-label={`${len} harfli kelimeler, ${formatNumber(count)} adet`}
                      />
                      <span className="flex h-20 items-end rounded-md peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                        <span
                          className={cn(
                            "w-full rounded-md transition-colors duration-150",
                            active ? "bg-primary" : "bg-input/50 group-hover:bg-input",
                          )}
                          style={{ height: `${Math.max(6, (count / largestList) * 100)}%` }}
                        />
                      </span>
                      <span className={cn("mt-1.5 block", active ? "font-bold" : "text-muted-foreground")}>{len}</span>
                      <span className="block text-xs tabular-nums text-muted-foreground">
                        {count ? formatNumber(count) : "–"}
                      </span>
                    </label>
                  )
                })}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {totalWords
                  ? settings.wordLengths.length === AVAILABLE_LENGTHS.length
                    ? `${formatNumber(totalWords)} kelimenin tamamı arasından seçilir.`
                    : `${formatNumber(totalWords)} kelimenin ${formatNumber(selectedWords)} tanesi arasından seçilir.`
                  : "\u00a0"}
              </p>
            </fieldset>

            <Choice
              legend="Kelimelerin arasına"
              name="separator"
              value={customSeparator ? null : settings.separator}
              onChange={(separator) => {
                setCustomSeparator("")
                update({ separator })
              }}
              options={SEPARATORS}
            >
              <input
                value={customSeparator}
                maxLength={5}
                onChange={(e) => {
                  setCustomSeparator(e.target.value)
                  update({ separator: e.target.value })
                }}
                placeholder="Özel"
                aria-label="Özel ayırıcı, en fazla 5 karakter"
                autoComplete="off"
                spellCheck={false}
                className={cn(
                  "h-11 w-20 rounded-lg border bg-card text-center text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring",
                  customSeparator ? "border-primary font-bold" : "border-input",
                )}
              />
            </Choice>

            <Choice
              legend="Harfler"
              name="capitalize"
              value={settings.capitalize}
              onChange={(capitalize) => update({ capitalize })}
              className="grid grid-cols-2 sm:flex"
              options={CAPITALIZE_OPTIONS}
            />

            <div className="space-y-5">
              <Toggle
                id="opt-number"
                label="Rakam ekle"
                hint="Sona iki haneli rastgele bir sayı gelir."
                checked={settings.includeNumber}
                onChange={(includeNumber) => update({ includeNumber })}
              />
              <Toggle
                id="opt-symbol"
                label="Sembol ekle"
                hint="Sona ! @ # $ % & * ? işaretlerinden biri gelir."
                checked={settings.includeSymbol}
                onChange={(includeSymbol) => update({ includeSymbol })}
              />
              <Toggle
                id="opt-ascii"
                label="Türkçe harfleri dönüştür"
                hint="ç, ğ, ı, ö, ş, ü yerine c, g, i, o, s, u kullanılır."
                checked={settings.excludeTurkishChars}
                onChange={(excludeTurkishChars) => update({ excludeTurkishChars })}
              />
              <Toggle
                id="opt-dup"
                label="Aynı kelime tekrar edebilsin"
                hint="Kapalıyken bir parolada her kelime bir kez geçer."
                checked={settings.allowDuplicates}
                onChange={(allowDuplicates) => update({ allowDuplicates })}
              />
            </div>

            <div>
              <Choice
                legend="Kaç parola üretilsin?"
                name="count"
                value={settings.count}
                onChange={(count) => update({ count })}
                options={[1, 3, 5, 10].map((n) => ({ value: n, label: String(n) }))}
              />
              {extras.length > 0 && response && (
                <div className="mt-6">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-bold">Diğer {extras.length} parola</h3>
                    <TextButton
                      onClick={() => copyText(response.passwords.map((p) => p.password).join("\n"), "bulk-all")}
                    >
                      {copiedKey === "bulk-all"
                        ? "Hepsi kopyalandı"
                        : `${response.passwords.length} parolayı da kopyala`}
                    </TextButton>
                  </div>
                  <ul className="mt-2 divide-y">
                    {extras.map((item, i) => (
                      <PasswordRow
                        key={i}
                        password={item.password}
                        copied={copiedKey === `bulk-${i}`}
                        onCopy={() => copyText(item.password, `bulk-${i}`)}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="history-title">
            <div className="flex items-center justify-between gap-4">
              <h2 id="history-title" className="text-xl font-bold">
                Önceki parolalar
              </h2>
              {previous.length > 0 && (
                <TextButton onClick={() => setHistory((prev) => prev.slice(0, 1))}>Temizle</TextButton>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Son {HISTORY_LIMIT} parola yalnızca bu sekmede durur, sayfayı kapatınca silinir.
            </p>
            {previous.length > 0 ? (
              <ul className="mt-3 divide-y">
                {previous.map((item) => (
                  <PasswordRow
                    key={item.id}
                    password={item.password}
                    detail={`${item.createdAt}, ${formatNumber(item.entropyBits)} bit`}
                    copied={copiedKey === item.id}
                    onCopy={() => copyText(item.password, item.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-lg bg-muted px-4 py-3">
                Parolayı yenilediğinizde bir önceki burada kalır.
              </p>
            )}
          </section>

          <section id="api" aria-labelledby="api-title" className="scroll-mt-8">
            <h2 id="api-title" className="text-xl font-bold">
              API
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Aynı üreticiyi kendi kodunuzdan çağırın. Örnekler yukarıdaki ayarlarınızla güncellenir.
            </p>
            <p className="mt-4 break-all font-mono text-sm">
              <span className="font-bold text-primary">POST</span> /api/generate-password
            </p>

            <Tabs defaultValue="curl" className="mt-3">
              <TabsList className="grid h-11 w-full grid-cols-4">
                {snippets.map((snippet) => (
                  <TabsTrigger key={snippet.id} value={snippet.id} className="h-full px-1">
                    {snippet.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {snippets.map((snippet) => (
                <TabsContent key={snippet.id} value={snippet.id}>
                  <pre
                    tabIndex={0}
                    className={cn(
                      focusRing,
                      "max-h-96 overflow-auto whitespace-pre-wrap rounded-lg [overflow-wrap:anywhere] bg-muted p-4 font-mono text-[13px] leading-relaxed",
                    )}
                  >
                    {snippet.code}
                  </pre>
                  <div className="mt-1 flex justify-end">
                    <TextButton onClick={() => copyText(snippet.code, snippet.id)}>
                      {copiedKey === snippet.id ? "Kopyalandı" : "Kopyala"}
                    </TextButton>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </section>
        </div>
      </main>

      {/* Mobil: ayarlar arasında gezerken sonuç elinin altında kalsın */}
      <div
        inert={actionsVisible}
        className={cn(
          "fixed inset-x-0 bottom-0 z-20 flex items-center gap-1 bg-kobalt pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-5 pr-2 pt-2 text-white transition-transform duration-200 ease-out motion-reduce:transition-none lg:hidden",
          actionsVisible && "translate-y-full",
        )}
      >
        <span className="min-w-0 flex-1 truncate font-bold">{primary?.password}</span>
        <button
          type="button"
          onClick={() => generate(settings)}
          aria-label="Parolayı yenile"
          className={cn(onKobalt, "press grid size-11 shrink-0 place-items-center rounded-md")}
        >
          <RefreshCw className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => primary && copyText(primary.password, "main")}
          aria-label="Parolayı kopyala"
          className={cn(onKobalt, "press grid size-11 shrink-0 place-items-center rounded-md")}
        >
          {copiedKey === "main" ? <Check className="size-5" /> : <Copy className="size-5" />}
        </button>
      </div>

      <p aria-live="polite" className="sr-only">
        {copiedKey ? "Panoya kopyalandı" : ""}
      </p>
    </div>
  )
}

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
const onKobalt =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

/** Entropiyi güç eşikleri üzerinde gösterir: bir sonraki seviyeye ne kadar kaldığı görülür. */
function StrengthRuler({ meta, length }: { meta?: ApiPasswordResponse["meta"]; length?: number }) {
  const bits = meta?.entropyBits ?? 0
  const current = STRENGTH_ZONES.findLast((zone) => bits >= zone.from) ?? STRENGTH_ZONES[0]
  const weak = bits < 38

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-xl font-bold">{meta ? current.label : "\u00a0"}</p>
        <p className="tabular-nums text-white/80">{meta ? `${formatNumber(bits)} bit entropi` : ""}</p>
      </div>

      <div className="mt-3 flex gap-1" aria-hidden="true">
        {STRENGTH_ZONES.map((zone) => {
          const fill = Math.min(1, Math.max(0, (bits - zone.from) / (zone.to - zone.from)))
          return (
            <div key={zone.label} style={{ flexGrow: zone.to - zone.from, flexBasis: 0 }}>
              <div className="h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className={cn(
                    "h-full origin-left transition-transform duration-300 ease-out motion-reduce:transition-none",
                    weak ? "bg-mercan" : "bg-turkuaz",
                  )}
                  style={{ transform: `scaleX(${fill})` }}
                />
              </div>
              <span
                className={cn(
                  "mt-1.5 block whitespace-nowrap text-xs",
                  meta && zone === current ? "text-white" : "text-white/70",
                )}
              >
                {zone.label}
              </span>
            </div>
          )
        })}
      </div>

      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
        <div>
          <dt className="text-white/80">Kırılma süresi</dt>
          <dd className="text-base font-bold">{meta?.crackTimeEstimate ?? "–"}</dd>
          <dd className="text-white/80">saniyede 10 milyar denemeyle</dd>
        </div>
        <div>
          <dt className="text-white/80">Uzunluk</dt>
          <dd className="text-base font-bold">{length ? `${length} karakter` : "–"}</dd>
        </div>
      </dl>
    </div>
  )
}

interface Option<T> {
  value: T
  label: string
  title?: string
}

function Choice<T extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
  className = "flex flex-wrap",
  children,
}: {
  legend: string
  name: string
  value: T | null
  options: Option<T>[]
  onChange: (value: T) => void
  className?: string
  children?: ReactNode
}) {
  return (
    <fieldset>
      <legend className="font-bold">{legend}</legend>
      <div className={cn("mt-3 gap-1.5", className)}>
        {options.map((option) => (
          <label key={option.label} className="relative cursor-pointer select-none" title={option.title}>
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              aria-label={option.title}
            />
            <span className="press flex h-11 min-w-10 items-center justify-center rounded-lg bg-muted px-3 hover:bg-accent peer-checked:bg-primary peer-checked:font-bold peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {option.label}
            </span>
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  )
}

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <label htmlFor={id} className="flex-1 cursor-pointer">
        <span className="block font-bold">{label}</span>
        <span id={`${id}-hint`} className="block text-sm text-muted-foreground">
          {hint}
        </span>
      </label>
      <Switch id={id} aria-label={label} aria-describedby={`${id}-hint`} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function PasswordRow({
  password,
  detail,
  copied,
  onCopy,
}: {
  password: string
  detail?: string
  copied: boolean
  onCopy: () => void
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="select-all whitespace-pre-wrap [overflow-wrap:anywhere]">{password}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
      <button
        type="button"
        onClick={onCopy}
        aria-label={`${password} parolasını kopyala`}
        className={cn(
          focusRing,
          "press grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        {copied ? <Check className="size-[18px] text-primary" /> : <Copy className="size-[18px]" />}
      </button>
    </li>
  )
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(focusRing, "press -mr-2 rounded-md px-2 py-2 text-sm text-primary hover:bg-muted")}
    >
      {children}
    </button>
  )
}

function buildSnippets(settings: Settings, origin: string, response: ApiPasswordResponse | null) {
  const { count, allowDuplicates, ...rest } = settings
  const payload = {
    ...rest,
    ...(count > 1 ? { count } : {}),
    ...(allowDuplicates ? { allowDuplicates } : {}),
  }
  const url = `${origin}/api/generate-password`

  return [
    {
      id: "curl",
      label: "cURL",
      code: `curl -X POST ${url} \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(payload).replace(/'/g, "'\\''")}'`,
    },
    {
      id: "js",
      label: "JavaScript",
      code: `const res = await fetch("${url}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(${JSON.stringify(payload, null, 2)}),
});
const { passwords, meta } = await res.json();
console.log(passwords[0].password, meta.entropyBits);`,
    },
    {
      id: "python",
      label: "Python",
      code: `import requests

res = requests.post(
    "${url}",
    json=${JSON.stringify(payload, null, 4).replace(/: true/g, ": True").replace(/: false/g, ": False")}
)
data = res.json()
print(data["passwords"][0]["password"], data["meta"]["entropyBits"])`,
    },
    {
      id: "response",
      label: "Yanıt",
      code: response ? JSON.stringify(response, null, 2) : "Yanıt bekleniyor…",
    },
  ]
}
