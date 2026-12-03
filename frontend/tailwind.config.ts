import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f6f3ea",
        card: "#fffdf8",
        ink: {
          950: "#0a1c22",
          900: "#0e2730",
          800: "#163843",
          700: "#23505b",
          600: "#3d6670",
          500: "#5b7d85",
          400: "#87a1a6",
          300: "#b3c3c5",
        },
        line: "#e3ddcf",
        teal: {
          50: "#eaf6f2",
          100: "#d2ece4",
          200: "#a6d9cb",
          300: "#6fc0ac",
          400: "#3aa58e",
          500: "#148873",
          600: "#0d705f",
          700: "#0c5a4d",
          800: "#0b483f",
          900: "#093a34",
        },
        amber: {
          50: "#fdf4e7",
          100: "#f9e6c8",
          200: "#f0ca8f",
          300: "#e7ab55",
          400: "#dc8f2e",
          500: "#c2731d",
          600: "#a15a18",
          700: "#7e4517",
          800: "#663a19",
          900: "#563318",
        },
        clay: "#b4452f",
        gold: "#d6a33b",
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(10, 28, 34, 0.04), 0 12px 32px -22px rgba(10, 28, 34, 0.28)",
        lift: "0 2px 4px rgba(10, 28, 34, 0.05), 0 24px 60px -30px rgba(10, 28, 34, 0.35)",
      },
      borderRadius: {
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      keyframes: {
        flowDash: {
          to: { strokeDashoffset: "-80" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.6)", opacity: "0.65" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        fadeUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        sweep: {
          from: { transform: "translateX(-120%)" },
          to: { transform: "translateX(120%)" },
        },
        wipeRight: {
          from: { clipPath: "inset(0 0 0 100%)" },
          to: { clipPath: "inset(0 0 0 0)" },
        },
        wipeLeft: {
          from: { clipPath: "inset(0 100% 0 0)" },
          to: { clipPath: "inset(0 0 0 0)" },
        },
        reveal: {
          from: { opacity: "1", transform: "translateY(18px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "flow-dash": "flowDash 2.4s linear infinite",
        "pulse-ring": "pulseRing 2.8s cubic-bezier(0.2, 0.6, 0.35, 1) infinite",
        "fade-up": "fadeUp 0.55s ease-out both",
        sweep: "sweep 2.2s ease-in-out infinite",
        "wipe-right": "wipeRight 0.9s cubic-bezier(0.76, 0, 0.24, 1) both",
        "wipe-left": "wipeLeft 0.9s cubic-bezier(0.76, 0, 0.24, 1) both",
        reveal: "reveal 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
