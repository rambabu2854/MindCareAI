'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, ShieldAlert, BarChart3, Users, LayoutDashboard } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

const navItems = [
  { name: 'Model evaluation', href: '/decision-intelligence', icon: ShieldAlert },
  { name: 'Doctor Workspace', href: '/clinic', icon: Users },
  { name: 'Connections & Imports', href: '/integrations', icon: Activity },
  { name: 'Clinical Quality', href: '/quality-workflow', icon: Activity },
  { name: 'Patient Progress', href: '/care-outcomes', icon: BarChart3 },
  { name: 'AI Models & Review', href: '/clinical-models', icon: ShieldAlert },
  { name: 'Monitoring', href: '/monitoring', icon: Activity },
  
  { name: 'AI Analysis', href: '/ai-analysis', icon: ShieldAlert },
  { name: 'Analytics', href: '/', icon: LayoutDashboard },
  { name: 'Data Quality', href: '/data-quality', icon: Activity },
  { name: 'Clinical Context', href: '/clinical-context', icon: Users },
  { name: 'Data Readiness', href: '/responsible-ai', icon: ShieldAlert },
  { name: 'Outcomes', href: '/outcomes', icon: BarChart3 },
  { name: 'Audit History', href: '/audit', icon: Activity },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="flex md:h-screen w-full md:w-60 shrink-0 flex-col bg-white border-r border-slate-200 shadow-sm">
      <div className="flex h-20 items-center px-8">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-[var(--color-primary)] flex items-center justify-center shadow-sm">
            <Activity className="text-white h-5 w-5" />
          </div>
          <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-secondary)]">
            MindCare AI
          </span>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto py-6 px-4">
        <div className="mb-4 px-4 text-xs font-bold uppercase tracking-wider text-slate-400">
          Menu
        </div>
        <nav className="space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'relative flex items-center rounded-xl px-4 py-3 text-sm font-bold transition-all duration-200',
                  isActive
                    ? 'text-[var(--color-primary)]'
                    : 'text-slate-500 hover:text-slate-900'
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-nav"
                    className="absolute inset-0 bg-blue-50/80 rounded-xl"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                  />
                )}
                <item.icon className={cn("mr-4 h-5 w-5 z-10 transition-colors", isActive ? "text-[var(--color-primary)]" : "text-slate-400")} />
                <span className="z-10">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-6 border-t border-slate-100">
        <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100 shadow-sm">
          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-accent)] flex items-center justify-center text-white font-bold shadow-md">
            MC
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-slate-800">Connected care</span>
            <span className="text-xs text-slate-500 font-medium">Clinician decision support</span>
          </div>
        </div>
      </div>
    </div>
  );
}
