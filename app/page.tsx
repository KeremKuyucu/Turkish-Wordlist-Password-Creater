"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  History,
  Trash2,
  Terminal,
  Sun,
  Moon,
  Minus,
  Plus,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

type CapitalizeMode = "none" | "first" | "all" | "random"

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
    options: {
      wordLengths: number[]
      capitalize: CapitalizeMode
      includeNumber: boolean
      includeSymbol: boolean
      excludeTurkishChars: boolean
      allowDuplicates: boolean
    }
  }
}

interface HistoryEntry {
  id: string
  password: string
  entropyBits: number
  strength: string
  createdAt: string
}

const AVAILABLE_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10]

const SEPARATOR_PRESETS = [
  { label: "-", value: "-" },
  { label: ".", value: "." },
  { label: "_", value: "_" },
  { label: "/", value: "/" },
  { label: "Boşluk", value: " " },
  { label: "Yok", value: "" },
]

const CAPITALIZE_OPTIONS: { value: CapitalizeMode; label: string }[] = [
  { value: "none", label: "küçük" },
  { value: "first", label: "Baş Harf" },
  { value: "all", label: "BÜYÜK" },
  { value: "random", label: "Rastgele" },
]

export default function PasswordGenerator() {
  // Configuration state
  const [wordCount, setWordCount] = useState(4)
  const [separator, setSeparator] = useState("-")
  const [selectedLengths, setSelectedLengths] = useState<number[]>([5, 6, 7])
  const [batchCount, setBatchCount] = useState(1)
  const [capitalize, setCapitalize] = useState<CapitalizeMode>("first")
  const [includeNumber, setIncludeNumber] = useState(true)
  const [includeSymbol, setIncludeSymbol] = useState(false)
  const [excludeTurkishChars, setExcludeTurkishChars] = useState(false)
  const [allowDuplicates, setAllowDuplicates] = useState(false)

  // UI state
  const [response, setResponse] = useState<ApiPasswordResponse | null>(null)
  const [wordCountsByLength, setWordCountsByLength] = useState<Record<number, number>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showPlainText, setShowPlainText] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [isDark, setIsDark] = useState(false)

  const { toast } = useToast()

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement
    if (isDark) {
      root.classList.add("dark")
    } else {
      root.classList.remove("dark")
    }
  }, [isDark])

  // Fetch word list stats on mount
  useEffect(() => {
    fetch("/api/generate-password")
      .then((res) => res.json())
      .then((data) => {
        if (data?.wordCountsByLength) {
          setWordCountsByLength(data.wordCountsByLength)
        }
      })
      .catch(() => {
        // Non-fatal
      })
  }, [])

  const generatePassword = useCallback(
    async (overrides?: Partial<{
      wordCount: number
      wordLengths: number[]
      separator: string
      count: number
      capitalize: CapitalizeMode
      includeNumber: boolean
      includeSymbol: boolean
      excludeTurkishChars: boolean
      allowDuplicates: boolean
    }>) => {
      const lengthsToUse = overrides?.wordLengths ?? selectedLengths
      if (lengthsToUse.length === 0) {
        toast({
          title: "Uzunluk Seçilmedi",
          description: "En az bir kelime uzunluğu seçmelisiniz.",
          variant: "destructive",
        })
        return
      }

      setIsLoading(true)
      try {
        const payload = {
          wordCount: overrides?.wordCount ?? wordCount,
          wordLengths: lengthsToUse,
          separator: overrides?.separator ?? separator,
          count: overrides?.count ?? batchCount,
          capitalize: overrides?.capitalize ?? capitalize,
          includeNumber: overrides?.includeNumber ?? includeNumber,
          includeSymbol: overrides?.includeSymbol ?? includeSymbol,
          excludeTurkishChars: overrides?.excludeTurkishChars ?? excludeTurkishChars,
          allowDuplicates: overrides?.allowDuplicates ?? allowDuplicates,
        }

        const res = await fetch("/api/generate-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })

        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error || "Şifre oluşturulamadı")
        }

        const data: ApiPasswordResponse = await res.json()
        setResponse(data)

        const first = data.passwords[0]
        if (first) {
          // Add primary password to in-memory session history
          setHistory((prev) => {
            const newEntry: HistoryEntry = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              password: first.password,
              entropyBits: data.meta.entropyBits,
              strength: data.meta.strength,
              createdAt: new Date().toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }),
            }
            return [newEntry, ...prev].slice(0, 12)
          })
        }
      } catch (error) {
        toast({
          title: "Hata",
          description: error instanceof Error ? error.message : "Bir hata oluştu",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    },
    [
      wordCount,
      selectedLengths,
      separator,
      batchCount,
      capitalize,
      includeNumber,
      includeSymbol,
      excludeTurkishChars,
      allowDuplicates,
      toast,
    ],
  )

  // Generate initial password on mount
  useEffect(() => {
    generatePassword()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const copyText = async (text: string, key: string, label = "Panoya kopyalandı") => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
      toast({
        title: "Kopyalandı",
        description: label,
      })
    } catch {
      toast({
        title: "Kopyalama Başarısız",
        description: "Tarayıcı pano erişimine izin vermedi.",
        variant: "destructive",
      })
    }
  }

  const toggleLength = (len: number) => {
    setSelectedLengths((prev) => {
      if (prev.includes(len)) {
        if (prev.length === 1) return prev // keep at least one selected
        return prev.filter((l) => l !== len)
      }
      return [...prev, len].sort((a, b) => a - b)
    })
  }

  const applyPreset = (preset: "memorable" | "balanced" | "maximum" | "ascii") => {
    if (preset === "memorable") {
      const next = {
        wordCount: 3,
        wordLengths: [4, 5, 6],
        separator: "-",
        capitalize: "first" as CapitalizeMode,
        includeNumber: false,
        includeSymbol: false,
        excludeTurkishChars: false,
      }
      setWordCount(next.wordCount)
      setSelectedLengths(next.wordLengths)
      setSeparator(next.separator)
      setCapitalize(next.capitalize)
      setIncludeNumber(next.includeNumber)
      setIncludeSymbol(next.includeSymbol)
      setExcludeTurkishChars(next.excludeTurkishChars)
      generatePassword(next)
    } else if (preset === "balanced") {
      const next = {
        wordCount: 4,
        wordLengths: [5, 6, 7],
        separator: "-",
        capitalize: "first" as CapitalizeMode,
        includeNumber: true,
        includeSymbol: false,
        excludeTurkishChars: false,
      }
      setWordCount(next.wordCount)
      setSelectedLengths(next.wordLengths)
      setSeparator(next.separator)
      setCapitalize(next.capitalize)
      setIncludeNumber(next.includeNumber)
      setIncludeSymbol(next.includeSymbol)
      setExcludeTurkishChars(next.excludeTurkishChars)
      generatePassword(next)
    } else if (preset === "maximum") {
      const next = {
        wordCount: 6,
        wordLengths: [5, 6, 7, 8, 9],
        separator: ".",
        capitalize: "random" as CapitalizeMode,
        includeNumber: true,
        includeSymbol: true,
        excludeTurkishChars: false,
      }
      setWordCount(next.wordCount)
      setSelectedLengths(next.wordLengths)
      setSeparator(next.separator)
      setCapitalize(next.capitalize)
      setIncludeNumber(next.includeNumber)
      setIncludeSymbol(next.includeSymbol)
      setExcludeTurkishChars(next.excludeTurkishChars)
      generatePassword(next)
    } else if (preset === "ascii") {
      const next = {
        wordCount: 4,
        wordLengths: [4, 5, 6, 7],
        separator: "_",
        capitalize: "first" as CapitalizeMode,
        includeNumber: true,
        includeSymbol: false,
        excludeTurkishChars: true,
      }
      setWordCount(next.wordCount)
      setSelectedLengths(next.wordLengths)
      setSeparator(next.separator)
      setCapitalize(next.capitalize)
      setIncludeNumber(next.includeNumber)
      setIncludeSymbol(next.includeSymbol)
      setExcludeTurkishChars(next.excludeTurkishChars)
      generatePassword(next)
    }
  }

  const getStrengthMeta = (strength?: string) => {
    switch (strength) {
      case "Çok Güçlü":
        return { segments: 4, barColor: "bg-emerald-600 dark:bg-emerald-500", textColor: "text-emerald-700 dark:text-emerald-400" }
      case "Güçlü":
        return { segments: 3, barColor: "bg-teal-600 dark:bg-teal-500", textColor: "text-teal-700 dark:text-teal-400" }
      case "Orta":
        return { segments: 2, barColor: "bg-amber-500", textColor: "text-amber-700 dark:text-amber-400" }
      default:
        return { segments: 1, barColor: "bg-rose-500", textColor: "text-rose-700 dark:text-rose-400" }
    }
  }

  const primaryPassword = response?.passwords[0]
  const meta = response?.meta
  const currentPoolSize = selectedLengths.reduce((acc, len) => acc + (wordCountsByLength[len] ?? 0), 0)
  const strengthMeta = getStrengthMeta(meta?.strength)

  const apiRequestPayload = {
    wordCount,
    wordLengths: selectedLengths,
    separator,
    ...(batchCount > 1 ? { count: batchCount } : {}),
    capitalize,
    includeNumber,
    includeSymbol,
    excludeTurkishChars,
    ...(allowDuplicates ? { allowDuplicates: true } : {}),
  }

  const curlSnippet = `curl -X POST https://siteniz.com/api/generate-password \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(apiRequestPayload)}'`

  const jsSnippet = `const res = await fetch("/api/generate-password", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(${JSON.stringify(apiRequestPayload, null, 2)}),
});
const { passwords, meta } = await res.json();
console.log(passwords[0].password, meta.entropyBits);`

  const pythonSnippet = `import requests

res = requests.post(
    "https://siteniz.com/api/generate-password",
    json=${JSON.stringify(apiRequestPayload, null, 4)
      .replace(/true/g, "True")
      .replace(/false/g, "False")}
)
data = res.json()
print(data["passwords"][0]["password"], data["meta"]["entropyBits"])`

  return (
    <div className="min-h-screen bg-background">
      {/* Top Bar */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-semibold tracking-tight leading-none">
                Türkçe Parola Üretici
              </h1>
              <p className="text-xs text-muted-foreground hidden sm:block mt-0.5">
                20.344 kelimelik kriptografik parola & API aracı
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={() => document.getElementById("api-docs")?.scrollIntoView({ behavior: "smooth" })}
            >
              <Terminal className="h-3.5 w-3.5 mr-1.5" />
              API
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label="Temayı değiştir"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Password Stage */}
        <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className={`h-4 w-4 ${strengthMeta.textColor}`} />
                <span className={`text-sm font-semibold ${strengthMeta.textColor}`}>
                  {meta?.strength ?? "Hesaplanıyor..."}
                </span>
                {meta && (
                  <span className="text-xs text-muted-foreground font-mono">
                    · {meta.entropyBits} bit entropi
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-muted-foreground"
                  onClick={() => setShowPlainText((prev) => !prev)}
                >
                  {showPlainText ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 mr-1.5" />
                      Renkli Görünüm
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 mr-1.5" />
                      Düz Metin
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Primary Password Box */}
            <div className="relative rounded-lg border border-border bg-muted/40 p-4 sm:p-5">
              {primaryPassword && meta ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="font-mono text-lg sm:text-2xl font-medium tracking-tight break-all leading-relaxed select-all">
                    {showPlainText ? (
                      primaryPassword.password
                    ) : (
                      <span>
                        {primaryPassword.words.map((word, idx) => (
                          <span key={idx}>
                            <span
                              className={
                                idx % 2 === 0
                                  ? "text-foreground"
                                  : "text-emerald-700 dark:text-emerald-400"
                              }
                            >
                              {word}
                            </span>
                            {idx < primaryPassword.words.length - 1 && (
                              <span className="text-muted-foreground/70">{meta.separator}</span>
                            )}
                          </span>
                        ))}
                        {primaryPassword.addedNumber && (
                          <>
                            <span className="text-muted-foreground/70">{meta.separator}</span>
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {primaryPassword.addedNumber}
                            </span>
                          </>
                        )}
                        {primaryPassword.addedSymbol && (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            {primaryPassword.addedSymbol}
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-3.5"
                      onClick={() => copyText(primaryPassword.password, "main", "Parola panoya kopyalandı.")}
                    >
                      {copiedKey === "main" ? (
                        <>
                          <Check className="h-4 w-4 mr-1.5 text-emerald-600" />
                          Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 mr-1.5" />
                          Kopyala
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      className="h-9 px-4"
                      onClick={() => generatePassword()}
                      disabled={isLoading}
                    >
                      <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
                      Yenile
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="h-10 flex items-center text-sm text-muted-foreground">
                  Parola oluşturuluyor...
                </div>
              )}
            </div>

            {/* Bulk Passwords List (when batchCount > 1) */}
            {response && response.passwords.length > 1 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Toplu Üretim ({response.passwords.length} parola)
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      copyText(
                        response.passwords.map((p) => p.password).join("\n"),
                        "bulk-all",
                        `${response.passwords.length} parola panoya kopyalandı.`,
                      )
                    }
                  >
                    {copiedKey === "bulk-all" ? (
                      <>
                        <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        Tümü Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 mr-1" />
                        Tümünü Kopyala
                      </>
                    )}
                  </Button>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {response.passwords.slice(1).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-mono"
                    >
                      <span className="truncate">{item.password}</span>
                      <button
                        type="button"
                        onClick={() => copyText(item.password, `bulk-${idx}`)}
                        className="text-muted-foreground hover:text-foreground shrink-0 p-1"
                        aria-label="Parolayı kopyala"
                      >
                        {copiedKey === `bulk-${idx}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Strength Meter & Metrics Strip */}
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      step <= strengthMeta.segments ? strengthMeta.barColor : "bg-muted"
                    }`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-muted-foreground block">Tahmini Kırılma</span>
                  <span className="font-semibold text-foreground">
                    {meta?.crackTimeEstimate ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Toplam Uzunluk</span>
                  <span className="font-semibold text-foreground">
                    {primaryPassword ? `${primaryPassword.totalLength} karakter` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Kelime Havuzu</span>
                  <span className="font-semibold text-foreground">
                    {(meta?.poolSize ?? currentPoolSize).toLocaleString("tr-TR")} kelime
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Rastgelelik</span>
                  <span className="font-semibold text-foreground">crypto.randomInt</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Presets */}
        <section className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground mr-1 flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            Hazır Profiller:
          </span>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => applyPreset("memorable")}>
            Akılda Kalıcı (3 kelime)
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => applyPreset("balanced")}>
            Güçlü Günlük (4 kelime + sayı)
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => applyPreset("maximum")}>
            Maksimum Güvenlik (6 kelime)
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => applyPreset("ascii")}>
            ASCII Uyumlu (İngilizce klavye)
          </Button>
        </section>

        {/* Main Configuration + History Grid */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Configuration */}
          <section className="lg:col-span-7 rounded-xl border border-border bg-card p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Parola Ayarları</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Kelime sayısı, harf uzunlukları ve ek güvenlik kurallarını özelleştirin.
              </p>
            </div>

            {/* Word Count */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Kelime Sayısı</Label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setWordCount((v) => Math.max(1, v - 1))}
                    disabled={wordCount <= 1}
                    aria-label="Kelime sayısını azalt"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <span className="w-8 text-center font-mono text-sm font-semibold">{wordCount}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setWordCount((v) => Math.min(10, v + 1))}
                    disabled={wordCount >= 10}
                    aria-label="Kelime sayısını artır"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <Slider
                value={[wordCount]}
                min={1}
                max={10}
                step={1}
                onValueChange={([val]) => setWordCount(val)}
              />
            </div>

            {/* Word Lengths */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Kelime Uzunlukları (Harf)</Label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                    onClick={() => setSelectedLengths([3, 4])}
                  >
                    Kısa
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                    onClick={() => setSelectedLengths([5, 6, 7])}
                  >
                    Dengeli
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                    onClick={() => setSelectedLengths([...AVAILABLE_LENGTHS])}
                  >
                    Tümü
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {AVAILABLE_LENGTHS.map((len) => {
                  const active = selectedLengths.includes(len)
                  const count = wordCountsByLength[len]
                  return (
                    <button
                      key={len}
                      type="button"
                      onClick={() => toggleLength(len)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background hover:bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      <div className="text-sm font-semibold leading-none">{len} harf</div>
                      <div className="text-[11px] opacity-75 mt-1 font-mono">
                        {count ? `${count.toLocaleString("tr-TR")}` : "—"}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Separator & Batch Count */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Ayırıcı Karakter</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SEPARATOR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSeparator(preset.value)}
                      className={`h-8 px-2.5 rounded-md border text-xs font-mono transition-colors ${
                        separator === preset.value
                          ? "border-primary bg-accent text-accent-foreground font-semibold"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <Input
                    value={separator}
                    maxLength={5}
                    onChange={(e) => setSeparator(e.target.value)}
                    placeholder="Özel"
                    className="h-8 w-16 text-xs font-mono text-center"
                    aria-label="Özel ayırıcı"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Üretim Adedi</Label>
                <div className="flex gap-1.5">
                  {[1, 3, 5, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setBatchCount(num)}
                      className={`flex-1 h-8 rounded-md border text-xs font-mono transition-colors ${
                        batchCount === num
                          ? "border-primary bg-accent text-accent-foreground font-semibold"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      {num}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Capitalization */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Büyük / Küçük Harf</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {CAPITALIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCapitalize(opt.value)}
                    className={`h-8 rounded-md border text-xs transition-colors ${
                      capitalize === opt.value
                        ? "border-primary bg-accent text-accent-foreground font-semibold"
                        : "border-border bg-background hover:bg-muted/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Switches */}
            <div className="space-y-3 pt-1 border-t border-border">
              <div className="flex items-center justify-between pt-2">
                <div>
                  <Label htmlFor="opt-number" className="text-sm font-medium cursor-pointer">
                    Rakam Ekle
                  </Label>
                  <p className="text-xs text-muted-foreground">Parolanın sonuna 2 haneli rastgele sayı ekler</p>
                </div>
                <Switch id="opt-number" checked={includeNumber} onCheckedChange={setIncludeNumber} />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="opt-symbol" className="text-sm font-medium cursor-pointer">
                    Özel Sembol Ekle
                  </Label>
                  <p className="text-xs text-muted-foreground">Sona !@#$%&*? karakterlerinden birini ekler</p>
                </div>
                <Switch id="opt-symbol" checked={includeSymbol} onCheckedChange={setIncludeSymbol} />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="opt-ascii" className="text-sm font-medium cursor-pointer">
                    Türkçe Karakterleri Dönüştür
                  </Label>
                  <p className="text-xs text-muted-foreground">ç, ğ, ı, ö, ş, ü harflerini ASCII karşılıklarına çevirir</p>
                </div>
                <Switch
                  id="opt-ascii"
                  checked={excludeTurkishChars}
                  onCheckedChange={setExcludeTurkishChars}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="opt-dup" className="text-sm font-medium cursor-pointer">
                    Kelime Tekrarına İzin Ver
                  </Label>
                  <p className="text-xs text-muted-foreground">Kapalıyken aynı kelime bir parolada iki kez geçmez</p>
                </div>
                <Switch id="opt-dup" checked={allowDuplicates} onCheckedChange={setAllowDuplicates} />
              </div>
            </div>

            <Button onClick={() => generatePassword()} disabled={isLoading} className="w-full h-11 text-sm font-semibold">
              {isLoading ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Oluşturuluyor...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Yeni Parola Oluştur
                </>
              )}
            </Button>
          </section>

          {/* Right: Word Breakdown & Session History */}
          <aside className="lg:col-span-5 space-y-6">
            {/* Word Breakdown */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3">
              <h2 className="text-sm font-semibold">Seçilen Kelimeler</h2>
              {primaryPassword ? (
                <div className="flex flex-wrap gap-2">
                  {primaryPassword.words.map((word, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs font-mono"
                    >
                      <span className="font-medium text-foreground">{word}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {primaryPassword.wordLengths[idx]}h
                      </span>
                    </div>
                  ))}
                  {primaryPassword.addedNumber && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-mono text-amber-700 dark:text-amber-300">
                      +{primaryPassword.addedNumber}
                    </div>
                  )}
                  {primaryPassword.addedSymbol && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-mono text-rose-700 dark:text-rose-300">
                      {primaryPassword.addedSymbol}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Henüz parola üretilmedi.</p>
              )}
            </div>

            {/* Session History */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold">Oturum Geçmişi</h2>
                </div>
                {history.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => setHistory([])}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Temizle
                  </Button>
                )}
              </div>

              <p className="text-[11px] text-muted-foreground">
                Yalnızca bu tarayıcı sekmesinde tutulur, sunucuya kaydedilmez.
              </p>

              {history.length > 0 ? (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs truncate">{item.password}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2">
                          <span>{item.createdAt}</span>
                          <span>·</span>
                          <span>{item.entropyBits} bit</span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={() => copyText(item.password, item.id)}
                        aria-label="Geçmiş parolayı kopyala"
                      >
                        {copiedKey === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  Geçmiş temizlendi.
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Interactive API Documentation */}
        <section id="api-docs" className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
                <Terminal className="h-4 w-4 text-primary" />
                Geliştirici API Kullanımı (v2.0)
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Yukarıdaki ayarlarınıza göre otomatik güncellenen canlı istek örnekleri
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="rounded bg-accent px-2 py-0.5 text-accent-foreground font-semibold">POST</span>
              <span className="text-muted-foreground">/api/generate-password</span>
            </div>
          </div>

          <Tabs defaultValue="curl" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-4">
              <TabsTrigger value="curl" className="text-xs">cURL</TabsTrigger>
              <TabsTrigger value="js" className="text-xs">JavaScript</TabsTrigger>
              <TabsTrigger value="python" className="text-xs">Python</TabsTrigger>
              <TabsTrigger value="response" className="text-xs">Son Yanıt</TabsTrigger>
            </TabsList>

            <TabsContent value="curl" className="mt-3 relative">
              <Button
                variant="outline"
                size="sm"
                className="absolute right-2.5 top-2.5 h-7 text-xs"
                onClick={() => copyText(curlSnippet, "curl", "cURL komutu kopyalandı.")}
              >
                {copiedKey === "curl" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
              <pre className="rounded-lg border border-border bg-muted/50 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                {curlSnippet}
              </pre>
            </TabsContent>

            <TabsContent value="js" className="mt-3 relative">
              <Button
                variant="outline"
                size="sm"
                className="absolute right-2.5 top-2.5 h-7 text-xs"
                onClick={() => copyText(jsSnippet, "js", "JavaScript kodu kopyalandı.")}
              >
                {copiedKey === "js" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
              <pre className="rounded-lg border border-border bg-muted/50 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                {jsSnippet}
              </pre>
            </TabsContent>

            <TabsContent value="python" className="mt-3 relative">
              <Button
                variant="outline"
                size="sm"
                className="absolute right-2.5 top-2.5 h-7 text-xs"
                onClick={() => copyText(pythonSnippet, "python", "Python kodu kopyalandı.")}
              >
                {copiedKey === "python" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
              <pre className="rounded-lg border border-border bg-muted/50 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                {pythonSnippet}
              </pre>
            </TabsContent>

            <TabsContent value="response" className="mt-3">
              <pre className="rounded-lg border border-border bg-muted/50 p-4 text-xs font-mono overflow-x-auto leading-relaxed max-h-72">
                {response ? JSON.stringify(response, null, 2) : "Yanıt bekleniyor..."}
              </pre>
            </TabsContent>
          </Tabs>
        </section>
      </main>
    </div>
  )
}
