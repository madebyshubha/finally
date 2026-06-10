import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        terminal: {
          bg: "#0d1117",
          panel: "#161b26",
          raised: "#1a2030",
          border: "#2a3142",
        },
        accent: {
          yellow: "#ecad0a",
          blue: "#209dd7",
          purple: "#753991",
        },
        gain: "#26a69a",
        loss: "#ef5350",
      },
      fontFamily: {
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui"],
      },
      keyframes: {
        "flash-up": {
          "0%": { backgroundColor: "rgba(38, 166, 154, 0.35)" },
          "100%": { backgroundColor: "transparent" },
        },
        "flash-down": {
          "0%": { backgroundColor: "rgba(239, 83, 80, 0.35)" },
          "100%": { backgroundColor: "transparent" },
        },
        spin: { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        "flash-up": "flash-up 0.6s ease-out",
        "flash-down": "flash-down 0.6s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
