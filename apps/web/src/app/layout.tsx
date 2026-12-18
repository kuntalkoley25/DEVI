import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { StoreSettingsProvider } from "@/context/StoreSettingsContext";
import { ConsentProvider } from "@/context/ConsentContext";
import { ConsentBanner } from "@/components/ConsentBanner";
import { AgeOnboardingModal } from "@/components/AgeOnboardingModal";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-brand",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "DEVI — Handcrafted Imitation & Fashion Jewellery",
  description:
    "Exquisite handcrafted gold-plated, American Diamond (CZ), Kundan, and oxidised imitation jewellery. Anti-tarnish, nickel-free bridal and everyday collections.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable} ${cinzel.variable}`}>
      <body className="min-h-screen bg-[#FAF7F0] text-[#1F1A14] antialiased">
        <StoreSettingsProvider>
          <AuthProvider>
            <ConsentProvider>
              {children}
              <ConsentBanner />
              <AgeOnboardingModal />
            </ConsentProvider>
          </AuthProvider>
        </StoreSettingsProvider>
      </body>
    </html>
  );
}
