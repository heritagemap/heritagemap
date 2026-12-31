// Плейсхолдер вместо битого фото (onError): TIFF-оригинал или сбой загрузки (#41)
export default function PhotoFallback({ label }: { label?: string }) {
  return (
    <div
      role="img"
      aria-label={label || 'Фото недоступно'}
      className="w-full h-full min-h-24 flex flex-col items-center justify-center gap-2 bg-gray-200/50 border border-gray-300/50 rounded text-gray-500"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
      <span className="text-xs">Фото недоступно</span>
    </div>
  );
}
