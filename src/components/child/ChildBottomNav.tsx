'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Gift, BookOpen, PlusCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

/**
 * 子ども画面共通のボトムナビゲーションバー（4タブ固定）
 * ミッション／ごほうび／日記／追加 に迷わず1タップで移動できます。
 */
export default function ChildBottomNav() {
  const pathname = usePathname();
  const wishes = useAppStore((s) => s.wishes);
  const diaries = useAppStore((s) => s.diaries);
  const readyWishCount = wishes.filter(
    (w) => w.status === 'saving' && w.allocated_stars >= w.required_stars
  ).length;
  const unreadDiaryReactionCount = diaries.filter(
    (d) => d.reactions && d.reactions.length > 0 && d.reactionViewed === false
  ).length;

  const navItems = [
    {
      href: '/route',
      label: 'ミッション',
      icon: Compass,
      activeColor: 'text-quest-mission',
      activeBg: 'bg-blue-50',
      badge: 0,
    },
    {
      href: '/wishes',
      label: 'ごほうび',
      icon: Gift,
      activeColor: 'text-rose-500',
      activeBg: 'bg-rose-50',
      badge: readyWishCount,
    },
    {
      href: '/diary',
      label: '日記',
      icon: BookOpen,
      activeColor: 'text-amber-600',
      activeBg: 'bg-amber-50',
      badge: unreadDiaryReactionCount,
    },
    {
      href: '/quest/new',
      label: 'ついか',
      icon: PlusCircle,
      activeColor: 'text-emerald-600',
      activeBg: 'bg-emerald-50',
      badge: 0,
    },
  ];

  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-gray-200/80 px-2 pt-1.5 ios-safe-bottom z-30 shadow-[0_-4px_16px_rgba(0,0,0,0.04)]"
    >
      <div className="grid grid-cols-4 gap-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/route' && pathname?.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
                isActive
                  ? `${item.activeBg} ${item.activeColor} font-black`
                  : 'text-gray-400 hover:text-gray-600 font-bold'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
                {item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 bg-rose-500 text-white text-[9px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center animate-bounce shadow-xs">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-0.5 leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
