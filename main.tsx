import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleEllipsis,
  Clock3,
  CloudUpload,
  Database,
  FileCheck2,
  FileText,
  FolderArchive,
  Home,
  Link2,
  LoaderCircle,
  Menu,
  PackageCheck,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Signature,
  SlidersHorizontal,
  Sparkles,
  Truck,
  Upload,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { api } from "./lib/api";
import "./styles.css";

type View = "overview" | "drivers" | "packets" | "integrations" | "settings";
type PacketStatus = "waiting" | "review" | "ready" | "attention" | "processing" | "completed";
type DocumentState = "complete" | "missing" | "review";
type BackendMode = "checking" | "online" | "static";

interface DriverDocument {
  id: string;
  name: string;
  category: "DQ file" | "Investigation" | "Drug & alcohol" | "Company";
  state: DocumentState;
  retention: string;
}

interface DriverPacket {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  state: string;
  driverType: string;
  status: PacketStatus;
  updated: string;
  documents: DriverDocument[];
}

const requiredDocuments: Omit<DriverDocument, "id" | "state">[] = [
  { name: "Signed driver application", category: "DQ file", retention: "Employment + 3 years" },
  { name: "Initial MVR inquiry", category: "DQ file", retention: "Employment + 3 years" },
  { name: "Road test or CDL equivalent", category: "DQ file", retention: "Employment + 3 years" },
  { name: "Medical status / CDLIS MVR", category: "DQ file", retention: "3 years from execution" },
  { name: "Safety performance history", category: "Investigation", retention: "Employment + 3 years" },
  { name: "Clearinghouse query evidence", category: "Drug & alcohol", retention: "Per applicable rule" },
  { name: "Pre-employment drug result", category: "Drug & alcohol", retention: "Restricted record" },
  { name: "Company agreement", category: "Company", retention: "Company policy" },
];

const makeDocuments = (complete: number, review = 0): DriverDocument[] =>
  requiredDocuments.map((document, index) => ({
    ...document,
    id: `doc-${index}-${Math.random().toString(36).slice(2, 7)}`,
    state: index < complete ? "complete" : index < complete + review ? "review" : "missing",
  }));

const initialPackets: DriverPacket[] = [
  {
    id: "pkt-1008",
    name: "Maya Patel",
    initials: "MP",
    email: "maya.patel@example.com",
    phone: "(614) 555-0184",
    state: "OH",
    driverType: "Company driver",
    status: "waiting",
    updated: "12 min ago",
    documents: makeDocuments(5),
  },
  {
    id: "pkt-1007",
    name: "Jordan Lee",
    initials: "JL",
    email: "jordan.lee@example.com",
    phone: "(513) 555-0107",
    state: "KY",
    driverType: "Owner-operator",
    status: "ready",
    updated: "28 min ago",
    documents: makeDocuments(8),
  },
  {
    id: "pkt-1006",
    name: "Elena Martinez",
    initials: "EM",
    email: "elena.martinez@example.com",
    phone: "(317) 555-0139",
    state: "IN",
    driverType: "Company driver",
    status: "attention",
    updated: "1 hr ago",
    documents: makeDocuments(3, 1),
  },
  {
    id: "pkt-1005",
    name: "Marcus Thompson",
    initials: "MT",
    email: "marcus.thompson@example.com",
    phone: "(312) 555-0156",
    state: "IL",
    driverType: "Owner-operator",
    status: "review",
    updated: "2 hr ago",
    documents: makeDocuments(6, 2),
  },
  {
    id: "pkt-1004",
    name: "Priya Shah",
    initials: "PS",
    email: "priya.shah@example.com",
    phone: "(216) 555-0172",
    state: "OH",
    driverType: "Company driver",
    status: "processing",
    updated: "3 hr ago",
    documents: makeDocuments(8),
  },
];

const navItems: { id: View; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "drivers", label: "Drivers", icon: UsersRound },
  { id: "packets", label: "Packets", icon: FolderArchive },
  { id: "integrations", label: "Integrations", icon: Link2 },
  { id: "settings", label: "Settings", icon: Settings },
];

