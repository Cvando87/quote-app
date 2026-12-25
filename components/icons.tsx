import type { ReactNode } from "react";

type IconProps = { className?: string };

function Icon({ children, className }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {children}
    </svg>
  );
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function HouseMark({ className }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M5 14.5 16 5.5 27 14.5V27H5Z" {...stroke} strokeWidth="2" />
      <path d="M13 27v-8h6v8" {...stroke} strokeWidth="2" />
    </svg>
  );
}

export function IconSelect(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 4.5 5 18.5 9.2 14.6 12.2 20.2 14.4 19.2 11.4 13.6 17 13.2Z" {...stroke} />
    </Icon>
  );
}

export function IconPan(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 11V6.5a1.3 1.3 0 0 1 2.6 0V11" {...stroke} />
      <path d="M10.6 10.2V5.2a1.3 1.3 0 0 1 2.6 0v5.2" {...stroke} />
      <path d="M13.2 10.6V6.4a1.3 1.3 0 0 1 2.6 0v6.2" {...stroke} />
      <path d="M8 12.5c0 4 2.2 7 6.2 7 3.2 0 5.3-2 5.3-4.6V9.2a1.3 1.3 0 0 0-2.6 0" {...stroke} />
    </Icon>
  );
}

export function IconWall(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 16h16" {...stroke} />
      <path d="M4 8h16" {...stroke} strokeWidth="3.25" />
    </Icon>
  );
}

export function IconWallThick(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 12h16" {...stroke} strokeWidth="3.4" />
    </Icon>
  );
}

export function IconWindow(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="5" width="16" height="14" rx="1" {...stroke} />
      <path d="M12 5v14M4 12h16" {...stroke} />
    </Icon>
  );
}

export function IconDoor(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 20V5h8" {...stroke} />
      <path d="M6 20h12" {...stroke} />
      <path d="M14 5a9 9 0 0 1 0 15" {...stroke} />
    </Icon>
  );
}

export function IconCabinet(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="6" width="17" height="12" rx="1" {...stroke} />
      <path d="M12 6v12" {...stroke} />
    </Icon>
  );
}

export function IconPlumbing(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 5v5a4 4 0 0 0 8 0" {...stroke} />
      <path d="M12 14v5" {...stroke} />
      <path d="M9 19h6" {...stroke} />
    </Icon>
  );
}

export function IconElectrical(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="7" {...stroke} />
      <path d="M10 9.5v5M14 9.5v5" {...stroke} />
    </Icon>
  );
}

export function IconRoom(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" {...stroke} strokeDasharray="3 2.5" />
    </Icon>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 8H5v3" {...stroke} />
      <path d="M5.5 11A7 7 0 1 0 8 6.2" {...stroke} />
    </Icon>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M16 8h3v3" {...stroke} />
      <path d="M18.5 11A7 7 0 1 1 16 6.2" {...stroke} />
    </Icon>
  );
}

export function IconOrtho(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 18V7h11" {...stroke} />
    </Icon>
  );
}

export function IconNote(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7 4.5h7l4 4V19.5H7Z" {...stroke} />
      <path d="M14 4.5V9h4" {...stroke} />
    </Icon>
  );
}

export function IconPhoto(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" {...stroke} />
      <circle cx="12" cy="13" r="3" {...stroke} />
    </Icon>
  );
}

export function IconBeam(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 9h16M4 15h16" {...stroke} strokeDasharray="2.5 2" />
    </Icon>
  );
}

export function IconDim(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 17 17 5" {...stroke} />
      <path d="M5 14v3h3M14 5h3v3" {...stroke} />
    </Icon>
  );
}

export function IconFit(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 5H5v4M15 5h4v4M9 19H5v-4M15 19h4v-4" {...stroke} />
    </Icon>
  );
}

export function IconStair(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 19h4v-4h4v-4h4V7h4" {...stroke} />
      <path d="M16 7v4" {...stroke} />
    </Icon>
  );
}

export function IconFloor(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="5" width="16" height="14" rx="1" {...stroke} />
      <path d="M4 10h16M4 15h16M10 5v14M16 5v14" {...stroke} />
    </Icon>
  );
}

export function IconMarkup(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 16.5 14.5 7l3.5 3.5L8.5 20H5Z" {...stroke} />
      <path d="M13 8.5 16.5 12" {...stroke} />
      <path d="M4 20h7" {...stroke} />
    </Icon>
  );
}

export function IconSheets(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 4.5h7.2L19 8.2V19.5H8Z" {...stroke} />
      <path d="M15.2 4.5V8.2H19" {...stroke} />
      <path d="M5 7.5v12h9.5" {...stroke} />
      <path d="M10.5 12h5.2M10.5 15.2h5.2" {...stroke} />
    </Icon>
  );
}
