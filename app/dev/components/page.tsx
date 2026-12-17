"use client";

import { useState, type RefObject } from "react";
import { 
  Button, 
  Input, 
  Textarea, 
  Select, 
  Checkbox, 
  Card, 
  CardHeader, 
  CardMeta, 
  CardMetaItem, 
  CardActions, 
  CardSection,
  Badge, 
  Tag,
  Table, 
  Thead, 
  Tbody, 
  Tr, 
  Th, 
  Td, 
  TableHeader, 
  TablePagination,
  PageHeader, 
  Breadcrumb, 
  MetadataList, 
  MetadataGroup,
  EmptyState, 
  Skeleton, 
  SkeletonText, 
  SkeletonCard, 
  SkeletonTable,
  SkeletonList,
  SkeletonAvatar,
  SkeletonButton,
  ErrorState,
  Modal, 
  AlertDialog,
  ToastProvider, 
  useToast,
  motion,
  useReducedMotion,
  useReveal,
  usePressFeedback,
  usePauseOffScreen,
} from "@/components/ui";

const componentGroups = [
  {
    name: "Buttons",
    register: "editorial" as const,
    components: [
      { label: "Primary", component: <Button variant="primary">Primary</Button> },
      { label: "Secondary", component: <Button variant="secondary">Secondary</Button> },
      { label: "Outline", component: <Button variant="outline">Outline</Button> },
      { label: "Ghost", component: <Button variant="ghost">Ghost</Button> },
      { label: "Danger", component: <Button variant="danger">Danger</Button> },
      { label: "Success", component: <Button variant="success">Success</Button> },
      { label: "Warning", component: <Button variant="warning">Warning</Button> },
      { label: "Loading", component: <Button variant="primary" isLoading>Loading</Button> },
      { label: "Disabled", component: <Button variant="primary" disabled>Disabled</Button> },
      { label: "Small", component: <Button size="sm">Small</Button> },
      { label: "Large", component: <Button size="lg">Large</Button> },
      { label: "Full Width", component: <Button fullWidth>Full Width</Button> },
    ],
  },
  {
    name: "Form Controls",
    register: "editorial" as const,
    components: [
      { label: "Input", component: <Input label="Email" placeholder="you@example.com" /> },
      { label: "Input with Error", component: <Input label="Email" placeholder="you@example.com" error="Invalid email address" /> },
      { label: "Input with Hint", component: <Input label="Password" type="password" hint="Must be at least 8 characters" /> },
      { label: "Textarea", component: <Textarea label="Description" placeholder="Enter description..." rows={3} /> },
      { label: "Select", component: <Select label="Category" options={[{value:"1",label:"Option 1"},{value:"2",label:"Option 2"}]} placeholder="Select..." /> },
      { label: "Checkbox", component: <Checkbox label="I agree to terms" checked={false} onChange={() => {}} /> },
      { label: "Disabled Input", component: <Input label="Disabled" placeholder="Can't edit" disabled /> },
      { label: "Required Field", component: <Input label="Required" required placeholder="Required field" /> },
    ],
  },
  {
    name: "Badges & Tags",
    register: "editorial" as const,
    components: [
      { label: "Default", component: <Badge variant="default">Default</Badge> },
      { label: "Success", component: <Badge variant="success">Success</Badge> },
      { label: "Warning", component: <Badge variant="warning">Warning</Badge> },
      { label: "Danger", component: <Badge variant="danger">Danger</Badge> },
      { label: "Info", component: <Badge variant="info">Info</Badge> },
      { label: "Access Public", component: <Badge variant="access-public">Public</Badge> },
      { label: "Access Private", component: <Badge variant="access-private">Private</Badge> },
      { label: "Access Restricted", component: <Badge variant="access-restricted">Restricted</Badge> },
      { label: "Pricing Free", component: <Badge variant="pricing-free">Free</Badge> },
      { label: "Pricing Paid", component: <Badge variant="pricing-paid">Paid</Badge> },
      { label: "Pricing Enterprise", component: <Badge variant="pricing-enterprise">Enterprise</Badge> },
      { label: "Status Draft", component: <Badge variant="status-draft">Draft</Badge> },
      { label: "Status Published", component: <Badge variant="status-published">Published</Badge> },
      { label: "Status Archived", component: <Badge variant="status-archived">Archived</Badge> },
      { label: "Status Pending", component: <Badge variant="status-pending">Pending</Badge> },
      { label: "Status Processing", component: <Badge variant="status-processing">Processing</Badge> },
      { label: "Status Completed", component: <Badge variant="status-completed">Completed</Badge> },
      { label: "Status Failed", component: <Badge variant="status-failed">Failed</Badge> },
      { label: "Tag Default", component: <Tag variant="default">Default Tag</Tag> },
      { label: "Tag Outlined", component: <Tag variant="outlined">Outlined</Tag> },
      { label: "Tag Filled", component: <Tag variant="filled">Filled</Tag> },
      { label: "Removable Tag", component: <Tag variant="default" removable onRemove={() => {}}>Removable</Tag> },
    ],
  },
  {
    name: "Cards",
    register: "cartographic" as const,
    components: [
      { 
        label: "Default Card", 
        isCard: true,
        component: (
          <Card className="w-80">
            <CardHeader title="Dataset Title" subtitle="Updated 2 hours ago" />
            <p className="text-sm text-[var(--color-ink)]/70 mt-2">Card description goes here with some content.</p>
            <CardActions>
              <Button variant="secondary" size="sm">View</Button>
              <Button variant="primary" size="sm">Edit</Button>
            </CardActions>
          </Card>
        ) 
      },
      { 
        label: "Elevated Card", 
        isCard: true,
        component: (
          <Card variant="elevated" className="w-80">
            <CardHeader title="Elevated Card" subtitle="With shadow" />
            <p className="text-sm text-[var(--color-ink)]/70 mt-2">Elevated card with shadow instead of border.</p>
          </Card>
        ) 
      },
      { 
        label: "Card with Meta", 
        isCard: true,
        component: (
          <Card className="w-80">
            <CardHeader title="Dataset with Meta" />
            <CardMeta>
              <CardMetaItem label="Size" value="2.4 MB" tabular />
              <CardMetaItem label="Records" value="12,345" tabular />
              <CardMetaItem label="Format" value="GeoJSON" />
              <CardMetaItem label="CRS" value="EPSG:4326" tabular />
            </CardMeta>
          </Card>
        ) 
      },
      { 
        label: "Card Section", 
        isCard: true,
        component: (
          <Card className="w-80">
            <CardHeader title="Collapsible Section" />
            <CardSection title="Advanced Options" defaultOpen>
              <p className="text-sm text-[var(--color-ink)]/70">Content inside collapsible section.</p>
            </CardSection>
          </Card>
        ) 
      },
    ],
  },
  {
    name: "Table",
    register: "cartographic" as const,
    components: [
      { 
        label: "Default Table", 
        component: (
          <div className="w-full">
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th align="center">Status</Th>
                  <Th align="right">Size</Th>
                  <Th align="right">Records</Th>
                </Tr>
              </Thead>
              <Tbody>
                <Tr>
                  <Td>kenya_boundaries.geojson</Td>
                  <Td align="center"><Badge variant="status-published" size="sm">Published</Badge></Td>
                  <Td align="right" tabular>2.4 MB</Td>
                  <Td align="right" tabular>12,345</Td>
                </Tr>
                <Tr>
                  <Td>nairobi_wards.shp</Td>
                  <Td align="center"><Badge variant="status-draft" size="sm">Draft</Badge></Td>
                  <Td align="right" tabular>5.1 MB</Td>
                  <Td align="right" tabular>856</Td>
                </Tr>
                <Tr>
                  <Td>health_facilities.csv</Td>
                  <Td align="center"><Badge variant="status-processing" size="sm">Processing</Badge></Td>
                  <Td align="right" tabular>1.2 MB</Td>
                  <Td align="right" tabular>3,421</Td>
                </Tr>
              </Tbody>
            </Table>
          </div>
        ) 
      },
      { 
        label: "Striped Table", 
        component: (
          <div className="w-full">
            <Table variant="striped">
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Type</Th>
                  <Th align="right">Count</Th>
                </Tr>
              </Thead>
              <Tbody>
                <Tr><Td>Dataset A</Td><Td>Vector</Td><Td align="right" tabular>100</Td></Tr>
                <Tr><Td>Dataset B</Td><Td>Raster</Td><Td align="right" tabular>50</Td></Tr>
                <Tr><Td>Dataset C</Td><Td>Table</Td><Td align="right" tabular>200</Td></Tr>
              </Tbody>
            </Table>
          </div>
        ) 
      },
      { 
        label: "With Pagination", 
        component: (
          <div className="w-full">
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th align="right">Value</Th>
                </Tr>
              </Thead>
              <Tbody>
                {Array.from({ length: 10 }, (_, i) => (
                  <Tr key={i}><Td>Row {i + 1}</Td><Td align="right" tabular>{(i + 1) * 10}</Td></Tr>
                ))}
              </Tbody>
            </Table>
            <TablePagination currentPage={1} totalPages={5} onPageChange={() => {}} />
          </div>
        ) 
      },
    ],
  },
  {
    name: "Page Header",
    register: "editorial" as const,
    components: [
      { 
        label: "Default", 
        component: (
          <PageHeader 
            title="Dashboard" 
            description="Overview of your datasets and activity"
            actions={<Button variant="primary">New Dataset</Button>}
          />
        ) 
      },
      { 
        label: "With Breadcrumb", 
        component: (
          <PageHeader 
            title="Dataset Details"
            breadcrumb={
              <Breadcrumb items={[
                { label: "Home", href: "/" },
                { label: "Datasets", href: "/datasets" },
                { label: "kenya_boundaries", current: true },
              ]} />
            }
          />
        ) 
      },
      { 
        label: "Compact", 
        component: (
          <PageHeader 
            variant="compact"
            title="Settings" 
            description="Manage your account preferences"
          />
        ) 
      },
      { 
        label: "Hero", 
        component: (
          <PageHeader 
            variant="hero"
            title="Welcome to SSIH" 
            description="Spatial data infrastructure for Kenya"
            actions={<Button variant="primary" size="lg">Get Started</Button>}
          />
        ) 
      },
    ],
  },
  {
    name: "Metadata List",
    register: "cartographic" as const,
    components: [
      { 
        label: "Grid Layout", 
        component: (
          <MetadataList 
            items={[
              { label: "Title", value: "Kenya Administrative Boundaries", variant: "default" },
              { label: "Format", value: "GeoJSON", variant: "badge", badgeVariant: "pricing-free" },
              { label: "Size", value: "2.4 MB", variant: "mono" },
              { label: "Records", value: "47", variant: "mono" },
              { label: "CRS", value: "EPSG:4326", variant: "mono" },
              { label: "Updated", value: "2024-01-15", variant: "date" },
              { label: "License", value: "CC-BY-4.0", variant: "link", href: "https://creativecommons.org/licenses/by/4.0/" },
              { label: "Source", value: "KENMAP", variant: "default" },
            ]} 
          />
        ) 
      },
      { 
        label: "List Layout", 
        component: (
          <MetadataList 
            layout="list"
            items={[
              { label: "Title", value: "Kenya Administrative Boundaries" },
              { label: "Format", value: "GeoJSON", variant: "badge", badgeVariant: "pricing-free" },
              { label: "Size", value: "2.4 MB", variant: "mono" },
              { label: "CRS", value: "EPSG:4326", variant: "mono" },
            ]} 
          />
        ) 
      },
      { 
        label: "Inline", 
        component: (
          <MetadataList 
            layout="inline"
            items={[
              { label: "Status", value: "Published", variant: "badge", badgeVariant: "status-published" },
              { label: "Format", value: "GeoJSON", variant: "badge", badgeVariant: "pricing-free" },
              { label: "Size", value: "2.4 MB", variant: "mono" },
            ]} 
          />
        ) 
      },
      { 
        label: "Definition List", 
        component: (
          <MetadataList 
            layout="dl"
            items={[
              { label: "Title", value: "Kenya Administrative Boundaries" },
              { label: "Format", value: "GeoJSON" },
              { label: "Size", value: "2.4 MB", variant: "mono" },
              { label: "Updated", value: "2024-01-15", variant: "date" },
            ]} 
          />
        ) 
      },
      { 
        label: "With Groups", 
        component: (
          <div className="space-y-6">
            <MetadataGroup 
              title="Basic Information"
              items={[
                { label: "Title", value: "Kenya Administrative Boundaries" },
                { label: "Description", value: "Administrative boundaries for all 47 counties" },
                { label: "Format", value: "GeoJSON", variant: "badge", badgeVariant: "pricing-free" },
              ]}
            />
            <MetadataGroup 
              title="Technical Details"
              items={[
                { label: "Size", value: "2.4 MB", variant: "mono" },
                { label: "Records", value: "47", variant: "mono" },
                { label: "CRS", value: "EPSG:4326", variant: "mono" },
                { label: "Bounding Box", value: "33.9, -4.7, 41.9, 5.0", variant: "mono" },
              ]}
            />
          </div>
        ) 
      },
    ],
  },
  {
    name: "Empty States",
    register: "editorial" as const,
    components: [
      { label: "Default", component: <EmptyState variant="default" /> },
      { label: "Search", component: <EmptyState variant="search" /> },
      { label: "Dataset", component: <EmptyState variant="dataset" /> },
      { label: "Requests", component: <EmptyState variant="requests" /> },
      { label: "Messages", component: <EmptyState variant="messages" /> },
      { label: "Alerts", component: <EmptyState variant="alerts" /> },
      { label: "Categories", component: <EmptyState variant="categories" /> },
      { label: "Map", component: <EmptyState variant="map" /> },
      { label: "Data Wanted", component: <EmptyState variant="data-wanted" /> },
      { label: "Conversion", component: <EmptyState variant="conversion" /> },
      { label: "Analytics", component: <EmptyState variant="analytics" /> },
      { label: "No Access", component: <EmptyState variant="no-access" /> },
      { label: "Offline", component: <EmptyState variant="offline" /> },
    ],
  },
  {
    name: "Skeletons",
    register: "cartographic" as const,
    components: [
      { label: "Text (3 lines)", component: <SkeletonText lines={3} className="w-80" /> },
      { label: "Card", component: <SkeletonCard className="w-80" /> },
      { label: "Table (5 rows)", component: <SkeletonTable rows={5} columns={4} className="w-full" /> },
      { label: "List (4 items)", component: <SkeletonList items={4} className="w-80" /> },
      { label: "Avatar", component: <div className="flex gap-4"><SkeletonAvatar size="sm" /><SkeletonAvatar size="md" /><SkeletonAvatar size="lg" /><SkeletonAvatar size="xl" /></div> },
      { label: "Button", component: <div className="flex gap-2"><SkeletonButton size="sm" /><SkeletonButton size="md" /><SkeletonButton size="lg" /></div> },
    ],
  },
  {
    name: "Error States",
    register: "editorial" as const,
    components: [
      { label: "Default", component: <ErrorState variant="default" /> },
      { label: "Not Found (404)", component: <ErrorState variant="not-found" /> },
      { label: "Forbidden (403)", component: <ErrorState variant="forbidden" /> },
      { label: "Server Error (500)", component: <ErrorState variant="server" /> },
      { label: "Network Error", component: <ErrorState variant="network" /> },
      { label: "Validation Error", component: <ErrorState variant="validation" /> },
      { label: "Generic", component: <ErrorState variant="generic" /> },
    ],
  },
  {
    name: "Modals",
    register: "cartographic" as const,
    components: [
      { 
        label: "Default Modal", 
        component: (
          <ModalDemo title="Default Modal" description="This is a standard modal dialog with title and description.">
            <p className="text-sm text-[var(--color-ink)]/70">Modal content goes here. You can put any content inside.</p>
          </ModalDemo>
        ) 
      },
      { 
        label: "Alert Dialog", 
        component: (
          <AlertDialogDemo title="Delete Dataset" description="Are you sure you want to delete this dataset? This action cannot be undone.">
          </AlertDialogDemo>
        ) 
      },
    ],
  },
  {
    name: "Toasts",
    register: "editorial" as const,
    components: [
      { 
        label: "Toast Demo", 
        component: <ToastDemo /> 
      },
    ],
  },
  {
    name: "Motion Primitives",
    register: "cartographic" as const,
    components: [
      { 
        label: "Reveal on Scroll", 
        component: <RevealDemo /> 
      },
      { 
        label: "Press Feedback", 
        component: <PressFeedbackDemo /> 
      },
      { 
        label: "Pause Off Screen", 
        component: <PauseOffScreenDemo /> 
      },
      { 
        label: "Reduced Motion Toggle", 
        isCard: true,
        component: <ReducedMotionDemo /> 
      },
    ],
  },
];

