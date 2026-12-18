import { useUi } from '../i18n/useUi';
import type { ConnectionStatus } from '../types';

const LABEL_KEYS = { 'on-time': 'onTime', delayed: 'delayed', cancelled: 'cancelled' } as const satisfies Record<ConnectionStatus, string>;

const DOT_COLORS: Record<ConnectionStatus, string> = {
  'on-time': 'bg-status-on-time',
  delayed: 'bg-status-delayed',
  cancelled: 'bg-status-cancelled',
};

interface StatusBadgeProps {
  status: ConnectionStatus | null;
  showLabel?: boolean;
}

// Schedule-state dot from the Lacus design system. Renders nothing when there is no
// reliable real-time information, rather than implying "on time".
export function StatusBadge({ status, showLabel = false }: StatusBadgeProps) {
  const { t } = useUi();
  if (!status) return null;
  const label = t[LABEL_KEYS[status]];
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`h-2 w-2 flex-shrink-0 rounded-full ${DOT_COLORS[status]} ${
          status === 'cancelled' ? '' : 'animate-[lacus-status-blink_1.6s_ease-in-out_infinite] motion-reduce:animate-none'
        }`}
      />
      {showLabel ? (
        <span className="font-body text-xs uppercase leading-4 tracking-[0.06em] text-alpine-sky">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}
