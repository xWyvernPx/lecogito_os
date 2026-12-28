import React from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw } from 'lucide-react';

export const LAB_THEME = {
  canvas: '#FAF3E9',
  surface: '#FBF7F1',
  recess: '#F2E8DA',
  border: '#D8CBB8',
  ink: '#1D1B18',
  muted: '#5C554C',
  subtle: '#7D7468',
  accent: '#9A3412',
  accentSoft: '#FDECE5',
  sage: '#1E563B',
  sageSoft: '#E1F0E5',
  slate: '#1E4D7B',
  slateSoft: '#E2EEF8',
  amber: '#9A5B06',
  amberSoft: '#FBF0D9',
} as const;

interface LabButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}

export const LabButton: React.FC<LabButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-md border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:translate-y-[1px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
  const sizing = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs';
  const styles =
    variant === 'primary'
      ? 'bg-[#9A3412] text-[#FBF7F1] border-[#7C2D12] hover:bg-[#7C2D12] shadow-[2px_2px_0_0_#1D1B18]'
      : variant === 'danger'
        ? 'bg-[#FDECE5] text-[#9A3412] border-[#9A3412] hover:bg-[#FBD8CA]'
        : variant === 'ghost'
          ? 'bg-transparent text-[#5C554C] border-transparent hover:bg-[#F2E8DA] hover:text-[#1D1B18]'
          : 'bg-[#FBF7F1] text-[#1D1B18] border-[#2D2926] hover:bg-[#F2E8DA] shadow-[1.5px_1.5px_0_0_#1D1B18]';

  return (
    <button
      className={`${base} ${sizing} ${styles} ${className}`}
      style={{ outlineColor: LAB_THEME.accent }}
      {...props}
    >
      {children}
    </button>
  );
};

interface MetricItem {
  label: string;
  value: string | number;
  tone?: 'default' | 'sage' | 'accent' | 'slate' | 'amber';
}

export const MetricStrip: React.FC<{ items: MetricItem[] }> = ({ items }) => {
  const colorMap: Record<NonNullable<MetricItem['tone']>, string> = {
    default: 'text-[#1D1B18]',
    sage: 'text-[#1E563B]',
    accent: 'text-[#9A3412]',
    slate: 'text-[#1E4D7B]',
    amber: 'text-[#9A5B06]',
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-[#D8CBB8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8CBB8] bg-[#FBF7F1]">
      {items.map((item) => (
        <div key={item.label} className="px-3.5 py-2.5">
          <div className="text-[11px] text-[#7D7468] leading-tight">{item.label}</div>
          <div
            className={`text-base font-semibold tabular-nums mt-0.5 leading-tight ${colorMap[item.tone ?? 'default']}`}
            style={{ fontFamily: '"IBM Plex Mono", monospace' }}
          >
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
};

interface PlaybackBarProps {
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  onPlayToggle: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset?: () => void;
  label?: string;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  stepIndex,
  totalSteps,
  isPlaying,
  onPlayToggle,
  onStepBack,
  onStepForward,
  onReset,
  label,
}) => {
  const hasSteps = totalSteps > 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-[#D8CBB8] bg-[#F2E8DA]">
      <div className="flex items-center gap-1.5">
        <LabButton
          size="sm"
          onClick={onStepBack}
          disabled={!hasSteps || stepIndex <= 0}
          aria-label="Step back"
        >
          <SkipBack size={13} />
          Back
        </LabButton>
        <LabButton
          size="sm"
          variant={isPlaying ? 'primary' : 'secondary'}
          onClick={onPlayToggle}
          disabled={!hasSteps}
          aria-label={isPlaying ? 'Pause playback' : 'Play steps'}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          {isPlaying ? 'Pause' : 'Play'}
        </LabButton>
        <LabButton
          size="sm"
          onClick={onStepForward}
          disabled={!hasSteps || stepIndex >= totalSteps - 1}
          aria-label="Step forward"
        >
          Next
          <SkipForward size={13} />
        </LabButton>
        {onReset && (
          <LabButton size="sm" variant="ghost" onClick={onReset} aria-label="Reset simulation">
            <RotateCcw size={13} />
            Reset
          </LabButton>
        )}
      </div>

      <div
        className="text-xs text-[#5C554C] tabular-nums whitespace-nowrap"
        style={{ fontFamily: '"IBM Plex Mono", monospace' }}
      >
        {hasSteps ? (
          <>
            {label ? `${label} · ` : ''}Step {stepIndex + 1} / {totalSteps}
          </>
        ) : (
          label ?? 'Ready'
        )}
      </div>
    </div>
  );
};

interface WorkbenchLayoutProps {
  stage: React.ReactNode;
  deck: React.ReactNode;
  narration?: React.ReactNode;
  narrationTone?: 'default' | 'sage' | 'accent' | 'slate' | 'amber';
  footer?: React.ReactNode;
  metrics?: MetricItem[];
}

export const WorkbenchLayout: React.FC<WorkbenchLayoutProps> = ({
  stage,
  deck,
  narration,
  narrationTone = 'default',
  footer,
  metrics,
}) => {
  const toneClasses: Record<typeof narrationTone, string> = {
    default: 'bg-[#FBF7F1] text-[#1D1B18] border-[#D8CBB8]',
    sage: 'bg-[#E1F0E5] text-[#163F2B] border-[#9EC4AB]',
    accent: 'bg-[#FDECE5] text-[#7C2D12] border-[#E0B09D]',
    slate: 'bg-[#E2EEF8] text-[#163A5E] border-[#A7C4DF]',
    amber: 'bg-[#FBF0D9] text-[#7A4704] border-[#DFC086]',
  };

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-0">
      {/* Left: Interactive Whiteboard Stage (~66%) */}
      <div className="flex-1 min-w-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[#D8CBB8]">
        {metrics && <MetricStrip items={metrics} />}

        {narration && (
          <div className={`px-4 py-2.5 text-xs leading-relaxed border-b ${toneClasses[narrationTone]}`}>
            {narration}
          </div>
        )}

        <div
          className="flex-1 min-h-[290px] overflow-auto p-4 relative"
          style={{
            backgroundColor: LAB_THEME.canvas,
            backgroundImage: 'radial-gradient(#D5C7B3 0.9px, transparent 0.9px)',
            backgroundSize: '18px 18px',
          }}
        >
          {stage}
        </div>

        {footer}
      </div>

      {/* Right: Control & Concept Deck (~34%) */}
      <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 bg-[#FBF7F1] overflow-y-auto flex flex-col divide-y divide-[#D8CBB8]">
        {deck}
      </aside>
    </div>
  );
};

export const DeckSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="p-4 flex flex-col gap-3">
    <h3
      className="text-xs font-semibold text-[#5C554C] tracking-wide"
      style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
    >
      {title}
    </h3>
    {children}
  </section>
);

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
}) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className="inline-flex w-full p-0.5 rounded-md bg-[#F2E8DA] border border-[#D8CBB8]"
  >
    {options.map((opt) => {
      const active = value === opt.value;
      return (
        <button
          key={opt.value}
          role="tab"
          aria-selected={active}
          onClick={() => onChange(opt.value)}
          className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-[#FBF7F1] text-[#1D1B18] shadow-[1px_1px_0_0_#D8CBB8]'
              : 'text-[#5C554C] hover:text-[#1D1B18]'
          }`}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);