const statusLabels: Record<PacketStatus, string> = {
  waiting: "Waiting on driver",
  review: "Compliance review",
  ready: "Ready to execute",
  attention: "Needs attention",
  processing: "Processing",
  completed: "Completed",
};

const packetStorageKey = "driver-compliance-demo-packets-v1";

function loadPackets() {
  try {
    const saved = window.localStorage.getItem(packetStorageKey);
    if (!saved) return initialPackets;
    const parsed = JSON.parse(saved) as DriverPacket[];
    return Array.isArray(parsed) && parsed.length ? parsed : initialPackets;
  } catch {
    return initialPackets;
  }
}

function App() {
  const [view, setView] = useState<View>("overview");
  const [packets, setPackets] = useState<DriverPacket[]>(loadPackets);
  const [selectedPacketId, setSelectedPacketId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | PacketStatus>("all");
  const [search, setSearch] = useState("");
  const [newPacketOpen, setNewPacketOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [automationEnabled, setAutomationEnabled] = useState(true);
  const [backendMode, setBackendMode] = useState<BackendMode>("checking");
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.health().then(() => setBackendMode("online")).catch(() => setBackendMode("static"));
  }, []);

  useEffect(() => {
    window.localStorage.setItem(packetStorageKey, JSON.stringify(packets));
  }, [packets]);

  const backendOnline = backendMode === "online";

  const selectedPacket = packets.find((packet) => packet.id === selectedPacketId) ?? null;
  const readyCount = packets.filter((packet) => packet.status === "ready").length;
  const waitingCount = packets.filter((packet) => packet.status === "waiting").length;
  const attentionCount = packets.filter((packet) => packet.status === "attention").length;

  const filteredPackets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return packets.filter((packet) => {
      const matchesFilter = filter === "all" || packet.status === filter;
      const matchesSearch = !term || [packet.name, packet.email, packet.id].some((value) => value.toLowerCase().includes(term));
      return matchesFilter && matchesSearch;
    });
  }, [filter, packets, search]);

  const announce = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3300);
  };

  const navigate = (nextView: View) => {
    setView(nextView);
    setMobileNavOpen(false);
  };

  const executePacket = async (packet: DriverPacket) => {
    const incomplete = packet.documents.some((document) => document.state !== "complete");
    if (incomplete) {
      announce("Automation stopped: missing or unapproved records must be resolved first.");
      return;
    }

    setPackets((current) => current.map((item) => item.id === packet.id ? { ...item, status: "processing", updated: "Just now" } : item));
    announce("Rule checks passed. Running the mock execution workflow.");

    try {
      if (backendOnline) {
        await api.executePacket(packet.id, { email: packet.email, documents: packet.documents.map(({ name, state }) => ({ name, state })) });
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 700));
      }
      setPackets((current) => current.map((item) => item.id === packet.id ? { ...item, status: "completed", updated: "Just now" } : item));
      announce(backendOnline
        ? "Backend workflow completed. Mock DocuSign and DataTruck events were recorded."
        : "Local demo completed. No document or signature was sent outside this browser.");
    } catch (error) {
      setPackets((current) => current.map((item) => item.id === packet.id ? { ...item, status: "attention", updated: "Just now" } : item));
      announce(error instanceof Error ? error.message : "Backend workflow failed.");
    }
  };

  const uploadExtraDocument = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedPacket) return;
    const newDocument: DriverDocument = {
      id: `extra-${Date.now()}`,
      name: file.name,
      category: "Company",
      state: "review",
      retention: "Set during review",
    };
    setPackets((current) => current.map((packet) => packet.id === selectedPacket.id
      ? { ...packet, status: "review", documents: [...packet.documents, newDocument], updated: "Just now" }
      : packet));
    announce(`${file.name} added to the review queue.`);
    if (backendOnline) {
      void api.addDocument(selectedPacket.id, { filename: file.name, category: "Company" }).catch(() => announce("Document is visible locally, but the backend could not record it."));
    }
    event.target.value = "";
  };

  const testProvider = (provider: string) => {
    setTestingProvider(provider);
    if (!backendOnline) {
      window.setTimeout(() => {
        setTestingProvider(null);
        announce(`${provider} mock connector is ready. Static demo mode sends no live data.`);
      }, 500);
      return;
    }
    api.testIntegration(provider).then(() => {
      setTestingProvider(null);
      announce(`${provider} backend adapter responded normally.`);
    }).catch(() => {
      setTestingProvider(null);
      announce(`${provider} backend adapter is unavailable.`);
    });
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><ShieldCheck size={20} /></div>
          <div><strong>Driver Compliance</strong><span>Automation workspace</span></div>
        </div>
        <button className="sidebar-close mobile-only" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation"><X size={19} /></button>
        <nav aria-label="Primary navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} className={view === id ? "nav-item active" : "nav-item"} onClick={() => navigate(id)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="system-state"><span className="live-dot" />Mock system operational</div>
          <div className="user-chip" aria-label="Signed in demo administrator">
            <span className="avatar small">OC</span>
            <span><strong>Olivia Chen</strong><small>Compliance admin</small></span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-button mobile-only" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="context-label"><span className={backendMode === "online" ? "status-orb online" : backendMode === "static" ? "status-orb demo" : "status-orb"} />{backendMode === "online" ? "Backend ready · mock providers" : backendMode === "static" ? "Static demo · local controls active" : "Checking backend connection"}</div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications" onClick={() => announce("No new compliance notifications in this demo.")}><Bell size={19} /><span className="notification-dot" /></button>
            <button className="primary-button compact" onClick={() => setNewPacketOpen(true)}><Plus size={17} />New driver packet</button>
          </div>
        </header>

        {view === "overview" && (
          <Overview
            packets={packets}
            filteredPackets={filteredPackets.slice(0, 5)}
            filter={filter}
            setFilter={setFilter}
            setSelectedPacketId={setSelectedPacketId}
            setView={setView}
            waitingCount={waitingCount}
            readyCount={readyCount}
            attentionCount={attentionCount}
            testProvider={testProvider}
            testingProvider={testingProvider}
          />
        )}
        {view === "drivers" && <DriversView packets={packets} setSelectedPacketId={setSelectedPacketId} />}
        {view === "packets" && (
          <PacketsView
            packets={filteredPackets}
            filter={filter}
            setFilter={setFilter}
            search={search}
            setSearch={setSearch}
            setSelectedPacketId={setSelectedPacketId}
          />
        )}
        {view === "integrations" && <IntegrationsView testProvider={testProvider} testingProvider={testingProvider} />}
        {view === "settings" && (
          <SettingsView automationEnabled={automationEnabled} setAutomationEnabled={setAutomationEnabled} announce={announce} />
        )}
      </main>

      {selectedPacket && (
        <PacketDrawer
          packet={selectedPacket}
          onClose={() => setSelectedPacketId(null)}
          onExecute={() => executePacket(selectedPacket)}
          onUpload={() => uploadRef.current?.click()}
        />
      )}
      <input ref={uploadRef} className="visually-hidden" type="file" accept="application/pdf,image/*" onChange={uploadExtraDocument} />
      {newPacketOpen && <NewPacketModal onClose={() => setNewPacketOpen(false)} onCreate={(packet) => {
        setPackets((current) => [packet, ...current]);
        if (backendOnline) {
          void api.createPacket({ id: packet.id, name: packet.name, email: packet.email }).catch(() => announce("Packet is visible locally, but the backend could not record it."));
        }
        setNewPacketOpen(false);
        announce("New packet created in mock mode.");
      }} />}
      {toast && <div className="toast" role="status"><CheckCircle2 size={18} />{toast}</div>}
      {mobileNavOpen && <button className="scrim mobile-only" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation overlay" />}
    </div>
  );
}