function ModalDemo({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <Button onClick={() => setIsOpen(true)}>Open Modal</Button>
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={title} description={description}>
        {children}
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => setIsOpen(false)}>Confirm</Button>
        </div>
      </Modal>
    </div>
  );
}

function AlertDialogDemo({ title, description }: { title: string; description: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <Button variant="danger" onClick={() => setIsOpen(true)}>Open Alert Dialog</Button>
      <AlertDialog isOpen={isOpen} onClose={() => setIsOpen(false)} onConfirm={() => setIsOpen(false)} title={title} description={description} />
    </div>
  );
}

function ToastDemo() {
  const { addToast } = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => addToast({ title: "Success!", description: "Dataset uploaded successfully", variant: "success" })}>Success Toast</Button>
      <Button onClick={() => addToast({ title: "Warning", description: "Large file detected", variant: "warning" })}>Warning Toast</Button>
      <Button onClick={() => addToast({ title: "Error", description: "Upload failed", variant: "danger" })}>Error Toast</Button>
      <Button onClick={() => addToast({ title: "Info", description: "New version available", variant: "info" })}>Info Toast</Button>
      <Button onClick={() => addToast({ title: "Default", description: "Action completed", variant: "default" })}>Default Toast</Button>
      <Button onClick={() => addToast({ title: "With Action", description: "Dataset published", variant: "success", action: { label: "View", onClick: () => {} } })}>With Action</Button>
    </div>
  );
}

