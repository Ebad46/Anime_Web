import "./globals.css";
export const metadata = { title: "Anime Vault" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#080a16" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;700;900&display=swap" /></head><body>{children}</body></html>;
}
