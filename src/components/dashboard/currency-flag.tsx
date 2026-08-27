/** Circular currency / country flags for selected rates */

type FlagId = 'usd' | 'aed' | 'eur' | 'try' | 'cny' | 'afn';

export function CurrencyFlag({
  id,
  className = 'h-9 w-9',
}: {
  id: FlagId;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 shadow-sm ${className}`}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" className="h-full w-full">
        <defs>
          <clipPath id={`cf-${id}`}>
            <circle cx="20" cy="20" r="20" />
          </clipPath>
        </defs>
        <g clipPath={`url(#cf-${id})`}>
          {id === 'usd' ? <UsdFlag /> : null}
          {id === 'aed' ? <AedFlag /> : null}
          {id === 'eur' ? <EurFlag /> : null}
          {id === 'try' ? <TryFlag /> : null}
          {id === 'cny' ? <CnyFlag /> : null}
          {id === 'afn' ? <AfnFlag /> : null}
        </g>
      </svg>
    </span>
  );
}

function UsdFlag() {
  return (
    <>
      <rect width="40" height="40" fill="#B22234" />
      {[5, 11, 17, 23, 29, 35].map((y) => (
        <rect key={y} y={y} width="40" height="3" fill="#fff" />
      ))}
      <rect width="18" height="18" fill="#3C3B6E" />
      {[4, 9, 14].map((y) =>
        [3, 7, 11, 15].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="#fff" />
        ))
      )}
    </>
  );
}

function AedFlag() {
  return (
    <>
      <rect width="40" height="13.33" fill="#00732F" />
      <rect y="13.33" width="40" height="13.34" fill="#fff" />
      <rect y="26.67" width="40" height="13.33" fill="#000" />
      <rect width="10" height="40" fill="#FF0000" />
    </>
  );
}

function EurFlag() {
  return (
    <>
      <rect width="40" height="40" fill="#003399" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
        const a = (i * Math.PI * 2) / 12 - Math.PI / 2;
        const cx = 20 + Math.cos(a) * 10;
        const cy = 20 + Math.sin(a) * 10;
        return <circle key={i} cx={cx} cy={cy} r="1.6" fill="#FFCC00" />;
      })}
    </>
  );
}

function TryFlag() {
  return (
    <>
      <rect width="40" height="40" fill="#E30A17" />
      <circle cx="16" cy="20" r="8" fill="#fff" />
      <circle cx="18.5" cy="20" r="6.4" fill="#E30A17" />
      <path
        d="M24.2 14.2l1.4 4.2 4.4.1-3.5 2.6 1.3 4.2-3.6-2.5-3.6 2.5 1.3-4.2-3.5-2.6 4.4-.1z"
        fill="#fff"
      />
    </>
  );
}

function CnyFlag() {
  return (
    <>
      <rect width="40" height="40" fill="#DE2910" />
      <path
        d="M10 8l1.6 4.8H17l-4 2.9 1.5 4.8-4.1-3-4.1 3 1.5-4.8-4-2.9h5.4z"
        fill="#FFDE00"
      />
      {[
        [22, 6],
        [26, 10],
        [26, 16],
        [22, 20],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.4" fill="#FFDE00" />
      ))}
    </>
  );
}

function AfnFlag() {
  return (
    <>
      <rect width="13.33" height="40" fill="#000" />
      <rect x="13.33" width="13.34" height="40" fill="#D32011" />
      <rect x="26.67" width="13.33" height="40" fill="#007A36" />
      <circle cx="20" cy="20" r="4.5" fill="none" stroke="#fff" strokeWidth="1.2" />
    </>
  );
}

export type { FlagId };
