import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        aurora: {
          bg: "var(--bg-main)",
          secondary: "var(--bg-secondary)",
          card: "var(--bg-card)",
          text: "var(--text-primary)",
          muted: "var(--text-secondary)",
          primary: "var(--accent-primary)",
          sky: "var(--pastel-sky)",
          softBlue: "var(--pastel-soft-blue)",
          periwinkle: "var(--pastel-periwinkle)",
          lavender: "var(--pastel-lavender)",
          mint: "var(--pastel-mint)",
          peach: "var(--pastel-peach)",
          butter: "var(--pastel-butter)",
          blush: "var(--pastel-blush)",
          border: "var(--border-subtle)"
        }
      },
      borderRadius: {
        card: "18px",
        pill: "9999px"
      },
      boxShadow: {
        aurora: "0 8px 30px -10px rgba(65, 105, 161, 0.12)",
        "aurora-hover": "0 14px 36px -10px rgba(65, 105, 161, 0.20)"
      }
    }
  },
  plugins: []
};

export default config;
