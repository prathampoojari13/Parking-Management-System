/**
 * Original SVG parking-gate illustration for the bottom of the sidebar,
 * matching the dark-navy skyline, blue P sign, red-and-white barrier,
 * front-facing blue-and-white car, and road ground band.
 */
export function SidebarParkingIllustration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mt-auto w-full select-none overflow-hidden pt-2"
    >
      <svg
        viewBox="0 0 256 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-auto w-full"
      >
        <defs>
          <linearGradient id="skyFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D2757" stopOpacity="0" />
            <stop offset="100%" stopColor="#091D42" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="carBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6F0FF" />
            <stop offset="100%" stopColor="#9EC0FA" />
          </linearGradient>
          <linearGradient id="signBlue" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D76FF" />
            <stop offset="100%" stopColor="#125BE0" />
          </linearGradient>
        </defs>

        {/* Subtle city skyline silhouettes */}
        <path
          d="M0 122V58H18V42H38V74H52V52H74V80H96V46H122V70H148V38H174V66H198V48H226V72H244V56H256V122H0Z"
          fill="#13356E"
          fillOpacity="0.55"
        />
        <rect x="24" y="64" width="6" height="8" rx="1" fill="#1E4B94" fillOpacity="0.6" />
        <rect x="104" y="54" width="8" height="10" rx="1" fill="#1E4B94" fillOpacity="0.6" />
        <rect x="156" y="48" width="7" height="12" rx="1" fill="#1E4B94" fillOpacity="0.6" />
        <rect x="206" y="58" width="7" height="10" rx="1" fill="#1E4B94" fillOpacity="0.6" />

        {/* Soft background foliage */}
        <circle cx="28" cy="112" r="18" fill="#153B7A" fillOpacity="0.7" />
        <circle cx="220" cy="114" r="15" fill="#153B7A" fillOpacity="0.7" />

        {/* Road & ground */}
        <rect x="0" y="120" width="256" height="30" fill="#0B224B" />
        <rect x="0" y="120" width="256" height="2" fill="#234D91" fillOpacity="0.55" />
        <path d="M0 136H256" stroke="#2D5DA8" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="10 8" />

        {/* Small yellow bollards on right */}
        <rect x="206" y="114" width="4" height="10" rx="1.5" fill="#FACC15" />
        <rect x="234" y="115" width="3.5" height="9" rx="1.5" fill="#FACC15" />

        {/* Parking Sign Post & Blue P Sign */}
        <rect x="150" y="84" width="7" height="38" rx="2" fill="#9BB5E0" />
        <rect x="137" y="49" width="33" height="33" rx="7" fill="url(#signBlue)" />
        <rect
          x="138.5"
          y="50.5"
          width="30"
          height="30"
          rx="6"
          stroke="#6AA8FF"
          strokeOpacity="0.5"
          strokeWidth="1"
        />
        <text
          x="153.5"
          y="73.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, system-ui, sans-serif"
          fontWeight="800"
          fontSize="21"
        >
          P
        </text>

        {/* Gate Pedestal */}
        <rect x="142" y="96" width="28" height="28" rx="5" fill="#C7D8F5" />
        <rect x="145" y="99" width="22" height="22" rx="3" fill="#98B2DE" />
        <circle cx="156" cy="105" r="3" fill="#EF4444" />

        {/* Red-and-White Parking Barrier Arm */}
        <g transform="rotate(-17 160 101)">
          <rect x="158" y="97" width="84" height="7" rx="3.5" fill="#FFFFFF" />
          <path d="M167 97H177L173 104H163L167 97Z" fill="#EF4444" />
          <path d="M187 97H197L193 104H183L187 97Z" fill="#EF4444" />
          <path d="M207 97H217L213 104H203L207 97Z" fill="#EF4444" />
          <path d="M227 97H237L233 104H223L227 97Z" fill="#EF4444" />
        </g>

        {/* Front-Facing Blue & White Car */}
        {/* Shadow */}
        <ellipse cx="78" cy="129" rx="56" ry="5.5" fill="#05122B" fillOpacity="0.7" />
        {/* Wheels */}
        <rect x="24" y="109" width="12" height="19" rx="4" fill="#0F172A" />
        <rect x="120" y="109" width="12" height="19" rx="4" fill="#0F172A" />
        {/* Side Mirrors */}
        <rect x="21" y="90" width="9" height="5" rx="2.5" fill="#B6CEFA" />
        <rect x="126" y="90" width="9" height="5" rx="2.5" fill="#B6CEFA" />
        {/* Cabin / Roof */}
        <path
          d="M36 93L45 77C47 73 51 71 56 71H100C105 71 109 73 111 77L120 93H36Z"
          fill="url(#carBody)"
        />
        {/* Windshield */}
        <path
          d="M42 91L49 78C50.5 75.5 53 74.5 56 74.5H100C103 74.5 105.5 75.5 107 78L114 91H42Z"
          fill="#1B3C73"
        />
        <path
          d="M48 89L54 77H68L57 89H48Z"
          fill="#4A77C2"
          fillOpacity="0.35"
        />
        {/* Main Bumper / Hood */}
        <rect x="23" y="91" width="110" height="30" rx="9" fill="url(#carBody)" />
        {/* Headlights */}
        <rect x="28" y="97" width="18" height="7" rx="3.5" fill="#FFFFFF" />
        <rect x="110" y="97" width="18" height="7" rx="3.5" fill="#FFFFFF" />
        {/* Front Grille */}
        <rect x="55" y="97" width="46" height="14" rx="4" fill="#132D5E" />
        {/* License Plate */}
        <rect x="65" y="113" width="26" height="6" rx="1.5" fill="#FFFFFF" />
      </svg>
    </div>
  );
}
