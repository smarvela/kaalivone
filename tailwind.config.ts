import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f4f0e7",
        "paper-deep": "#e7e0d2",
        card: "#fffcf7",
        ink: "#1b1814",
        muted: "#5e574e",
        line: "#d9d0c2",
        pine: "#143f3c",
        "pine-soft": "#e5f0ee",
        clay: "#6d5640",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      maxWidth: {
        page: "40rem",
        wide: "72rem",
      },
      boxShadow: {
        card: "0 1px 0 rgba(27, 24, 20, 0.04), 0 18px 40px -28px rgba(27, 24, 20, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
