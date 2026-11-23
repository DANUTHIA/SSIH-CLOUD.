"use client";

import { useTranslation } from 'react-i18next';
import { 
  Search, 
  File, 
  Users, 
  MessageSquare, 
  Bell, 
  MapPin, 
  Filter, 
  Plus, 
  ArrowRight,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  FileText,
  Users as UsersIcon,
  Bell as BellIcon,
  MapPin as MapPinIcon,
  Filter as FilterIcon,
  Plus as PlusIcon,
} from 'lucide-react';
import { KenyaMapAnimation } from './KenyaMapAnimation';
import { useReducedMotion } from './motion';

interface EmptyStateAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  icon?: React.ReactNode;
}

interface EmptyStateConfig {
  title: string;
  description: string;
  icon: React.ReactNode;
  defaultAction?: EmptyStateAction;
}

interface EmptyStateProps {
  /** Type of empty state */
  type: 'search' | 'dataset' | 'requests' | 'messages' | 'alerts' | 'reports' | 'categories' | 'map' | 'data-wanted' | 'conversion' | 'analytics' | 'default';
  /** Custom title */
  title?: string;
  /** Custom description */
  description?: string;
  /** Primary action */
  action?: EmptyStateAction;
  /** Secondary action */
  secondaryAction?: EmptyStateAction;
  /** Show Kenya map animation */
  showMap?: boolean;
  /** Custom illustration */
  illustration?: React.ReactNode;
  /** Additional className */
  className?: string;
  /** Show retry button for error states */
  showRetry?: boolean;
  onRetry?: () => void;
}

const emptyStateConfigs: Record<string, EmptyStateConfig> = {
  search: {
    title: 'No results found',
    description: 'Try adjusting your search terms or filters to find what you\'re looking for.',
    icon: <Search width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Clear filters', variant: 'outline', onClick: () => {} },
  },
  dataset: {
    title: 'No datasets yet',
    description: 'Be the first to upload spatial data to this category.',
    icon: <File width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Upload data', variant: 'primary', icon: <Plus width={16} height={16} />, onClick: () => {} },
  },
  requests: {
    title: 'No access requests',
    description: 'When someone requests access to your data, it will appear here.',
    icon: <UsersIcon width={32} height={32} strokeWidth={1.5} />,
  },
  messages: {
    title: 'No messages yet',
    description: 'Start a conversation with a data provider or respond to a request.',
    icon: <MessageSquare width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Browse providers', variant: 'outline', onClick: () => {} },
  },
  alerts: {
    title: 'No saved searches',
    description: 'Save a search to get notified when new matching data is published.',
    icon: <Bell width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Create search', variant: 'primary', onClick: () => {} },
  },
  reports: {
    title: 'No problem reports',
    description: 'Your datasets don\'t have any reported issues.',
    icon: <AlertCircle width={32} height={32} strokeWidth={1.5} />,
  },
  categories: {
    title: 'No data in this category',
    description: 'This category doesn\'t have any datasets yet. You could be the first to contribute!',
    icon: <MapPin width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Post data request', variant: 'outline', icon: <Plus width={16} height={16} />, onClick: () => {} },
  },
  map: {
    title: 'No data in this area',
    description: 'No datasets found within the selected map area. Try zooming out or adjusting your search.',
    icon: <MapPin width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Search all data', variant: 'outline', onClick: () => {} },
  },
  'data-wanted': {
    title: 'No data requests yet',
    description: 'Be the first to post a data need and help providers understand what\'s in demand.',
    icon: <MessageSquare width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Post a data need', variant: 'primary', icon: <Plus width={16} height={16} />, onClick: () => {} },
  },
  conversion: {
    title: 'No conversions yet',
    description: 'Convert datasets to different formats or coordinate systems from the dataset detail page.',
    icon: <RefreshCw width={32} height={32} strokeWidth={1.5} />,
    defaultAction: { label: 'Browse datasets', variant: 'outline', onClick: () => {} },
  },
  analytics: {
    title: 'No analytics data yet',
    description: 'Analytics will appear once your datasets start getting views and requests.',
    icon: <CheckCircle width={32} height={32} strokeWidth={1.5} />,
  },
  default: {
    title: 'Nothing here yet',
    description: 'There\'s no content to display. Try adjusting your filters or check back later.',
    icon: <FileText width={32} height={32} strokeWidth={1.5} />,
  },
} as const;

interface EmptyStateIconProps {
  icon: React.ReactNode;
  className?: string;
}

function EmptyStateIcon({ icon, className = '' }: EmptyStateIconProps) {
  return (
    <div className={`flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 text-slate-400 mx-auto mb-6 ${className}`}>
      {icon}
    </div>
  );
}

