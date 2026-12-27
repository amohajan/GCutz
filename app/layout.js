import "./globals.css";
import Nav from "@/components/Nav";
import { SHOP } from "@/lib/shopConfig";
import { SITE_URL } from "@/lib/siteUrl";

export const metadata = { metadataBase: new URL(SITE_URL), title: `${SHOP.name} | Chair rental in Lansdale, PA`, description: `Book a barber chair at ${SHOP.name}, ${SHOP.address}.` };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        {children}
        <footer>{SHOP.name} · {SHOP.address} · {SHOP.phone}</footer>
      </body>
    </html>
  );
}
