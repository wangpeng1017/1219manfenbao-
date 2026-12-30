'use client'

export function BrandLogo({
  size = 34,
  subtitle,
  centered = false,
}: {
  size?: number
  subtitle?: string
  centered?: boolean
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: centered ? 'center' : 'flex-start',
        gap: 10,
        userSelect: 'none',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, filter: 'drop-shadow(0 3px 0 rgba(70, 163, 2, 0.25))' }}
      >
        <defs>
          <linearGradient id="zlj-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#58CC02" />
            <stop offset="100%" stopColor="#46A302" />
          </linearGradient>
          <linearGradient id="zlj-spark" x1="36" y1="10" x2="52" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE066" />
            <stop offset="100%" stopColor="#FFC800" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#zlj-bg)" />
        <path
          d="M14 23.5C14 21.8 15.3 20.5 17 20.5H26.5C29.5 20.5 32 22.4 32 25.2V45.5C32 43.8 29.8 42.5 26.8 42.5H17C15.3 42.5 14 41.2 14 39.5V23.5Z"
          fill="#FFFFFF"
          fillOpacity="0.98"
        />
        <path
          d="M50 23.5C50 21.8 48.7 20.5 47 20.5H37.5C34.5 20.5 32 22.4 32 25.2V45.5C32 43.8 34.2 42.5 37.2 42.5H47C48.7 42.5 50 41.2 50 39.5V23.5Z"
          fill="#E6F9D5"
        />
        <path d="M32 25V46" stroke="#46A302" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M37 31.5L40 34.5L46 28.5"
          stroke="#46A302"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M44 11L45.8 15.2L50 17L45.8 18.8L44 23L42.2 18.8L38 17L42.2 15.2L44 11Z"
          fill="url(#zlj-spark)"
        />
      </svg>
      <div style={{ lineHeight: 1.2 }}>
        <div
          style={{
            fontSize: size >= 40 ? 20 : 17,
            fontWeight: 700,
            letterSpacing: 1,
            color: '#111827',
          }}
        >
          知练集
        </div>
        {subtitle ? (
          <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{subtitle}</div>
        ) : null}
      </div>
    </div>
  )
}
