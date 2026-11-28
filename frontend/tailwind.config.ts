import type { Config } from "tailwindcss";

// Handcrafted Linen & Plum-Ink design tokens — zero default Tailwind neutrals
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        figtree: [
          "'Plus Jakarta Sans'",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        display: [
          "'Newsreader'",
          "Georgia",
          "Cambria",
          "'Times New Roman'",
          "serif",
        ],
      },
      colors: {
        dashboard: {
          text: {
            heavy: "#161924",
            medium: "#464C5E",
            light: "#6D7487",
            placeholder: "#939AAF",
            disabled: "#A5ACBE",
            inverse: "#FCFDFE",
            link: "#4D247D",
            active: "#3A1961",
            warning: "#8A4F0E",
            task: "#6C3D0A",
          },
          bg: {
            page: "#F3F5F8",
            control: "#F3F5F8",
            surface: "#FCFDFE",
            nav: "#EBF0F5",
            navSelected: "#FCFDFE",
            inset: "#E7ECF2",
            highlight: "#F2ECF8",
            highlightMedium: "rgba(77, 36, 125, 0.08)",
            highlightSubtle: "rgba(77, 36, 125, 0.04)",
          },
          action: {
            primary: "#161924",
            primaryHover: "#262B3D",
            organizer: "#4D247D",
            organizerHover: "#3A1961",
            destructive: "#B8253C",
            destructiveHover: "#961C30",
            neutral: "#E2E8F0",
            neutralHover: "#D5DDE8",
          },
          border: {
            default: "rgba(22, 25, 36, 0.09)",
            subtle: "rgba(22, 25, 36, 0.06)",
            card: "rgba(22, 25, 36, 0.08)",
            control: "rgba(22, 25, 36, 0.14)",
            outline: "rgba(22, 25, 36, 0.2)",
            medium: "rgba(70, 76, 94, 0.35)",
          },
          status: {
            live: "#186646",
            warning: "#A86214",
            iconBadge: "#F8EFE0",
          },
          notice: {
            welcomeBg: "#F5F7FA",
            welcomeBorder: "rgba(184, 107, 26, 0.22)",
            cautionBg: "#FBF5E9",
            cautionBorder: "rgba(184, 107, 26, 0.3)",
            star: "#A86214",
            okBg: "#EDF7F2",
            okText: "#186646",
            danger: "#B8253C",
          },
        },
      },
      borderRadius: {
        "dashboard-xs": "4px",
        "dashboard-sm": "6px",
        "dashboard-md": "9px",
        "dashboard-lg": "11px",
        "dashboard-xl": "14px",
        "dashboard-2xl": "18px",
      },
      boxShadow: {
        "dashboard-card":
          "inset 0 1px 0 rgba(252, 253, 254, 0.92), 0 1px 2px rgba(22, 25, 36, 0.04), 0 6px 20px -10px rgba(22, 25, 36, 0.06)",
        "dashboard-primary-btn":
          "inset 0 1px 0 rgba(252, 253, 254, 0.16), 0 2px 6px -1px rgba(22, 25, 36, 0.18)",
        "dashboard-secondary-btn":
          "inset 0 1px 0 rgba(252, 253, 254, 0.85), 0 1px 2px rgba(22, 25, 36, 0.05)",
      },
      transitionTimingFunction: {
        snappy: "cubic-bezier(0.22, 1, 0.36, 1)",
        spring: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      opacity: {
        "dashboard-disabled": "0.45",
      },
    },
  },
  plugins: [],
};

export default config;
