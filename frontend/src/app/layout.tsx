import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { ChromeShell } from '@/components/ChromeShell';

export const metadata: Metadata = {
  title: 'Atithi Restaurant, Latur | Smart QR Dining & Indian Hospitality',
  description:
    'Atithi Smart Restaurant platform in Latur, Maharashtra — explore our digital menu, order seamlessly via table QR code, pay online securely, and track your meal live.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream-100 text-ink-900 antialiased">
        <AuthProvider>
          <CartProvider>
            <ChromeShell>{children}</ChromeShell>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
