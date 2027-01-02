// A redirect away from an address that leads nowhere (an unknown lake, pier, route or trip): sends
// `page_not_found` first, then the target page sends its own `page_view`. The address itself is never
// a view.
import { useEffect } from 'react';
import { Navigate } from 'react-router';
import type { EventMap } from './events';
import { track } from './track';

export function TrackedNavigate({ to, reason, requested }: { to: string; reason: EventMap['page_not_found']['redirect_reason']; requested?: EventMap['page_not_found']['requested_page_type'] }) {
  useEffect(() => {
    track('page_not_found', { redirect_reason: reason, requested_page_type: requested });
  }, [reason, requested]);
  return <Navigate to={to} replace />;
}
