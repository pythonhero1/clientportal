import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { WebsiteHealthCard } from './WebsiteHealthCard';
import { type WebsiteHealth, fetchProjectWebsiteHealth } from '../../services/website-health-api';

/** The client's view of their websites' health. Hidden until the project has a website. */
export const ProjectSiteHealth: React.FC<{ projectId: string }> = ({ projectId }) => {
  const [sites, setSites] = useState<WebsiteHealth[]>([]);

  useEffect(() => {
    fetchProjectWebsiteHealth(projectId).then(setSites).catch(() => setSites([]));
  }, [projectId]);

  if (!sites.length) return null;
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)] text-left">
      <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
        <Activity className="w-4.5 h-4.5 text-[var(--primary-link)]" /> Website health
      </h2>
      <p className="text-xs text-[var(--muted-text)] mt-1 mb-4">Stephen monitors your site around the clock: uptime, speed and security certificate.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {sites.map((h) => (
          <WebsiteHealthCard key={h.website.id} health={h} />
        ))}
      </div>
    </section>
  );
};
