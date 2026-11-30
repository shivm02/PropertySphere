import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'PropertySphere | Property Listings, Rental Lifecycle & Facility Management',
  description: 'Editorial real-estate search, lease lifecycle governance, portfolio analytics, and facility operations.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans text-ink antialiased">
        <Providers>
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
          <footer className="mt-16 border-t border-stoneLine bg-[#FAF9F6] py-6 text-xs text-ink-muted">
            <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 px-4 sm:flex-row sm:px-6">
              <div>PropertySphere Platform — Synthetic Educational &amp; Sandbox Environment</div>
              <div className="font-mono">Non-Binding E-Sign Sandbox • Private Storage Vault • FastAPI Geo Engine</div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