function PageIntro({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <section className="page-intro">
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
      {action}
    </section>
  );
}

function Overview({
  packets, filteredPackets, filter, setFilter, setSelectedPacketId, setView,
  waitingCount, readyCount, attentionCount, testProvider, testingProvider,
}: {
  packets: DriverPacket[];
  filteredPackets: DriverPacket[];
  filter: "all" | PacketStatus;
  setFilter: (filter: "all" | PacketStatus) => void;
  setSelectedPacketId: (id: string) => void;
  setView: (view: View) => void;
  waitingCount: number;
  readyCount: number;
  attentionCount: number;
  testProvider: (provider: string) => void;
  testingProvider: string | null;
}) {
  const metrics: Array<{ label: string; value: number; detail: string; icon: React.ComponentType<{ size?: number }>; tone: string; filter: "all" | PacketStatus }> = [
    { label: "Packets this month", value: 247, detail: "12% from last month", icon: FileText, tone: "green", filter: "all" },
    { label: "Waiting on driver", value: waitingCount + 37, detail: "8 more than last month", icon: Clock3, tone: "slate", filter: "waiting" },
    { label: "Ready to execute", value: readyCount + 11, detail: "All checks passed", icon: BadgeCheck, tone: "green", filter: "ready" },
    { label: "Need attention", value: attentionCount + 5, detail: "Missing or expired", icon: AlertTriangle, tone: "amber", filter: "attention" },
  ];
  return (
    <div className="page overview-page">
      <PageIntro eyebrow="Operations overview" title="Driver Compliance Automation" description="Monitor every packet from intake to execution." />
      <section className="metric-grid">
        {metrics.map(({ label, value, detail, icon: Icon, tone, filter: metricFilter }) => (
          <button className={`metric-card ${tone}`} key={label} onClick={() => { setFilter(metricFilter); setView("packets"); }} aria-label={`Open ${label.toLowerCase()} packets`}>
            <div className="metric-icon"><Icon size={20} /></div>
            <strong>{value}</strong><span>{label}</span><small>{detail}</small>
          </button>
        ))}
      </section>
      <section className="dashboard-grid">
        <div className="panel queue-panel">
          <div className="panel-heading"><div><h2>Processing queue</h2><span>{packets.length} active demo packets</span></div><button className="text-button" onClick={() => setView("packets")}>View all <ArrowRight size={15} /></button></div>
          <QueueFilters filter={filter} setFilter={setFilter} />
          <PacketTable packets={filteredPackets} onSelect={setSelectedPacketId} />
        </div>
        <div className="side-stack">
          <div className="panel integration-panel">
            <div className="panel-heading"><div><h2>Integrations</h2><span>Safe mock adapters</span></div></div>
            <IntegrationRow icon={Signature} name="DocuSign Demo" detail="Connected in mock mode" onTest={() => testProvider("DocuSign")} testing={testingProvider === "DocuSign"} />
            <IntegrationRow icon={Truck} name="DataTruck Mock" detail="No live documents sent" onTest={() => testProvider("DataTruck")} testing={testingProvider === "DataTruck"} />
            <button className="text-button manage-button" onClick={() => setView("integrations")}>Manage integrations <ChevronRight size={15} /></button>
          </div>
          <button className="panel automation-card" onClick={() => setView("settings")}>
            <div className="automation-icon"><Sparkles size={20} /></div>
            <div><span className="eyebrow">Automation health</span><h3>Rules are protecting every execution.</h3><p>Incomplete packets are blocked before company execution.</p></div>
          </button>
        </div>
      </section>
    </div>
  );
}

