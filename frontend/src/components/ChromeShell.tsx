'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CartDrawer } from './CartDrawer';
import { AIChatWidget } from './AIChatWidget';

export function ChromeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isStaffWorkspace =
    pathname.startsWith('/admin') || pathname.startsWith('/kitchen');

  if (isStaffWorkspace) {
    return <div className="min-h-screen bg-cream-100">{children}</div>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
      <AIChatWidget />
    </div>
  );
}
