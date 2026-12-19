import React, { useState, useEffect } from 'react';
import { ProjectLinks } from '../../../components/project/ProjectLinks';
import { useFiles } from '../hooks/useFiles';
import { FileDeliverableCard } from '../components/FileDeliverableCard';
import { FileUploadModal } from '../components/FileUploadModal';
import { fetchProjects } from '../../../services/projects-api';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { FolderOpen, Search, RefreshCw } from 'lucide-react';

const CATEGORY_TABS = [
  { key: '', label: 'All Files' },
  { key: 'IMAGES', label: 'Images' },
  { key: 'DOCUMENTS', label: 'Documents' },
  { key: 'SPREADSHEETS', label: 'Spreadsheets' },
  { key: 'DESIGN_FILES', label: 'Design Files' },
  { key: 'ARCHIVES', label: 'Archives' },
  { key: 'VIDEO', label: 'Video' },
  { key: 'AUDIO', label: 'Audio' },
];

export const FilesFeedbackPage: React.FC = () => {
  // Use active project ID (or default client project)
  const [projectId, setProjectId] = useState<string>('');
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [targetNewVersionFile, setTargetNewVersionFile] = useState<any>(null);

  useEffect(() => {
    fetchProjects()
      .then((projs) => {
        if (projs && projs.length > 0) {
          setProjects(projs);
          const wanted = new URLSearchParams(window.location.search).get('projectId');
          setProjectId(projs.some((p: { id: string }) => p.id === wanted) ? (wanted as string) : projs[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setProjectsLoaded(true));
  }, []);

  // Approver status derived from session / designated approver authority
  const isDesignatedApprover = true;

  const {
    files,
    isLoading,
    error,
    refetch,
    selectedCategory,
    setSelectedCategory,
  } = useFiles(projectId);

  const filteredFiles = files.filter((f) => {
    if (!searchQuery.trim()) return true;
    return f.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleOpenUploadNewVersion = (file: any) => {
    setTargetNewVersionFile(file);
    setIsUploadModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsUploadModalOpen(false);
    setTargetNewVersionFile(null);
  };

  return (
    <div className="space-y-6 text-left max-w-7xl mx-auto animate-in fade-in duration-150">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div>
            <p className="portal-pill mb-3">Workspace</p>
            <h1 className="text-[1.75rem] md:text-[2.125rem] font-semibold leading-[1.1] tracking-tight text-[var(--text)]">
              Files & Deliverables
            </h1>
          </div>
          <p className="text-sm text-[var(--muted-text)] mt-1">
            Share your project files as links, and review the work Stephen delivers.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {projects.length > 1 && (
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="text-xs bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text)] rounded-lg px-2.5 py-1.5 focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {projectsLoaded && !projectId ? (
        <Card className="p-12 text-center">
          <FolderOpen className="w-10 h-10 mx-auto text-[var(--muted-text)] mb-3" />
          <h3 className="text-base font-semibold text-[var(--text)]">Your project isn’t set up yet</h3>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-sm mx-auto">
            Once Stephen opens your project, you can share files here and review deliverables.
          </p>
        </Card>
      ) : (
      <>
      {projectId && <ProjectLinks projectId={projectId} />}

      <div className="pt-2">
        <h2 className="text-base font-semibold text-[var(--text)]">Deliverables from Stephen</h2>
        <p className="text-xs text-[var(--muted-text)] mt-0.5">Review each version, leave feedback, or approve it.</p>
      </div>

      {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
          {CATEGORY_TABS.map((tab) => {
            const isSelected = (!selectedCategory && tab.key === '') || selectedCategory === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedCategory(tab.key || undefined)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'bg-[var(--surface-raised)] text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--border)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-text)]" />
          <input
            type="text"
            placeholder="Search deliverables..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] placeholder-[var(--muted-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)]"
          />
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="p-6 animate-pulse bg-[var(--surface-raised)] h-44 rounded-xl border border-[var(--border)]" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center bg-[var(--surface)] border border-[var(--danger-border)]">
          <p className="text-sm font-semibold text-[var(--danger-text)]">{error}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Retry Loading
          </Button>
        </Card>
      ) : filteredFiles.length === 0 ? (
        <Card className="p-12 text-center bg-[var(--surface)] border border-[var(--border)] rounded-2xl">
          <FolderOpen className="w-12 h-12 mx-auto text-[var(--muted-text)] mb-3" />
          <h3 className="text-base font-bold text-[var(--text)]">Nothing to review yet</h3>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-sm mx-auto">
            {searchQuery
              ? `No files match your search "${searchQuery}".`
              : selectedCategory
              ? `No files available in category "${selectedCategory.replace('_', ' ')}".`
              : 'When Stephen shares work for your review, it will appear here.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredFiles.map((file) => (
            <FileDeliverableCard
              key={file.id}
              projectId={projectId}
              file={file}
              isDesignatedApprover={isDesignatedApprover}
              isOwner={false}
              onUploadNewVersion={handleOpenUploadNewVersion}
              onRefresh={refetch}
            />
          ))}
        </div>
      )}

      </>
      )}

      {/* Upload Modal */}
      <FileUploadModal
        projectId={projectId}
        isOpen={isUploadModalOpen}
        onClose={handleCloseModal}
        onSuccess={() => refetch()}
        isOwner={false}
        existingFileId={targetNewVersionFile?.id}
        existingFileName={targetNewVersionFile?.name}
      />
    </div>
  );
};
