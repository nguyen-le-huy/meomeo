/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        matcha: "rgb(var(--color-matcha-rgb) / <alpha-value>)",
        coal: "rgb(var(--color-coal-rgb) / <alpha-value>)",
        canvas: "rgb(var(--color-canvas-rgb) / <alpha-value>)",
        coral: {
          DEFAULT: "#5645d4",
          dark: "#4534b3",
        },
        cream: {
          DEFAULT: "rgb(var(--color-cream-rgb) / <alpha-value>)",
          soft: "rgb(var(--color-cream-soft-rgb) / <alpha-value>)",
          strong: "rgb(var(--color-cream-strong-rgb) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--color-coal-rgb) / <alpha-value>)",
          body: "rgb(var(--color-ink-body-rgb) / <alpha-value>)",
          muted: "rgb(var(--color-ink-muted-rgb) / <alpha-value>)",
        },
        hairline: "rgb(var(--color-hairline-rgb) / <alpha-value>)",
        notion: {
          primary: "#5645d4",
          "primary-pressed": "#4534b3",
          peach: "#ffe8d4",
          mint: "#d9f3e1",
          sky: "#dcecfa",
          lavender: "#e6e0f5",
          yellow: "#f9e79f",
          "peach-ink": "#793400",
          "mint-ink": "#14692a",
          "sky-ink": "#0b4f8a",
          "lavender-ink": "#391c57",
          "yellow-ink": "#5a4a00",
          charcoal: "#37352f",
        },
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "system-ui", '"Segoe UI"', "Helvetica", "sans-serif"],
        display: ["Inter", "-apple-system", "system-ui", '"Segoe UI"', "Helvetica", "sans-serif"],
        roboto: ['"Roboto"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
