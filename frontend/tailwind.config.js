/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        navy: {
          950: "#021821",
          900: "#061830",
          800: "#0A2540",
          700: "#0E3358",
        },
        tealdeep: {
          950: "#021B22",
          900: "#04252E",
          800: "#063742",
        },
        brand: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          400: "#38BDF8",
          500: "#1D74FF",
          600: "#1265F5",
          700: "#1E40AF",
        },
        canvas: {
          DEFAULT: "#EEF3FB",
          lavender: "#E9EEFA",
          soft: "#F4F7FD",
        },
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.25rem",
      },
      boxShadow: {
        card: "0 4px 20px -6px rgba(15, 39, 82, 0.08), 0 1px 3px 0 rgba(15, 39, 82, 0.04)",
        "card-hover":
          "0 14px 32px -8px rgba(15, 39, 82, 0.14), 0 4px 12px -4px rgba(15, 39, 82, 0.06)",
        "nav-pill": "0 8px 22px -5px rgba(18, 101, 245, 0.65)",
      },
    },
  },
  plugins: [],
};
