interface ShareIconProps {
  color: string;
  size?: number;
}

export const ShareIcon: React.FC<ShareIconProps> = ({ color, size = 22 }) => (
  <svg
    aria-hidden="true"
    fill="none"
    height={size}
    stroke={color}
    strokeWidth="2"
    viewBox="0 0 24 24"
    width={size}
  >
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    <polyline points="16 6 12 2 8 6" />
    <line x1="12" x2="12" y1="2" y2="15" />
  </svg>
);
