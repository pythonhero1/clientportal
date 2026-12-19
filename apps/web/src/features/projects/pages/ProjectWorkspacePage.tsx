import { ProjectLinks } from '../../../components/project/ProjectLinks';
import { ProjectUpdates } from '../../../components/project/ProjectUpdates';
import { ProjectSiteHealth } from '../../../components/website/ProjectSiteHealth';
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Tabs } from '../../../components/ui/Tabs';
import { ArrowLeft } from 'lucide-react';
import { fetchProjectWorkspace } from '../../../services/projects-api';

export const ProjectWorkspacePage: React.FC = () => {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const [workspace, setWorkspace] = useState<any>(null);

  useEffect(() => {
    if (projectId) {
      fetchProjectWorkspace(projectId)
        .then((data) => setWorkspace(data))
        .catch((err) => console.warn('Workspace fetch error:', err));
    }
  }, [projectId]);

  const project = workspace?.project;
  const milestones = workspace?.milestones || project?.milestones || [];

  const overviewTab = (
    <div className="space-y-6 text-left">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <span className="text-xs font-semibold text-[var(--muted-text)] uppercase tracking-wider block mb-1">
            Designated Approver
          </span>
          <p className="text-base font-bold text-[var(--text)]">
            {workspace?.isDesignatedApprover ? 'You (Approved Authority)' : 'Stephen Oderinde'}
          </p>
          <span className="text-xs text-[var(--muted-text)]">Project Authority</span>
        </Card>

        <Card>
          <span className="text-xs font-semibold text-[var(--muted-text)] uppercase tracking-wider block mb-1">
            Milestone Progress
          </span>
          <p className="text-base font-bold text-[var(--text)]">
            {milestones.length ? `${milestones.length} Milestones` : 'No Milestones'}
          </p>
          <span className="text-xs text-[var(--muted-text)] font-medium">
            {milestones.length ? 'In Progress' : 'Pending Schedule'}
          </span>
        </Card>

        <Card>
          <span className="text-xs font-semibold text-[var(--muted-text)] uppercase tracking-wider block mb-1">
            Target Completion
          </span>
          <p className="text-base font-bold text-[var(--text)]">
            {project?.dueDate ? new Date(project.dueDate).toLocaleDateString() : 'Target TBD'}
          </p>
          <span className="text-xs text-[var(--muted-text)]">Milestone Delivery</span>
        </Card>
      </div>

      {projectId && <ProjectSiteHealth projectId={projectId} />}
      {projectId && <ProjectUpdates projectId={projectId} />}
      {projectId && <ProjectLinks projectId={projectId} />}
    </div>
  );

  const deliverablesTab = (
    <div className="space-y-4 text-left">
      <div className="p-6 text-center border border-dashed border-[var(--border)] rounded-xl">
        <p className="text-xs text-[var(--muted-text)]">No deliverables submitted for review yet.</p>
        <div className="mt-3">
          <Link to="/files">
            <Button variant="outline" size="sm">
              Open Files & Feedback
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 text-left">
      <div className="flex items-center gap-3">
        <Link to="/projects">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Back
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
              {project?.name || 'Project Workspace'}
            </h1>
            <Badge variant="success" size="sm">{project?.status || 'Active'}</Badge>
          </div>
          <p className="text-xs text-[var(--muted-text)] mt-0.5">Project ID: {projectId}</p>
        </div>
      </div>

      <Tabs
        items={[
          { id: 'overview', label: 'Overview', content: overviewTab },
          { id: 'deliverables', label: 'Deliverables', content: deliverablesTab },
        ]}
      />
    </div>
  );
};