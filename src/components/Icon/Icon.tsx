import { FigmaMoon, FigmaSun } from './themeGlyphs';
import './Icon.scss';

const actions = {
  copy: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="3" />
      <path d="M15 5a3 3 0 0 0-3-2H6a3 3 0 0 0-3 3v6a3 3 0 0 0 2 3" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
  plus: <path d="M4 12h16M12 4v16" />,
  'trash-fill': (
    <>
      <path d="M3 5h18M9 5V3h6v2" />
      <path
        fill="currentColor"
        fillRule="evenodd"
        stroke="none"
        d="M5 8h14l-.9 11a3 3 0 0 1-3 3H8.9a3 3 0 0 1-3-3ZM9 11v8h2v-8Zm4 0v8h2v-8Z"
      />
    </>
  ),
  download: <path d="M12 3v12m-5-5 5 5 5-5M3 15v3a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-3" />,
  alert: <><rect x="3" y="3" width="18" height="18" rx="3.5" /><path d="M12 7.5v5m0 4v.1" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevron: <path d="m5 9 7 7 7-7" strokeWidth={2.5} />,
};

export type IconName = keyof typeof actions | 'sun' | 'moon';

interface IconProps {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 16 }: IconProps) {
  const props = {
    className: `icon icon--${name}`,
    width: size,
    height: size,
    'aria-hidden': true,
    focusable: false,
  };
  if (name === 'sun') return <FigmaSun {...props} />;
  if (name === 'moon') return <FigmaMoon {...props} />;

  return (
    <svg
      {...props}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {actions[name]}
    </svg>
  );
}
