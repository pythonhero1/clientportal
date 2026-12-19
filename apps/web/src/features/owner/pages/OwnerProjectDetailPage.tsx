import { ProjectLinks } from '../../../components/project/ProjectLinks';
import { ProjectUpdates } from '../../../components/project/ProjectUpdates';
import { OwnerProposals } from '../../proposals/components/OwnerProposals';
import React, { useState, useEffect } from 'react';
import {
  fetchProjectWorkspace,
  addOwnerWebsite,
  addOwnerMilestone,
  approveOwnerKickoff,
  updateOwnerProject,
  fetchOnboarding,
  type OnboardingProgress,
} from '../../../services/projects-api';
import {
  Globe,
  Clock,
  ShieldCheck,
  Plus,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Sparkles,
  ListChecks,
  PartyPopper,
} from 'lucide-react';

const pretty = (v?: string) => (v ? v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, ' ') : '');

export const OwnerProjectDetailPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showWebModal, setShowWebModal] = useState(false);
  const [webName, setWebName] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [webEnv, setWebEnv] = useState('STAGING');

  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msDesc, setMsDesc] = useState('');


  const [kickoffNotes] = useState('');
  const [kickoffSubmitting, setKickoffSubmitting] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState<OnboardingProgress | null>(null);

  const pathParts = window.location.pathname.split('/');
  const projectId = pathParts[3] || 'proj_1';

  const loadData = () => {
    fetchProjectWorkspace(projectId)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    if (projectId) fetchOnboarding(projectId).then(setOnboarding).catch(() => setOnboarding(null));
  }, [projectId]);

  const handleAddWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addOwnerWebsite(projectId, { name: webName, url: webUrl, environment: webEnv });
      setShowWebModal(false);
      setWebName('');
      setWebUrl('');
      setActionNotice('Website linked successfully.');
      loadData();
    } catch (err: any) {
      alert(`Add website failed: ${err.message}`);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addOwnerMilestone(projectId, { title: msTitle, description: msDesc });
      setShowMilestoneModal(false);
      setMsTitle('');
      setMsDesc('');
      setActionNotice('Milestone created.');
      loadData();
    } catch (err: any) {
      alert(`Add milestone failed: ${err.message}`);
    }
  };


  const handleKickoffApproval = async () => {
    if (!window.confirm('Confirm kickoff? The project becomes Active and the client is told work has started.')) {
      return;
    }

    setKickoffSubmitting(true);
    try {
      await approveOwnerKickoff(projectId, kickoffNotes || 'Kickoff confirmed by Stephen.');
      setActionNotice('Kickoff confirmed. The project is now active.');
      loadData();
    } catch (err: any) {
      alert(`Kickoff approval failed: ${err.message}`);
    } finally {
      setKickoffSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!window.confirm('Mark this project as complete? The client gets a thank-you message asking for a review and referrals.')) return;
    setKickoffSubmitting(true);
    try {
      await updateOwnerProject(projectId, { status: 'COMPLETED' });
      setActionNotice('Project marked complete. The client has been thanked and asked for a review.');
      loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setKickoffSubmitting(false);
    }
  };

  if (loading || !data) {
    return (
      <div style={pageContainerStyle}>
        <div style={{ padding: '6rem 1rem', textAlign: 'center', color: 'var(--muted-text)' }}>
          Loading admin workspace detail...
        </div>
      </div>
    );
  }

  const { project, websites, milestones } = data;
  const isOnboarding = project.status === 'ONBOARDING';
  const isInProgress = project.status === 'ACTIVE' || project.status === 'IN_REVIEW';

  return (
    <div style={pageContainerStyle}>
      <main style={mainContentStyle}>
        <div style={contentInnerStyle}>
          {/* Breadcrumb */}
          <div style={breadcrumbRowStyle}>
            <a href="/admin/projects" style={breadcrumbLinkStyle}>
              <ArrowLeft size={14} />
              <span>Projects</span>
            </a>
            <span style={{ color: 'var(--muted-text)' }}>/</span>
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{project.name}</span>
          </div>

          {actionNotice && (
            <div style={noticeBannerStyle}>
              <CheckCircle2 size={16} />
              <span>{actionNotice}</span>
            </div>
          )}

          {/* Header Card */}
          <div style={headerCardStyle}>
            <div>
              <div style={tagRowStyle}>
                <span style={badgeStyle}>
                  <ShieldCheck size={12} style={{ marginRight: '4px' }} />
                  PROJECT
                </span>
                <span style={statusBadgeStyle(project.status)}>{pretty(project.status)}</span>
              </div>
              <h1 style={titleStyle}>{project.name}</h1>
              <p style={subtitleStyle}>{project.description || 'No description yet.'}</p>
            </div>

            {/* Header action depends on where the project is */}
            {isOnboarding ? (
              <div style={kickoffBoxStyle}>
                <button
                  onClick={handleKickoffApproval}
                  disabled={kickoffSubmitting}
                  style={kickoffBtnStyle}
                >
                  <Sparkles size={16} />
                  <span>{kickoffSubmitting ? 'Confirming…' : 'Confirm kickoff'}</span>
                </button>
              </div>
            ) : isInProgress ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                <div style={kickoffConfirmedBadgeStyle}>
                  <CheckCircle2 size={16} />
                  <span>Kickoff confirmed</span>
                </div>
                <button onClick={handleComplete} disabled={kickoffSubmitting} style={addSmallBtnStyle}>
                  <PartyPopper size={13} />
                  <span>{kickoffSubmitting ? 'Saving…' : 'Mark project complete'}</span>
                </button>
              </div>
            ) : (
              <div style={kickoffConfirmedBadgeStyle}>
                <CheckCircle2 size={16} />
                <span>{project.status === 'COMPLETED' ? 'Project complete' : pretty(project.status)}</span>
              </div>
            )}
          </div>

          {/* 3-Section Management Grid */}
          <div style={gridStyle}>
            {/* 1. Websites & Environments */}
            <div style={cardStyle}>
              <div style={cardHeaderStyle}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Globe size={18} color="var(--primary-link)" />
                  <h3 style={cardTitleStyle}>Websites ({websites?.length || 0})</h3>
                </div>
                <button onClick={() => setShowWebModal(true)} style={addSmallBtnStyle}>
                  <Plus size={13} />
                  <span>Add URL</span>
                </button>
              </div>

              <div style={{ padding: '1rem' }}>
                {websites && websites.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {websites.map((w: any) => (
                      <div key={w.id} style={listItemStyle}>
                        <div>
                          <strong>{w.name}</strong>
                          <span style={envMiniPill(w.environment)}>{pretty(w.environment)}</span>
                          <a href={w.url} target="_blank" rel="noopener noreferrer" style={urlLinkStyle}>
                            {w.url}
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={emptyTextStyle}>No websites added yet.</p>
                )}
              </div>
            </div>

            {/* 2. Milestones */}
            <div style={cardStyle}>
              <div style={cardHeaderStyle}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={18} color="var(--primary-link)" />
                  <h3 style={cardTitleStyle}>Milestones ({milestones?.length || 0})</h3>
                </div>
                <button onClick={() => setShowMilestoneModal(true)} style={addSmallBtnStyle}>
                  <Plus size={13} />
                  <span>Add Milestone</span>
                </button>
              </div>

              <div style={{ padding: '1rem' }}>
                {milestones && milestones.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {milestones.map((m: any, idx: number) => (
                      <div key={m.id || idx} style={listItemStyle}>
                        <div>
                          <strong>{idx + 1}. {m.title}</strong>
                          <span style={milestoneStatusMiniPill(m.status)}>{pretty(m.status)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={emptyTextStyle}>No milestones yet.</p>
                )}
              </div>
            </div>

            {/* Proposals */}
            <div style={{ gridColumn: '1 / -1' }}>
              <OwnerProposals projectId={projectId} />
            </div>

            {/* Progress updates */}
            <div style={{ gridColumn: '1 / -1' }}>
              <ProjectUpdates projectId={projectId} admin />
            </div>

            {/* 3. Client onboarding */}
            {onboarding && (
              <div style={{ ...cardStyle, gridColumn: '1 / -1' }}>
                <div style={cardHeaderStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ListChecks size={18} color="var(--primary-link)" />
                    <h3 style={cardTitleStyle}>
                      Client onboarding ({onboarding.completedCount}/{onboarding.totalCount})
                    </h3>
                  </div>
                </div>
                <ul className="grid gap-2 p-4 sm:grid-cols-2 sm:grid-rows-4 sm:grid-flow-col">
                  {onboarding.steps.map((step) => (
                    <li key={step.stepKey} className="flex items-center gap-2 text-sm">
                      {step.status === 'COMPLETED' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--success-text)]" />
                      ) : (
                        <Circle className="w-4 h-4 shrink-0 text-[var(--muted-text)] opacity-50" />
                      )}
                      <span className={step.status === 'COMPLETED' ? 'text-[var(--muted-text)]' : 'text-[var(--text)]'}>{step.title}</span>
                      {step.status === 'IN_PROGRESS' && <span className="text-xs text-[var(--warning-text)]">· in progress</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 4. Shared files & links */}
            <div style={{ gridColumn: '1 / -1' }}>
              <ProjectLinks projectId={projectId} admin title="Files & links" description="Links you and the client shared for this project (Google Drive, Dropbox, OneDrive, …)." />
            </div>
          </div>
        </div>
      </main>

      {/* Add Website Modal */}
      {showWebModal && (
        <div style={modalBackdropStyle}>
          <div style={modalCardStyle}>
            <div style={modalHeaderStyle}>
              <h3 style={{ margin: 0, color: 'var(--text)' }}>Add Website URL</h3>
              <button onClick={() => setShowWebModal(false)} style={closeBtnStyle}>&times;</button>
            </div>
            <form onSubmit={handleAddWebsite} style={{ padding: '1.5rem' }}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Environment Name</label>
                <input
                  type="text"
                  required
                  value={webName}
                  onChange={(e) => setWebName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Website URL</label>
                <input
                  type="url"
                  required
                  value={webUrl}
                  onChange={(e) => setWebUrl(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Environment Type</label>
                <select value={webEnv} onChange={(e) => setWebEnv(e.target.value)} style={selectStyle}>
                  <option value="STAGING">STAGING</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                </select>
              </div>
              <div style={modalFooterStyle}>
                <button type="button" onClick={() => setShowWebModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Save Website</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Milestone Modal */}
      {showMilestoneModal && (
        <div style={modalBackdropStyle}>
          <div style={modalCardStyle}>
            <div style={modalHeaderStyle}>
              <h3 style={{ margin: 0, color: 'var(--text)' }}>Add Milestone</h3>
              <button onClick={() => setShowMilestoneModal(false)} style={closeBtnStyle}>&times;</button>
            </div>
            <form onSubmit={handleAddMilestone} style={{ padding: '1.5rem' }}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Milestone Title</label>
                <input
                  type="text"
                  required
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Description</label>
                <textarea
                  rows={3}
                  value={msDesc}
                  onChange={(e) => setMsDesc(e.target.value)}
                  style={textareaStyle}
                />
              </div>
              <div style={modalFooterStyle}>
                <button type="button" onClick={() => setShowMilestoneModal(false)} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Save Milestone</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

const pageContainerStyle: React.CSSProperties = {
  minHeight: '100vh',
  backgroundColor: 'var(--canvas)',
  color: 'var(--text)',
};

const mainContentStyle: React.CSSProperties = {
  padding: '1.5rem 1.5rem 4rem 1.5rem',
};

const contentInnerStyle: React.CSSProperties = {
  maxWidth: '1280px',
  margin: '0 auto',
};

const breadcrumbRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  fontSize: '0.8125rem',
  marginBottom: '1.25rem',
};

const breadcrumbLinkStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  color: 'var(--muted-text)',
  textDecoration: 'none',
};

const noticeBannerStyle: React.CSSProperties = {
  backgroundColor: 'rgba(16, 185, 129, 0.12)',
  border: '1px solid #10B981',
  color: '#10B981',
  padding: '0.75rem 1rem',
  borderRadius: '8px',
  fontSize: '0.875rem',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '1.5rem',
};

const headerCardStyle: React.CSSProperties = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  padding: '2rem',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1.5rem',
  marginBottom: '1.5rem',
};

const tagRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '0.5rem',
};

const badgeStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 700,
  color: '#4F46E5',
  backgroundColor: 'rgba(79, 70, 229, 0.1)',
  padding: '3px 8px',
  borderRadius: '4px',
  display: 'inline-flex',
  alignItems: 'center',
};

const statusBadgeStyle = (status: string): React.CSSProperties => ({
  fontSize: '11px',
  fontWeight: 700,
  color: status === 'ACTIVE' ? '#10B981' : '#F59E0B',
  backgroundColor: status === 'ACTIVE' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
  padding: '2px 8px',
  borderRadius: '4px',
  textTransform: 'uppercase',
});

const titleStyle: React.CSSProperties = {
  fontSize: '1.875rem',
  fontWeight: 700,
  color: 'var(--text)',
  margin: '0.25rem 0',
};

const subtitleStyle: React.CSSProperties = {
  fontSize: '0.9375rem',
  color: 'var(--muted-text)',
  margin: 0,
};

const kickoffBoxStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
};

const kickoffBtnStyle: React.CSSProperties = {
  backgroundImage: 'var(--grad-btn)',
  color: '#FFFFFF',
  border: 'none',
  padding: '0.8rem 1.4rem',
  borderRadius: '999px',
  fontSize: '0.875rem',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
};

const kickoffConfirmedBadgeStyle: React.CSSProperties = {
  backgroundColor: 'rgba(16, 185, 129, 0.15)',
  border: '1px solid #10B981',
  color: '#10B981',
  padding: '0.65rem 1.25rem',
  borderRadius: '8px',
  fontSize: '0.875rem',
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
  gap: '1.5rem',
};

const cardStyle: React.CSSProperties = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  overflow: 'hidden',
};

const cardHeaderStyle: React.CSSProperties = {
  padding: '1.25rem 1.5rem',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const cardTitleStyle: React.CSSProperties = {
  fontSize: '0.9375rem',
  fontWeight: 600,
  color: 'var(--text)',
  margin: 0,
};

const addSmallBtnStyle: React.CSSProperties = {
  backgroundColor: 'var(--surface-raised)',
  color: 'var(--primary-link)',
  border: '1px solid var(--border)',
  padding: '4px 8px',
  borderRadius: '4px',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
};

const listItemStyle: React.CSSProperties = {
  padding: '0.75rem',
  backgroundColor: 'var(--inset-surface)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
};

const envMiniPill = (env: string): React.CSSProperties => ({
  fontSize: '9px',
  fontWeight: 700,
  color: env === 'PRODUCTION' ? '#10B981' : '#3B82F6',
  backgroundColor: env === 'PRODUCTION' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
  padding: '1px 5px',
  borderRadius: '3px',
  marginLeft: '6px',
});

const milestoneStatusMiniPill = (status: string): React.CSSProperties => ({
  fontSize: '9px',
  fontWeight: 700,
  color: status === 'APPROVED' ? '#10B981' : '#F59E0B',
  backgroundColor: status === 'APPROVED' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
  padding: '1px 5px',
  borderRadius: '3px',
  marginLeft: '6px',
});


const urlLinkStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  color: 'var(--primary-link)',
  textDecoration: 'none',
  marginTop: '2px',
};

const emptyTextStyle: React.CSSProperties = {
  fontSize: '0.8125rem',
  color: 'var(--muted-text)',
  margin: 0,
};

const modalBackdropStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: '1rem',
};

const modalCardStyle: React.CSSProperties = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  width: '100%',
  maxWidth: '480px',
  overflow: 'hidden',
};

const modalHeaderStyle: React.CSSProperties = {
  padding: '1.25rem 1.5rem',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'var(--muted-text)',
  fontSize: '20px',
  cursor: 'pointer',
};

const fieldStyle: React.CSSProperties = {
  marginBottom: '1rem',
};

const labelStyle: React.CSSProperties = {
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: 'var(--text)',
  display: 'block',
  marginBottom: '0.35rem',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem',
  backgroundColor: 'var(--inset-surface)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text)',
  fontSize: '0.875rem',
  boxSizing: 'border-box',
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem',
  backgroundColor: 'var(--inset-surface)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text)',
  fontSize: '0.875rem',
  boxSizing: 'border-box',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem',
  backgroundColor: 'var(--inset-surface)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text)',
  fontSize: '0.875rem',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

const modalFooterStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '10px',
  marginTop: '1.5rem',
};

const cancelBtnStyle: React.CSSProperties = {
  backgroundColor: 'transparent',
  border: '1px solid var(--border)',
  color: 'var(--muted-text)',
  padding: '0.6rem 1rem',
  borderRadius: '6px',
  fontSize: '0.875rem',
  cursor: 'pointer',
};

const saveBtnStyle: React.CSSProperties = {
  backgroundColor: 'var(--primary)',
  color: '#FFFFFF',
  border: 'none',
  padding: '0.6rem 1.25rem',
  borderRadius: '6px',
  fontSize: '0.875rem',
  fontWeight: 600,
  cursor: 'pointer',
};
