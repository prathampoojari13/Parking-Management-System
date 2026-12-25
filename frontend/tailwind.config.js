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
          950: "#091733",
          900: "#0D224A",
          800: "#142E61",
          700: "#1D3F80",
        },
        brand: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          500: "#2563EB",
          600: "#1D4ED8",
          700: "#1E40AF",
        },
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.04)",
        "card-hover":
          "0 10px 24px -6px rgba(15, 39, 82, 0.12), 0 4px 10px -4px rgba(15, 39, 82, 0.06)",
      },
    },
  },
  plugins: [],
};
