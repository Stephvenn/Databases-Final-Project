/** Minimal Hack Western-inspired crest icon */
export function HorseMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="10" fill="currentColor" fillOpacity="0.14" />
      <path
        d="M11 26V16.5C11 12.8 13.7 10 17.5 10H20.5L23.5 8L22.8 11.4C24.5 12.5 25.5 14.3 25.5 16.4V18.5C25.5 19.6 24.6 20.5 23.5 20.5H20.2C19.3 20.5 18.6 21.2 18.6 22.1V26H11Z"
        fill="currentColor"
      />
      <circle cx="20.4" cy="14.4" r="1.2" fill="#ffffff" />
    </svg>
  );
}