function QueueFilters({ filter, setFilter }: { filter: "all" | PacketStatus; setFilter: (filter: "all" | PacketStatus) => void }) {
  const options: { id: "all" | PacketStatus; label: string }[] = [
    { id: "all", label: "All" }, { id: "waiting", label: "Waiting" }, { id: "ready", label: "Ready" }, { id: "attention", label: "Attention" },
  ];
  return <div className="segmented-control" aria-label="Filter packets">{options.map((option) => <button key={option.id} className={filter === option.id ? "selected" : ""} onClick={() => setFilter(option.id)}>{option.label}</button>)}</div>;
}

function PacketTable({ packets, onSelect }: { packets: DriverPacket[]; onSelect: (id: string) => void }) {
  if (!packets.length) return <div className="empty-state"><Search size={28} /><h3>No packets found</h3><p>Try a different status or search term.</p></div>;
  return (
    <div className="packet-table" role="table" aria-label="Driver packet queue">
      <div className="packet-row table-header" role="row"><span>Driver</span><span>Status</span><span>Documents</span><span>Last activity</span><span /></div>
      {packets.map((packet) => {
        const complete = packet.documents.filter((document) => document.state === "complete").length;
        const progress = Math.round((complete / packet.documents.length) * 100);
        return (
          <button className="packet-row" key={packet.id} onClick={() => onSelect(packet.id)} role="row">
            <span className="driver-cell"><span className="avatar">{packet.initials}</span><span><strong>{packet.name}</strong><small>{packet.driverType}</small></span></span>
            <span><StatusPill status={packet.status} /></span>
            <span className="document-progress"><span>{complete} of {packet.documents.length}</span><i><b style={{ width: `${progress}%` }} /></i></span>
            <span className="muted">{packet.updated}</span>
            <span className="row-action"><CircleEllipsis size={18} /></span>
          </button>
        );
      })}
    </div>
  );
}

