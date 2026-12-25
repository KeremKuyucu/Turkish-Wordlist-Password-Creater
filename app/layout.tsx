import type { Metadata } from "next"
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toaster"
import "./globals.css"

// Tırnaklı I ve İ, l ile karışmıyor: elle yazılan parolalar için önemli.
const plexSans = IBM_Plex_Sans({
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-mono",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Türkçe Parola Üretici — Akılda Kalıcı ve Kriptografik Şifreler",
  description:
    "20.000+ Türkçe kelime havuzundan kriptografik olarak güvenli, akılda kalıcı parolalar ve API entegrasyonu ile toplu şifreler oluşturun.",
  authors: [{ name: "Kerem Kuyucu" }],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" className={`${plexSans.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased selection:bg-turkuaz selection:text-[#0d1a4a]">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
