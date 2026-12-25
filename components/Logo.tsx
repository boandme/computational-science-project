export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <rect width="32" height="32" rx="2" fill="#1f4e79" />
      <path d="M5 21c3 0 3-4 6-4s3 4 6 4 3-4 6-4 3 4 4 4" fill="none" stroke="#a9c7e3" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M5 13c3 0 4-6 8-6s4 6 7 6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