function StatusPill({ status }: { status: PacketStatus }) {
  return <span className={`status-pill status-${status}`}>{status === "processing" && <LoaderCircle size={13} className="spin" />}{statusLabels[status]}</span>;
}

function IntegrationRow({ icon: Icon, name, detail, onTest, testing }: { icon: React.ComponentType<{ size?: number }>; name: string; detail: string; onTest: () => void; testing: boolean }) {
  return (
    <button className="integration-row" onClick={onTest}>
      <span className="integration-icon"><Icon size={20} /></span><span><strong>{name}</strong><small><i className="live-dot" />{detail}</small></span>
      {testing ? <LoaderCircle size={17} className="spin" /> : <ChevronRight size={17} />}
    </button>
  );
}

function DriversView({ packets, setSelectedPacketId }: { packets: DriverPacket[]; setSelectedPacketId: (id: string) => void }) {
  return (
    <div className="page">
      <PageIntro eyebrow="Driver records" title="Drivers" description="One operational view of packet readiness and record health." />
      <section className="driver-card-grid">
        {packets.map((packet) => {
          const complete = packet.documents.filter((document) => document.state === "complete").length;
          return (
            <button className="driver-card" key={packet.id} onClick={() => setSelectedPacketId(packet.id)}>
              <div className="driver-card-top"><span className="avatar large">{packet.initials}</span><StatusPill status={packet.status} /></div>
              <h3>{packet.name}</h3><p>{packet.email}</p>
              <div className="driver-meta"><span>{packet.state}</span><span>{packet.driverType}</span></div>
              <div className="completion-line"><span>Record completeness</span><strong>{complete}/{packet.documents.length}</strong></div>
              <div className="wide-progress"><i style={{ width: `${(complete / packet.documents.length) * 100}%` }} /></div>
            </button>
          );
        })}
      </section>
    </div>
  );
}

