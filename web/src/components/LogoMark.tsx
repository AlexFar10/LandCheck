/** A map pin over a grid, the app's mark. */
export function LogoMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="shrink-0">
      <rect x="0.5" y="0.5" width="25" height="25" rx="6" fill="var(--primary)" />
      <path d="M7 9.5h12M7 13h12M7 16.5h12M9.5 7v12M13 7v12M16.5 7v12" stroke="#fff" strokeOpacity="0.28" />
      <rect x="13" y="9.5" width="3.5" height="3.5" fill="#1d4ed8" />
      <rect x="13" y="9.5" width="3.5" height="3.5" fill="none" stroke="#fff" strokeWidth="1" />
    </svg>
  )
}