function RevealDemo() {
  const [ref, isVisible] = useReveal();
  const divRef = ref as RefObject<HTMLDivElement>;
  return (
    <div ref={divRef} className={`p-8 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] transition-all duration-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
      <h4 className="font-semibold text-[var(--color-ink)] mb-2">Reveal on Scroll</h4>
      <p className="text-sm text-[var(--color-ink)]/70">Scroll down to reveal this element. It uses IntersectionObserver to animate in when visible.</p>
      <div className="mt-4 text-xs text-[var(--color-ink)]/50">Status: {isVisible ? "Visible" : "Hidden"}</div>
    </div>
  );
}

function PressFeedbackDemo() {
  const press = usePressFeedback();
  return (
    <Button 
      {...press}
      onClick={() => alert("Pressed!")}
      style={{ ...press.style, transition: "transform 50ms ease-out" }}
    >
      Press Me
    </Button>
  );
}

function PauseOffScreenDemo() {
  const [ref, isOnScreen] = usePauseOffScreen();
  const divRef = ref as RefObject<HTMLDivElement>;
  return (
    <div ref={divRef} className="p-8 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] animate-pulse" style={{ animationPlayState: isOnScreen ? "running" : "paused" }}>
      <h4 className="font-semibold text-[var(--color-ink)] mb-2">Pause Off Screen</h4>
      <p className="text-sm text-[var(--color-ink)]/70">This animation pauses when scrolled off-screen. Scroll away and back to see it pause/resume.</p>
      <div className="mt-4 text-xs text-[var(--color-ink)]/50">Status: {isOnScreen ? "On Screen (Animating)" : "Off Screen (Paused)"}</div>
    </div>
  );
}

function ReducedMotionDemo() {
  const prefersReduced = useReducedMotion();
  return (
    <Card className="w-full max-w-md">
      <CardHeader title="Reduced Motion" subtitle="Detects user's prefers-reduced-motion setting" />
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-muted)]/50">
          <span className="text-sm text-[var(--color-ink)]/70">Prefers Reduced Motion</span>
          <Badge variant={prefersReduced ? "success" : "default"}>{prefersReduced ? "Yes" : "No"}</Badge>
        </div>
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-muted)]/50">
          <span className="text-sm text-[var(--color-ink)]/70">Animation Duration</span>
          <span className="text-sm font-mono tabular-nums text-[var(--color-pin)]">{prefersReduced ? "0ms" : "200ms"}</span>
        </div>
        <p className="text-xs text-[var(--color-ink)]/50">Toggle your OS "Reduce Motion" setting to see this change.</p>
      </div>
    </Card>
  );
}

export default function ComponentsGallery() {
  const [activeRegister, setActiveRegister] = useState<"editorial" | "cartographic" | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredGroups = componentGroups.filter(group => {
    if (activeRegister !== "all" && group.register !== activeRegister) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return group.components.some(c => c.label.toLowerCase().includes(query));
    }
    return true;
  });

  return (
    <ToastProvider>
      <div className="min-h-screen bg-[var(--color-background)]">
        <header className="border-b border-[var(--color-border)] bg-[var(--color-background)] sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-4">
              <div>
                <h1 className="text-2xl font-bold text-[var(--color-ink)]">Component Gallery</h1>
                <p className="text-sm text-[var(--color-ink)]/70 mt-1">SSIH Design System — All Components & States</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex gap-1 bg-[var(--color-muted)]/50 rounded-lg p-1" role="group" aria-label="Register filter">
                  {["all", "editorial", "cartographic"].map(reg => (
                    <button
                      key={reg}
                      onClick={() => setActiveRegister(reg as any)}
                      className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                        activeRegister === reg
                          ? "bg-[var(--color-cream)] text-[var(--color-ink)] shadow-sm"
                          : "text-[var(--color-ink)]/70 hover:text-[var(--color-ink)]"
                      }`}
                    >
                      {reg.charAt(0).toUpperCase() + reg.slice(1)}
                    </button>
                  ))}
                </div>
                <Input 
                  placeholder="Search components..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-64"
                  label="Search"
                />
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-6 flex items-center gap-2 text-sm text-[var(--color-ink)]/70">
            <span>Showing</span>
            <Badge variant="info" size="sm">{filteredGroups.reduce((acc, g) => acc + g.components.length, 0)}</Badge>
            <span>components in</span>
            <Badge variant="info" size="sm">{filteredGroups.length}</Badge>
            <span>groups</span>
          </div>

          {filteredGroups.map((group) => (
            <section key={group.name} className="mb-12">
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-xl font-bold text-[var(--color-ink)]">{group.name}</h2>
                <Badge variant={group.register === "editorial" ? "info" : "success"} size="sm">
                  {group.register}
                </Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {group.components.map(({ label, component }) => {
                  const isCard = 'isCard' in component && (component as { isCard?: boolean }).isCard;
                  if (isCard) {
                    return (
                      <div key={label} className="min-h-[80px]">
                        <div className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50 mb-3">{label}</div>
                        <div className="flex items-center justify-center min-h-[80px]">
                          {component}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <Card key={label} padded={true} className="h-full">
                      <div className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50 mb-3">{label}</div>
                      <div className="flex items-center justify-center min-h-[80px]">
                        {component}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}

          {filteredGroups.length === 0 && (
            <EmptyState variant="search" className="py-16" />
          )}
        </main>

        <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-[var(--color-ink)]/70">
            SSIH Design System v2 — Component Gallery
          </div>
        </footer>
      </div>
    </ToastProvider>
  );
}