function PacketsView({ packets, filter, setFilter, search, setSearch, setSelectedPacketId }: { packets: DriverPacket[]; filter: "all" | PacketStatus; setFilter: (filter: "all" | PacketStatus) => void; search: string; setSearch: (value: string) => void; setSelectedPacketId: (id: string) => void }) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [driverType, setDriverType] = useState("all");
  const [cdlState, setCdlState] = useState("all");
  const visiblePackets = packets.filter((packet) =>
    (driverType === "all" || packet.driverType === driverType) &&
    (cdlState === "all" || packet.state === cdlState));
  const states = Array.from(new Set(packets.map((packet) => packet.state))).sort();
  return (
    <div className="page">
      <PageIntro eyebrow="Packet control" title="All packets" description="Search, review and move each driver through the controlled workflow." />
      <section className="panel packets-panel">
        <div className="toolbar"><QueueFilters filter={filter} setFilter={setFilter} /><label className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search driver, email or packet ID" /></label><button className="secondary-button" onClick={() => setAdvancedOpen((open) => !open)} aria-expanded={advancedOpen}><SlidersHorizontal size={16} />More filters</button></div>
        {advancedOpen && <div className="advanced-filters"><label><span>Driver type</span><select value={driverType} onChange={(event) => setDriverType(event.target.value)}><option value="all">All types</option><option>Company driver</option><option>Owner-operator</option><option>Lease driver</option></select></label><label><span>CDL state</span><select value={cdlState} onChange={(event) => setCdlState(event.target.value)}><option value="all">All states</option>{states.map((state) => <option key={state}>{state}</option>)}</select></label><button className="text-button" onClick={() => { setDriverType("all"); setCdlState("all"); }}>Clear filters</button></div>}
        <PacketTable packets={visiblePackets} onSelect={setSelectedPacketId} />
      </section>
    </div>
  );
}

function IntegrationsView({ testProvider, testingProvider }: { testProvider: (provider: string) => void; testingProvider: string | null }) {
  const integrations = [
    { name: "DocuSign", mode: "Demo connector", icon: Signature, description: "Envelope creation, driver completion events, company execution and completion bundle download.", future: "Integration key, account ID and server-side authentication will be added later." },
    { name: "DataTruck", mode: "Mock connector", icon: Truck, description: "Driver lookup, document-category mapping and completed packet submission.", future: "API token and driver-document upload endpoint will be added later." },
  ];
  return (
    <div className="page">
      <PageIntro eyebrow="Provider adapters" title="Integrations" description="The workflow is built now; credentials can be connected without redesigning the app." />
      <div className="integration-card-grid">
        {integrations.map(({ name, mode, icon: Icon, description, future }) => (
          <article className="provider-card" key={name}>
            <div className="provider-card-heading"><span className="provider-icon"><Icon size={24} /></span><span className="mock-badge">{mode}</span></div>
            <h2>{name}</h2><p>{description}</p>
            <div className="future-note"><Database size={18} /><span><strong>Connection later</strong>{future}</span></div>
            <button className="secondary-button full-button" onClick={() => testProvider(name)}>{testingProvider === name ? <LoaderCircle size={17} className="spin" /> : <Activity size={17} />}Test mock connector</button>
          </article>
        ))}
      </div>
      <div className="panel architecture-note"><ShieldCheck size={24} /><div><h3>No secrets are stored in this prototype.</h3><p>Live API credentials will stay on the server, never in browser code or committed files.</p></div></div>
    </div>
  );
}

function SettingsView({ automationEnabled, setAutomationEnabled, announce }: { automationEnabled: boolean; setAutomationEnabled: (enabled: boolean) => void; announce: (message: string) => void }) {
  const rules = [
    "Approved contract template version",
    "Driver signing event received",
    "CDL and medical status verified",
    "MVR review completed",
    "Clearinghouse and testing checks passed",
    "No required document missing or pending review",
  ];
  return (
    <div className="page">
      <PageIntro eyebrow="Execution controls" title="Automation settings" description="Automatic company execution is blocked unless every approved rule passes." />
      <section className="settings-grid">
        <div className="panel settings-panel">
          <div className="setting-row"><div><h2>Automatic company execution</h2><p>Run only after the complete ruleset passes.</p></div><button className={`switch ${automationEnabled ? "on" : ""}`} onClick={() => { setAutomationEnabled(!automationEnabled); announce(`Automatic execution ${!automationEnabled ? "enabled" : "paused"} in mock mode.`); }} aria-pressed={automationEnabled}><span /></button></div>
          <div className="rule-list">{rules.map((rule) => <div className="rule-row" key={rule}><span className="check-icon"><Check size={15} /></span><span>{rule}</span><strong>Required</strong></div>)}</div>
          <button className="primary-button" onClick={() => announce("Mock rules saved. Live legal authorization is still required before production use.")}><CheckCircle2 size={17} />Save rules</button>
        </div>
        <aside className="panel guardrail-card"><ShieldCheck size={25} /><h3>Production guardrail</h3><p>A stored signature image will never be used as silent authority. Live automatic execution requires written company authorization and an approved provider method.</p></aside>
      </section>
    </div>
  );
}

