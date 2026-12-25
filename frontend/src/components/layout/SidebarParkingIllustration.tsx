/**
 * Bottom architectural & eco-parking decorative artwork for the expanded sidebar,
 * matching the deep navy-teal and emerald wave aesthetic.
 */
export function SidebarParkingIllustration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mt-auto w-full shrink-0 select-none overflow-hidden pt-4"
    >
      {/* Ambient emerald-teal glow waves */}
      <svg
        viewBox="0 0 256 170"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-auto w-full"
      >
        <defs>
          <linearGradient id="waveGlow1" x1="0" y1="0" x2="256" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#0D9488" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#021B22" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="waveGlow2" x1="256" y1="20" x2="0" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#04252E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="groundGrad" x1="0" y1="125" x2="0" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#063742" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#021821" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Flowing aurora curves */}
        <path
          d="M-10 38C45 12 95 66 156 44C202 28 232 8 266 22V125H-10V38Z"
          fill="url(#waveGlow1)"
        />
        <path
          d="M-10 68C58 44 108 92 175 68C214 54 238 42 266 50V130H-10V68Z"
          fill="url(#waveGlow2)"
        />

        {/* Subtle architectural landmark silhouette */}
        <g stroke="#94D2BD" strokeOpacity="0.48" strokeWidth="1.15" strokeLinejoin="round">
          <rect x="46" y="74" width="164" height="44" rx="1" fill="#04252E" fillOpacity="0.45" />
          {/* Central dome */}
          <path d="M110 74C110 59 118 50 128 50C138 50 146 59 146 74" fill="#063742" fillOpacity="0.55" />
          <path d="M128 42V50" />
          <circle cx="128" cy="41" r="1.6" fill="#6EE7B7" stroke="none" />
          {/* Side towers */}
          <rect x="64" y="62" width="18" height="12" />
          <path d="M64 62L73 53L82 62" />
          <rect x="174" y="62" width="18" height="12" />
          <path d="M174 62L183 53L192 62" />
          {/* Columns */}
          <line x1="88" y1="78" x2="88" y2="114" />
          <line x1="100" y1="78" x2="100" y2="114" />
          <line x1="114" y1="78" x2="114" y2="114" />
          <line x1="128" y1="78" x2="128" y2="114" />
          <line x1="142" y1="78" x2="142" y2="114" />
          <line x1="156" y1="78" x2="156" y2="114" />
          <line x1="168" y1="78" x2="168" y2="114" />
          {/* Base steps */}
          <line x1="34" y1="118" x2="222" y2="118" />
        </g>

        {/* Foliage accents */}
        <g fill="#10B981" fillOpacity="0.45">
          <circle cx="38" cy="112" r="9" />
          <circle cx="49" cy="114" r="7" />
          <circle cx="207" cy="114" r="7" />
          <circle cx="218" cy="111" r="9" />
        </g>
        <g fill="#34D399" fillOpacity="0.28">
          <circle cx="34" cy="109" r="5" />
          <circle cx="222" cy="108" r="5" />
        </g>

        {/* Ground */}
        <rect x="0" y="118" width="256" height="52" fill="url(#groundGrad)" />
        <line x1="0" y1="118" x2="256" y2="118" stroke="#34D399" strokeOpacity="0.25" strokeWidth="1" />
      </svg>

      {/* Eco caption */}
      <div className="absolute inset-x-0 bottom-3 flex flex-col items-center px-3 text-center">
        <span className="text-[11px] font-semibold tracking-wide text-slate-200">
          Smart Parking
        </span>
        <span className="mt-0.5 inline-flex items-center justify-center gap-1 text-[10.5px] font-semibold leading-tight text-emerald-400">
          <svg
            viewBox="0 0 16 16"
            fill="currentColor"
            className="h-3 w-3 shrink-0"
          >
            <path d="M13.5 2.5C8 2.5 4 5.5 3.5 11.5c2.2-.2 4.1-.9 5.5-2.1-1.3-.3-2.5-.9-3.4-1.8 1.5.4 3 .3 4.3-.3-.9-.5-1.7-1.2-2.2-2.1 1.4.4 2.8.4 4.1-.1.8-.8 1.4-1.6 1.7-2.6Z" />
          </svg>
          <span>Smarter Cities, Greener Future</span>
        </span>
      </div>
    </div>
  );
}