function ActionButton({ 
  label, 
  onClick, 
  variant = 'primary', 
  icon,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  icon?: React.ReactNode;
  disabled?: boolean;
}) {
  const variants = {
    primary: 'rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00527c] disabled:opacity-50 disabled:cursor-not-allowed',
    secondary: 'rounded bg-sky-100 px-4 py-2 text-xs font-semibold text-[#006194] hover:bg-sky-200 disabled:opacity-50 disabled:cursor-not-allowed',
    outline: 'rounded border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9] disabled:opacity-50 disabled:cursor-not-allowed',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors ${variants[variant]}`}
    >
      {icon}
      {label}
    </button>
  );
}

export function EmptyState({
  type = 'default',
  title,
  description,
  action,
  secondaryAction,
  showMap = false,
  illustration,
  className = '',
  showRetry = false,
  onRetry,
}: EmptyStateProps) {
  const { t } = useTranslation();
  const prefersReduced = useReducedMotion();
  
  const config = emptyStateConfigs[type];
  
  const finalTitle = title || config.title;
  const finalDescription = description || config.description;
  const finalAction = action || config.defaultAction;

  return (
    <div className={`flex flex-col items-center justify-center p-8 text-center ${className}`}>
      {/* Kenya map animation for relevant empty states */}
      {(showMap || type === 'map' || type === 'categories' || type === 'data-wanted') && (
        <div className="w-64 h-64 mx-auto mb-6">
          <KenyaMapAnimation 
            step={1} 
            totalSteps={1} 
            size={160}
            showLabels={false}
          />
        </div>
      )}

      {/* Custom illustration */}
      {illustration && (
        <div className="mb-6" style={{ opacity: 1, transform: 'translateY(0)' }}>
          {illustration}
        </div>
      )}

      {/* Default icon */}
      {!illustration && !showMap && (
        <div style={{ opacity: 1, transform: 'scale(1)' }}>
          <EmptyStateIcon icon={config.icon} />
        </div>
      )}

      {/* Title */}
      <h3 className="text-lg font-bold text-[#0b1c30] mb-2" style={{ opacity: 1, transform: 'translateY(0)' }}>
        {title || config.title}
      </h3>

      {/* Description */}
      <p className="text-sm text-[#526174] max-w-md mx-auto mb-6" style={{ opacity: 1, transform: 'translateY(0)' }}>
        {description || config.description}
      </p>

      {/* Actions */}
      {(action || secondaryAction) && (
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md" style={{ opacity: 1, transform: 'translateY(0)' }}>
          {action && (
            <ActionButton
              label={action.label}
              onClick={action.onClick}
              variant={action.variant || 'primary'}
              icon={action.icon}
            />
          )}
          {secondaryAction && (
            <ActionButton
              label={secondaryAction.label}
              onClick={secondaryAction.onClick}
              variant="outline"
            />
          )}
        </div>
      )}

      {/* Retry button for error states */}
      {showRetry && onRetry && (
        <button
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded border border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#f1f5f9] transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6"></path><path d="M1 20v-6h6"></path><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"></path></svg>
          {t('Retry') || 'Retry'}
        </button>
      )}
    </div>
  );
}

// Specialized empty states for common use cases
export function EmptySearchResults({ onClearFilters, onNewSearch }: { onClearFilters?: () => void; onNewSearch?: () => void }) {
  return (
    <EmptyState
      type="search"
      action={onNewSearch ? { label: 'New search', onClick: onNewSearch, variant: 'primary' } : undefined}
      secondaryAction={onClearFilters ? { label: 'Clear filters', onClick: onClearFilters, variant: 'outline' } : undefined}
    />
  );
}

export function EmptyDatasetList({ onUpload }: { onUpload?: () => void }) {
  return (
    <EmptyState
      type="dataset"
      action={onUpload ? { label: 'Upload data', onClick: onUpload, variant: 'primary', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg> } : undefined}
    />
  );
}

export function EmptyDataWanted({ onPostNeed }: { onPostNeed?: () => void }) {
  return (
    <EmptyState
      type="data-wanted"
      showMap
      action={onPostNeed ? { label: 'Post a data need', onClick: onPostNeed, variant: 'primary', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg> } : undefined}
    />
  );
}

export function EmptyCategory({ onPostRequest }: { onPostRequest?: () => void }) {
  return (
    <EmptyState
      type="categories"
      showMap
      action={onPostRequest ? { label: 'Request data', onClick: onPostRequest, variant: 'outline', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg> } : undefined}
    />
  );
}

export function EmptyMessages({ onBrowseProviders }: { onBrowseProviders?: () => void }) {
  return (
    <EmptyState
      type="messages"
      action={onBrowseProviders ? { label: 'Browse providers', onClick: onBrowseProviders, variant: 'outline' } : undefined}
    />
  );
}

export function EmptyAlerts({ onCreateSearch }: { onCreateSearch?: () => void }) {
  return (
    <EmptyState
      type="alerts"
      action={onCreateSearch ? { label: 'Create search', onClick: onCreateSearch, variant: 'primary' } : undefined}
    />
  );
}

export function EmptyRequests() {
  return <EmptyState type="requests" />;
}

export function EmptyReports() {
  return <EmptyState type="reports" />;
}

export function EmptyConversion({ onBrowseDatasets }: { onBrowseDatasets?: () => void }) {
  return (
    <EmptyState
      type="conversion"
      action={onBrowseDatasets ? { label: 'Browse datasets', onClick: onBrowseDatasets, variant: 'outline' } : undefined}
    />
  );
}

export function EmptyAnalytics() {
  return <EmptyState type="analytics" />;
}

export function EmptyDefault({ title, description, action }: { title?: string; description?: string; action?: { label: string; onClick: () => void } }) {
  return (
    <EmptyState
      type="default"
      title={title}
      description={description}
      action={action}
    />
  );
}

export { KenyaMapAnimation } from './KenyaMapAnimation';
export { useReducedMotion } from './motion';