function PacketDrawer({ packet, onClose, onExecute, onUpload }: { packet: DriverPacket; onClose: () => void; onExecute: () => void; onUpload: () => void }) {
  const complete = packet.documents.filter((document) => document.state === "complete").length;
  const grouped = packet.documents.reduce<Record<string, DriverDocument[]>>((groups, document) => {
    groups[document.category] = [...(groups[document.category] ?? []), document];
    return groups;
  }, {});
  return (
    <div className="drawer-layer">
      <button className="drawer-scrim" onClick={onClose} aria-label="Close packet details" />
      <aside className="drawer" aria-label={`${packet.name} packet details`}>
        <div className="drawer-header"><div><span className="eyebrow">{packet.id}</span><h2>{packet.name}</h2><p>{packet.email} · {packet.phone}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
        <div className="readiness-card"><div><span>Packet readiness</span><strong>{Math.round((complete / packet.documents.length) * 100)}%</strong></div><div className="wide-progress"><i style={{ width: `${(complete / packet.documents.length) * 100}%` }} /></div><StatusPill status={packet.status} /></div>
        <div className="drawer-actions"><button className="secondary-button" onClick={onUpload}><Upload size={16} />Add document</button><button className="primary-button" onClick={onExecute} disabled={packet.status === "processing" || packet.status === "completed"}>{packet.status === "processing" ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}Run automation</button></div>
        <div className="document-groups">
          {Object.entries(grouped).map(([category, documents]) => (
            <section className="document-group" key={category}><h3>{category}<span>{documents.length}</span></h3>{documents.map((document) => (
              <div className="document-row" key={document.id}><span className={`document-state ${document.state}`}>{document.state === "complete" ? <Check size={14} /> : document.state === "review" ? <Clock3 size={14} /> : <AlertTriangle size={14} />}</span><span><strong>{document.name}</strong><small>{document.retention}</small></span><em>{document.state}</em></div>
            ))}</section>
          ))}
        </div>
      </aside>
    </div>
  );
}

function NewPacketModal({ onClose, onCreate }: { onClose: () => void; onCreate: (packet: DriverPacket) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState("OH");
  const [driverType, setDriverType] = useState("Company driver");
  const valid = name.trim().length > 2 && email.includes("@");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    onCreate({ id: `pkt-${Math.floor(1100 + Math.random() * 899)}`, name, initials, email, phone, state, driverType, status: "waiting", updated: "Just now", documents: makeDocuments(0) });
  };
  return (
    <div className="modal-layer"><button className="modal-scrim" onClick={onClose} aria-label="Close new packet dialog" /><form className="modal" onSubmit={submit}><div className="modal-heading"><div className="modal-icon"><UserRound size={22} /></div><div><span className="eyebrow">Mock workflow</span><h2>New driver packet</h2><p>Create the checklist now. Sending will connect later.</p></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div><div className="form-grid"><label className="field wide"><span>Driver name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="First and last name" autoFocus /></label><label className="field wide"><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="driver@example.com" /></label><label className="field"><span>Phone</span><input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="(000) 000-0000" /></label><label className="field"><span>CDL state</span><select value={state} onChange={(event) => setState(event.target.value)}><option>OH</option><option>IN</option><option>KY</option><option>IL</option><option>TX</option><option>GA</option></select></label><label className="field wide"><span>Driver type</span><select value={driverType} onChange={(event) => setDriverType(event.target.value)}><option>Company driver</option><option>Owner-operator</option><option>Lease driver</option></select></label></div><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={!valid}><Plus size={17} />Create mock packet</button></div></form></div>
  );
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
