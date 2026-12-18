import type { ComponentType, ReactNode } from 'react';
import type { ChangeKind, MissReason } from '../../lib/types';

/**
 * Studyfy's inline icons (DD-05): the 12 of DESIGN_IMPLEMENTATION_HANDOFF §4, plus the dialog's close mark (UI/UX
 * pass, 2026-12-17) in the same stroke. No icon library, no emoji. Every icon is decorative (`aria-hidden`): it sits
 * next to visible text, or on a control whose accessible name says what it does.
 * Strokes use `currentColor`, so an icon takes the colour of its text.
 */
export interface IconProps {
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
}

function Svg({ size, box, stroke, className, children }: { size: number; box: number; stroke: number; className?: string; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${box} ${box}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

// Navigation: 20 px grid, 1.7 px stroke (tab bar and index rail).
export function TodayIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} box={20} stroke={1.7} className={className}><path d="M4 6h12M4 10h12M4 14h7" /></Svg>;
}

export function PlanIcon({ size = 20, className }: IconProps) {
  return (
    <Svg size={size} box={20} stroke={1.7} className={className}>
      <rect x="3" y="4" width="14" height="13" rx="2" />
      <path d="M3 8h14M7 2.5v3M13 2.5v3" />
    </Svg>
  );
}

export function ReviewIcon({ size = 20, className }: IconProps) {
  return (
    <Svg size={size} box={20} stroke={1.7} className={className}>
      <path d="M10 5.5C8 4 5.5 3.8 3 4.5v11c2.5-.7 5-.5 7 1 2-1.5 4.5-1.7 7-1v-11c-2.5-.7-5-.5-7 1zM10 5.5v11" />
    </Svg>
  );
}

export function MattersIcon({ size = 20, className }: IconProps) {
  return <Svg size={size} box={20} stroke={1.7} className={className}><path d="M5 3h10v14l-5-3.5L5 17z" /></Svg>;
}

export function ProfileIcon({ size = 20, className }: IconProps) {
  return (
    <Svg size={size} box={20} stroke={1.7} className={className}>
      <circle cx="10" cy="7" r="3.2" />
      <path d="M3.5 17c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" />
    </Svg>
  );
}

// Reason glyphs: 16 px grid, 1.6 px stroke. One mark per reason, the same in Log, Replan and Review.
export function TooBigGlyph({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} box={16} stroke={1.6} className={className}>
      <rect x="2" y="4" width="12" height="8" rx="1.5" />
      <path d="M8 4v8" />
    </Svg>
  );
}

export function HardToStartGlyph({ size = 16, className }: IconProps) {
  return <Svg size={size} box={16} stroke={1.6} className={className}><path d="M2 13h4V9h4V5h4" /></Svg>;
}

export function LowEnergyGlyph({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} box={16} stroke={1.6} className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 2.5v11a5.5 5.5 0 0 0 0-11z" fill="currentColor" />
    </Svg>
  );
}

export function CameUpGlyph({ size = 16, className }: IconProps) {
  return <Svg size={size} box={16} stroke={1.6} className={className}><path d="M3 3v4a3 3 0 0 0 3 3h7M10 7l3 3-3 3" /></Svg>;
}

export function RanOutOfTimeGlyph({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} box={16} stroke={1.6} className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3l2 2" />
    </Svg>
  );
}

/** Done rows and kept marks (sage), always next to the word. */
export function TickIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} box={16} stroke={2} className={className}><path d="M3 8.5l3 3 7-7" /></Svg>;
}

/** A dialog's close button: two strokes on the reason glyphs' 16 px grid. The button carries the name "Close". */
export function CloseIcon({ size = 16, className }: IconProps) {
  return <Svg size={size} box={16} stroke={1.7} className={className}><path d="M4 4l8 8M12 4l-8 8" /></Svg>;
}

/** The logo: a rounded sheet with a pencil margin rule and three ink lines. Its colours are fixed. */
export function LogoMark({ size = 28, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" focusable="false" className={className}>
      <rect x="3" y="3" width="22" height="22" rx="4" className="stroke-ink" strokeWidth={2} />
      <path d="M18.5 3v22" className="stroke-pencil" strokeWidth={2} />
      <path d="M7.5 10h6.5M7.5 14h6.5M7.5 18h4" className="stroke-ink" strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

/** A logged reason → its glyph (labels stay in LogDialog's REASON_LABEL). */
export const REASON_GLYPH: Record<MissReason, ComponentType<IconProps>> = {
  TOO_BIG: TooBigGlyph,
  AVOIDED: HardToStartGlyph,
  LOW_ENERGY: LowEnergyGlyph,
  UNEXPECTED: CameUpGlyph,
  RAN_OUT_OF_TIME: RanOutOfTimeGlyph,
};

/** A replan change kind → the glyph of the reason it answers (handoff §4). Other kinds have none. */
export const KIND_GLYPH: Partial<Record<ChangeKind, ComponentType<IconProps>>> = {
  SHORTER_BLOCKS: TooBigGlyph,
  STARTER_ADDED: HardToStartGlyph,
  LIGHTER_DAY: LowEnergyGlyph,
  MOVED: CameUpGlyph,
  MORE_TIME: RanOutOfTimeGlyph,
};
