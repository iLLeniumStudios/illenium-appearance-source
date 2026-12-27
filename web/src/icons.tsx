import type { ReactNode, SVGProps } from 'react';

// The appearance icons, drawn to the Illume line set: 24px grid, 1.75 stroke, square caps, white at rest.

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number; filled?: boolean };

function icon(paths: ReactNode) {
  return function Icon({ size = 16, filled = false, ...props }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="square"
        strokeLinejoin="miter"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {paths}
      </svg>
    );
  };
}

export const IconHat = icon(<path d="M3 17h18M6 17c0-5.5 2.6-9 6-9s6 3.5 6 9" />);
export const IconGlasses = icon(<path d="M3 12h2m14 0h2M5 10h6v5H5zm8 0h6v5h-6zm-2 1.5h2" />);
export const IconEar = icon(<path d="M7.5 9.5a4.5 4.5 0 0 1 9 0c0 3.2-3 4-3 7a2.5 2.5 0 0 1-5 0M10.5 10a1.5 1.5 0 0 1 3 0" />);
export const IconMask = icon(<path d="M4 6h16v5c0 5-3.6 8-8 8s-8-3-8-8zm4 4h2m4 0h2" />);
export const IconTop = icon(<path d="M8.5 4L4 7l2 4.5 2-1V20h8v-9.5l2 1L20 7l-4.5-3c-.7 1.8-1.9 3-3.5 3s-2.8-1.2-3.5-3z" />);
export const IconShirt = icon(<path d="M8.5 4v2.5c0 2 1.4 3 3.5 3s3.5-1 3.5-3V4M8.5 6.5 6 10v10h12V10l-2.5-3.5" />);
export const IconArms = icon(
  <path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-.5V5a1.5 1.5 0 0 1 3 0v6m0-.5V7a1.5 1.5 0 0 1 3 0v7c0 3.9-2.4 6-5.5 6-2.4 0-4-1.2-5-3.2l-2-4a1.5 1.5 0 0 1 2.6-1.5z" />,
);
export const IconChain = icon(<path d="M6 4c0 6 2.6 10 6 10s6-4 6-10m-7.5 10h3v4h-3z" />);
export const IconVest = icon(<path d="M7 4h3l2 2 2-2h3v16H7zm0 6h10" />);
export const IconDecal = icon(<path d="M6 6h12v12H6zm3 6h6m-3-3v6" />);
export const IconBag = icon(<path d="M5 8h14v12H5zm4 0V6a3 3 0 0 1 6 0v2" />);
export const IconLegs = icon(<path d="M7 4h10l1 16h-4l-2-9.5L10 20H6z" />);
export const IconShoes = icon(<path d="M3 17v3h18v-1.5c0-2-2-3-5-3.5l-5.5-1L8 10H3zm0 0h18" />);
export const IconWatch = icon(<path d="M8 8h8v8H8zm2 0V4h4v4m-4 8v4h4v-4m-2-5.5V12h1.5" />);
export const IconBracelet = icon(<path d="M4.5 12c0-2.2 3.4-4 7.5-4s7.5 1.8 7.5 4-3.4 4-7.5 4-7.5-1.8-7.5-4z" />);
export const IconHead = icon(<path d="M7 9a5 5 0 1 1 10 0c0 3.3-2.2 6-5 6s-5-2.7-5-6zM5 21c1-3 3.6-4.5 7-4.5s6 1.5 7 4.5" />);
export const IconPerson = icon(<path d="M9.5 5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zM8 21v-6l-2-1V9h12v5l-2 1v6" />);
export const IconUpper = icon(<path d="M9.5 5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zM5 15V10l3-1.5h8l3 1.5v5M8 20v-9m8 9v-9" />);
export const IconHeritage = icon(
  <path d="M5.5 8a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zm8 0a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zM3 19c.4-3 2.2-5 5-5s4.6 2 5 5m-2 0c.4-3 2.2-5 5-5s4.6 2 5 5" />,
);
export const IconFace = icon(<path d="M6.5 5h11v7c0 4.2-2.6 7.5-5.5 7.5S6.5 16.2 6.5 12zM9.5 10h1m3 0h1m-4 4.5h3" />);
export const IconScissors = icon(
  <path d="M3.5 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zm12 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zM7.6 16.3 17 4M16.4 16.3 7 4" />,
);
export const IconBeard = icon(<path d="M5 7v5c0 5 3 8.5 7 8.5s7-3.5 7-8.5V7M9 14.5c1 .7 2 1 3 1s2-.3 3-1" />);
export const IconEye = icon(<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12zm7 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0z" />);
export const IconLipstick = icon(<path d="M9 21h6v-9H9zm1-9V7l4-3v8" />);
export const IconHanger = icon(<path d="M10 5a2 2 0 1 1 2.6 1.9c-.4.1-.6.5-.6.9V9l9 6v2H3v-2l9-6" />);
export const IconNeedle = icon(<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />);
export const IconStar = icon(<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.7l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />);
export const IconPose = icon(<path d="M10 5a2 2 0 1 1 4 0 2 2 0 0 1-4 0zM4 10h16m-8 0v5m0 0-3 6m3-6 3 6" />);
export const IconLight = icon(
  <path d="M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0zm4-10v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />,
);
export const IconRotateLeft = icon(<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4 9.5m0-5v5h5" />);
export const IconRotateRight = icon(<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5m0-5v5h-5" />);
export const IconTurn = icon(<path d="M5 8h13l-3-3m4 11H6l3 3" />);
export const IconTrash = icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);
export const IconPencil = icon(<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />);
export const IconLink = icon(
  <path d="M10 14l4-4M8.5 11.5 6 14a3 3 0 0 0 4.2 4.2l2.3-2.5m3-3.2L18 10a3 3 0 0 0-4.2-4.2l-2.3 2.5" />,
);
export const IconHandOff = icon(<path d="M5.5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0zM3 20c.6-3.5 3-5.5 6-5.5 1.5 0 2.8.5 3.8 1.3M15 15h6m-3-3 3 3-3 3" />);
export const IconImport = icon(<path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />);
export const IconCopy = icon(<path d="M8 8h12v12H8zm8 0V4H4v12h4" />);
export const IconDice = icon(<path d="M4 4h16v16H4zm4 4h1m6 0h1m-8 7h1m6 0h1m-4.5-3.5h1" />);
export const IconShuffle = icon(<path d="M3 7h4l10 10h4M3 17h4l3-3m4-4 3-3h4m-3-3 3 3-3 3m0 4 3 3-3 3" />);
export const IconRefresh = icon(<path d="M20 12a8 8 0 1 1-2.3-5.6L20 9m0-5v5h-5" />);
export const IconMore = icon(<path d="M11 5h2m-2 7h2m-2 7h2" />);
export const IconPiece = icon(<path d="M4 8l8-4 8 4v8l-8 4-8-4zm0 0 8 4 8-4m-8 4v8" />);
export const IconBadge = icon(<path d="M5 4h14v16l-7-4-7 4z" />);
export const IconGrid = icon(<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" />);
export const IconNumbers = icon(<path d="M4 5h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 15h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z" />);
export const IconSave = icon(<path d="M4 4h12l4 4v12H4zM8 4v5h7V4M8 20v-6h8v6" />);
export const IconSuitcase = icon(<path d="M3 8h18v12H3zM9 8V4h6v4M8 8v12M16 8v12" />);
export const IconBriefcase = icon(<path d="M3 8h18v12H3zM9 8V4h6v4M3 13h18M12 12v3" />);
export const IconCode = icon(<path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h2v2h-2zm4 4h2v2h-2zm0-4h2M14 18v2" />);
export const IconHand = icon(<path d="M7 13V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2.5 6-6 6-3 0-4.5-1.3-6-4l-2.5-4.5c.8-1 2-1 2.5.5" />);
export const IconTakeOff = icon(<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />);
