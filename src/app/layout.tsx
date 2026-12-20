import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Toast } from "@/components/Toast";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "HONEST IMPORTS — Global shopping, delivered to Kenya", template: "%s · HONEST IMPORTS" },
  description:
    "Shop products from the United States and United Kingdom with prices in Kenyan Shillings, air or sea freight, customs handled and delivery to your door in Kenya.",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

// Applies the saved theme before first paint to avoid a light flash.
const themeScript = `try{if(localStorage.getItem('hi-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-KE" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <StoreProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <Toast />
        </StoreProvider>
      </body>
    </html>
  );
}
