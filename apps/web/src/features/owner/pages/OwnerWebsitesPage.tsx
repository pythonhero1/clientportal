import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { WebsiteHealthCard } from '../../../components/website/WebsiteHealthCard';
import { type WebsiteHealth, checkWebsiteNow, fetchAllWebsiteHealth, healthTone } from '../../../services/website-health-api';

export const OwnerWebsitesPage: React.FC = () => {
  const [sites, setSites] = useState<WebsiteHealth[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);

  useEffect(() => {
    fetchAllWebsiteHealth()
      .then(setSites)
      .catch((e) => {
        setSites([]);
        setError(e.message);
      });
  }, []);

  const check = async (h: WebsiteHealth) => {
    setChecking(h.website.id);
    try {
      const fresh = await checkWebsiteNow(h.website.projectId, h.website.id);
      setSites((list) => list?.map((s) => (s.website.id === h.website.id ? { ...fresh, website: { ...fresh.website, project: h.website.project } } : s)) ?? null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setChecking(null);
    }
  };

  const order = { bad: 0, warn: 1, unknown: 2, good: 3 } as const;
  const sorted = [...(sites ?? [])].sort((a, b) => order[healthTone(a)] - order[healthTone(b)]);
  const count = (t: keyof typeof order) => sorted.filter((s) => healthTone(s) === t).length;

  return (
    <div className="space-y-6 text-left">
      <div>
        <p className="portal-pill mb-3">Website care</p>
        <h1 className="text-[1.75rem] md:text-[2.125rem] font-semibold leading-[1.1] tracking-tight text-[var(--text)]">Client websites</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          Uptime, response time, SSL expiry and Google speed scores. Checked automatically every six hours; you get a notification if a site goes down or its certificate is about to expire.
        </p>
      </div>

      {sites && sites.length > 0 && (
        <div className="grid grid-cols-3 gap-3 max-w-xl">
          {([['bad', 'Down'], ['warn', 'Need attention'], ['good', 'Healthy']] as const).map(([t, label]) => (
            <Card key={t} className="p-4">
              <p className="text-2xl font-semibold text-[var(--text)] tabular-nums">{count(t)}</p>
              <p className="text-xs text-[var(--muted-text)]">{label}</p>
            </Card>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-[var(--danger-text)]">{error}</p>}

      {sites === null ? (
        <div className="py-16 flex justify-center text-[var(--muted-text)]"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : sites.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-semibold text-[var(--text)]">No websites yet</p>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Add a website on a <Link to="/admin/projects" className="text-[var(--primary-link)] underline">project</Link> and it will be monitored here.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {sorted.map((h) => (
            <WebsiteHealthCard key={h.website.id} health={h} showProject onCheck={() => check(h)} checking={checking === h.website.id} />
          ))}
        </div>
      )}
    </div>
  );
};
