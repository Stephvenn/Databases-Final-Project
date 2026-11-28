import type { Config } from "tailwindcss";

// Design tokens faithfully adapted from hackwestern/hackwestern (HW13 Dashboard)
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        figtree: ["'Figtree'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        dashboard: {
          text: {
            heavy: "#0b2b4a",
            medium: "#1c3550",
            light: "#516476",
            placeholder: "rgba(81,100,118,0.7)",
            disabled: "rgba(81,100,118,0.5)",
            inverse: "#ffffff",
            link: "#0b6bc4",
            active: "#08559c",
            warning: "#8a4300",
            task: "#5c3d00",
          },
          bg: {
            page: "#f3f7fc",
            control: "#eef1f6",
            surface: "#ffffff",
            nav: "#dbe7f5",
            navSelected: "#b9d3f0",
            inset: "#edf3fa",
            highlight: "#e1effb",
            highlightMedium: "rgba(225,239,251,0.7)",
            highlightSubtle: "rgba(225,239,251,0.4)",
          },
          action: {
            primary: "#0b6bc4",
            primaryHover: "#08559c",
            organizer: "#5b3fa0",
            organizerHover: "#3f2a75",
            destructive: "#c62828",
            destructiveHover: "#a51f1f",
            neutral: "#e6ebf0",
            neutralHover: "#d5dde5",
          },
          border: {
            default: "#cdddeb",
            subtle: "#e0eaf3",
            card: "#d6e3ef",
            control: "#b9cbe0",
            outline: "#accae5",
            medium: "rgba(81,100,118,0.5)",
          },
          status: {
            live: "#16803c",
            warning: "#a34a00",
            iconBadge: "#fbdac4",
          },
          notice: {
            welcomeBg: "#fff8ec",
            welcomeBorder: "#f3dfbd",
            cautionBg: "#fff4e5",
            cautionBorder: "#f0c98a",
            star: "#f6c453",
            okBg: "#e3f4e8",
            okText: "#106b31",
            danger: "#b42318",
          },
        },
      },
      borderRadius: {
        "dashboard-xs": "3px",
        "dashboard-sm": "4px",
        "dashboard-md": "6px",
        "dashboard-lg": "8px",
        "dashboard-xl": "10px",
        "dashboard-2xl": "12px",
      },
      boxShadow: {
        "dashboard-card":
          "0px 1px 2px 0px rgba(11,43,74,0.06), 0px 1px 4px 0px rgba(11,43,74,0.05)",
        "dashboard-primary-btn": "0px 2px 4px 0px rgba(11,43,74,0.2)",
        "dashboard-secondary-btn": "0px 2px 8px 0px rgba(0,0,0,0.12)",
      },
      opacity: {
        "dashboard-disabled": "0.45",
      },
    },
  },
  plugins: [],
};

export default config;
