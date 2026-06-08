import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        graphite: {
          950: "#06080b",
          900: "#0c1117",
          850: "#101820",
          800: "#151d26",
          700: "#202b36",
          600: "#2b3946",
        },
        cyanTech: "#22d3ee",
        blueTech: "#38bdf8",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(34, 211, 238, 0.18), 0 18px 80px rgba(8, 145, 178, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
