/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        masterpiece: {
          bg: "#0a0e14",
          surface: "#121820",
          border: "rgba(148, 163, 184, 0.15)",
          ghost: "rgba(15, 23, 42, 0.65)",
          accent: "#38bdf8",
        },
      },
      keyframes: {
        "status-flicker": {
          "0%, 100%": { opacity: "1", filter: "brightness(1.4)" },
          "40%": { opacity: "0.35", filter: "brightness(0.85)" },
          "55%": { opacity: "0.95", filter: "brightness(1.1)" },
        },
      },
      animation: {
        "status-flicker": "status-flicker 0.55s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
