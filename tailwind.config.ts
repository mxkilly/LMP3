import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          // Fashion Nova-inspired dark palette + Ghana gold identity
          pink: "#E91E8C",
          "pink-dark": "#C01A75",
          gold: "#C9A84C",
          "gold-light": "#E8C96B",
          "gold-dark": "#A07C2A",
          black: "#0D0D0D",
          red: "#D62828",
          cream: "#FFF8F0",
        },
      },
      fontFamily: {
        // Syne: editorial fashion headings | Manrope: clean body
        display: ["var(--font-syne)", "system-ui", "sans-serif"],
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
      },
      animation: {
        "slide-in":  "slideIn 0.3s ease-out",
        "slide-up":  "slideUp 0.3s ease-out",
        "fade-in":   "fadeIn 0.2s ease-out",
        shimmer:     "shimmer 1.5s infinite",
      },
      keyframes: {
        slideIn: {
          "0%":   { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
        slideUp: {
          "0%":   { transform: "translateY(120%)", opacity: "0" },
          "100%": { transform: "translateY(0)",    opacity: "1" },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "0%":   { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
