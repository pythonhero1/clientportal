import React, { useEffect, useState } from 'react';
import { fetchPushPublicKey } from '../../../services/notifications-api';
import { Button } from '../../../components/ui/Button';
import { BellRing, BellOff, Smartphone } from 'lucide-react';
import { useWebPush } from '../hooks/useWebPush';

export const PushBanner: React.FC = () => {
  const { isSupported, permission, isSubscribed, isLoading, error, subscribe, unsubscribe } = useWebPush();
  // Only offer alerts when the server has push keys configured; otherwise the button can't work.
  const [serverReady, setServerReady] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isSupported) return;
    fetchPushPublicKey()
      .then((key) => setServerReady(!!key))
      .catch(() => setServerReady(false));
  }, [isSupported]);

  if (!isSupported || serverReady === false) return null;
  if (serverReady === null && !isSubscribed) return null;

  if (permission === 'denied') {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-left">
        <BellOff className="w-4 h-4 text-[var(--warning-text)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--muted-text)]">
          <span className="font-semibold text-[var(--text)]">Browser alerts are blocked.</span> Allow notifications for this
          site in your browser settings to get alerts here.
        </p>
      </div>
    );
  }

  if (isSubscribed) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] px-4 py-2.5">
        <span className="flex items-center gap-2 text-xs text-[var(--text)]">
          <BellRing className="w-4 h-4 text-[var(--success-text)] shrink-0" />
          Browser alerts are on for this device.
        </span>
        <Button variant="ghost" size="sm" onClick={unsubscribe} isLoading={isLoading} className="text-xs">
          Turn off
        </Button>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 shadow-[var(--card-shadow)]">
      <div className="portal-aurora pointer-events-none absolute inset-0 opacity-80" aria-hidden="true" />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
        <div className="flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-[image:var(--grad-btn)] text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-12px_rgb(37_86_204/70%)]">
            <Smartphone className="w-5 h-5" />
          </span>
          <div>
            <h4 className="text-sm font-semibold text-[var(--text)]">Enable Instant Push Notifications</h4>
            <p className="text-xs text-[var(--muted-text)] mt-0.5 max-w-md">
              Get an alert the moment a new message, file or invoice arrives, even when the portal isn’t open.
            </p>
            {error && <p className="text-xs text-[var(--danger-text)] mt-1">{error}</p>}
          </div>
        </div>
        <Button size="sm" onClick={subscribe} isLoading={isLoading} leftIcon={<BellRing className="w-4 h-4" />} className="shrink-0 self-start sm:self-auto">
          Turn on alerts
        </Button>
      </div>
    </div>
  );
};
