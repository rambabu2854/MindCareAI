import type { Metadata } from 'next';
import './globals.css';
import { Sidebar } from '@/components/Sidebar';
import { Workspace } from '@/components/Workspace';

export const metadata: Metadata = {
  title: 'MindCare AI',
  description: 'Data-Quality-First Clinical Intelligence for Mental Health',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex flex-col md:flex-row min-h-screen md:h-screen md:overflow-hidden bg-[var(--color-background)] text-slate-800 antialiased">
        <Sidebar />
        <main className="flex-1 overflow-y-auto relative">
          {/* Subtle background decoration */}
          <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-blue-50/50 to-transparent -z-10 pointer-events-none" />
          <div className="p-4 md:p-8 pb-20">
            <Workspace>{children}</Workspace>
          </div>
        </main>
      </body>
    </html>
  );
}
