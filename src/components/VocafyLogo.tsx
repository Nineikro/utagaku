interface VocafyLogoProps {
  className?: string;
}

export function VocafyLogo({ className = 'h-5 w-5' }: VocafyLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M27.5 46.2V11.2A22 22 0 0 1 49.5 33.2"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 18.2A15 15 0 0 1 42.5 33.2"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M27.5 25.2A8 8 0 0 1 35.5 33.2"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="20.95" cy="46.2" r="8.8" fill="currentColor" />
    </svg>
  );
}
