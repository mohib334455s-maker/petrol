'use client';

import Image from 'next/image';
import {
  ARYA_LOGO_SRC,
  TURKMEN_LOGO_SRC,
  companyBrandName,
  type BrandCompany,
} from '@/lib/brand';
import { useI18n } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE: Record<Size, { box: string; text: string }> = {
  xs: { box: 'h-6 w-6', text: 'text-[10px]' },
  sm: { box: 'h-10 w-10', text: 'text-xs' },
  md: { box: 'h-12 w-12', text: 'text-sm' },
  lg: { box: 'h-16 w-16', text: 'text-base' },
  xl: { box: 'h-[5.5rem] w-[5.5rem]', text: 'text-lg' },
};

const ARYA_SIZE: Record<Size, string> = {
  xs: 'h-6 w-10',
  sm: 'h-10 w-[4.5rem]',
  md: 'h-12 w-28',
  lg: 'h-16 w-36',
  xl: 'h-[5.5rem] w-[11rem]',
};

/** Square mark for narrow slots (collapsed sidebar, chips). */
const COMPACT_SIZE: Record<Size, string> = {
  xs: 'h-6 w-6 max-w-6',
  sm: 'h-9 w-9 max-w-9',
  md: 'h-10 w-10 max-w-10',
  lg: 'h-12 w-12 max-w-12',
  xl: 'h-16 w-16 max-w-16',
};

function markBoxFor(
  company: 'arya' | 'turkmen',
  size: Size,
  opts: { compact?: boolean; compactLg?: boolean }
) {
  const wide = company === 'arya' ? ARYA_SIZE[size] : SIZE[size].box;
  const square = COMPACT_SIZE[size];
  if (opts.compact) return square;
  if (opts.compactLg) {
    const lgSquare = square
      .split(' ')
      .map((c) => `lg:${c}`)
      .join(' ');
    return cn(wide, lgSquare);
  }
  return wide;
}

function LogoImage({
  src,
  alt,
  box,
}: {
  src: string;
  alt: string;
  box: string;
}) {
  return (
    <div className={cn('relative max-w-full shrink-0 overflow-visible bg-transparent', box)}>
      <Image
        src={src}
        alt={alt}
        fill
        className="object-contain object-center"
        style={{ background: 'transparent' }}
        sizes="160px"
        priority
      />
    </div>
  );
}

/**
 * Company brand mark — for sidebar / PDF only (not page banners).
 */
export function CompanyLogo({
  company,
  size = 'md',
  showName = false,
  className,
  dark = false,
  compact = false,
  compactLg = false,
}: {
  company?: BrandCompany | null;
  size?: Size;
  showName?: boolean;
  className?: string;
  dark?: boolean;
  /** Fit inside a square slot (e.g. collapsed sidebar). */
  compact?: boolean;
  /** Square slot from lg breakpoint up (mobile keeps full mark). */
  compactLg?: boolean;
}) {
  const { locale } = useI18n();
  const s = SIZE[size];
  const resolved =
    company === 'arya' || company === 'turkmen' ? company : null;
  const name = companyBrandName(resolved, locale);
  const markBox =
    resolved === 'arya' || resolved === 'turkmen'
      ? markBoxFor(resolved, size, { compact, compactLg })
      : s.box;

  return (
    <div className={cn('inline-flex min-w-0 max-w-full items-center gap-3', className)}>
      {resolved === 'arya' ? (
        <LogoImage
          src={ARYA_LOGO_SRC}
          alt={locale === 'en' ? 'Azya Aria LTD' : 'آزیا آریا لمتید'}
          box={markBox}
        />
      ) : resolved === 'turkmen' ? (
        <LogoImage
          src={TURKMEN_LOGO_SRC}
          alt={locale === 'en' ? 'Turkmen Petroleum Company' : 'ترکمن پترولیم'}
          box={markBox}
        />
      ) : (
        <div
          className={cn(
            'flex items-center justify-center rounded-lg bg-[var(--accent)] font-extrabold text-[var(--accent-foreground)]',
            size === 'xs' && 'h-6 min-w-6 px-1 text-[10px]',
            size === 'sm' && 'h-10 min-w-10 px-2 text-xs',
            size === 'md' && 'h-12 min-w-12 px-3 text-sm',
            size === 'lg' && 'h-16 min-w-16 px-4 text-base',
            size === 'xl' && 'h-20 min-w-20 px-5 text-lg'
          )}
        >
          ERP
        </div>
      )}
      {showName ? (
        <span
          className={cn(
            'font-extrabold tracking-tight',
            s.text,
            dark ? 'text-[var(--sidebar-text)]' : 'text-[var(--text-primary)]'
          )}
        >
          {name}
        </span>
      ) : null}
    </div>
  );
}
