import { createBrowserRouter, RouterProvider, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useState } from "react";
import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, useIsMobile } from "@databricks/appkit-ui/react";
import {
  Banknote,
  BookOpenCheck,
  Cross,
  Database,
  DollarSign,
  LayoutDashboard,
  Leaf,
  ListChecks,
  Menu,
  Receipt,
  SearchCheck,
  ShoppingCart,
} from "lucide-react";
import type { ComponentType } from "react";
import { ActionProvider } from "./lib/actionStore";
import { ValueProvider } from "./lib/valueStore";
import { GenieIcon } from "./components/evidence";
import { NotificationBell, RoleSwitcher, StorageBanner, StorageChip } from "./components/workflowChrome";
import { Overview } from "./tabs/Overview";
import { PbmProfitability } from "./tabs/PbmProfitability";
import { PrescriptionEconomics } from "./tabs/PrescriptionEconomics";
import { LeakageRecovery } from "./tabs/LeakageRecovery";
import { CustomerRetention } from "./tabs/CustomerRetention";
import { GrowthOpportunities } from "./tabs/GrowthOpportunities";
import { AiAnalyst } from "./tabs/AiAnalyst";
import { ActionCenter } from "./tabs/ActionCenter";
import { ValueTab } from "./tabs/Value";
import { DiscoveryTracker } from "./tabs/DiscoveryTracker";
import { UnderTheHood } from "./tabs/UnderTheHood";
import { Playbook } from "./tabs/Playbook";

type Tab = { path: string; label: string; short: string; icon: ComponentType<{ className?: string }>; element: React.ReactNode; secondary?: boolean };

const TABS: Tab[] = [
  { path: "/", label: "Executive Overview", short: "Overview", icon: LayoutDashboard, element: <Overview /> },
  { path: "/pbm", label: "PBM Profitability", short: "PBM", icon: Receipt, element: <PbmProfitability /> },
  { path: "/economics", label: "Prescription Economics", short: "Rx Economics", icon: Cross, element: <PrescriptionEconomics /> },
  { path: "/leakage", label: "Revenue Leakage Recovery", short: "Leakage", icon: Banknote, element: <LeakageRecovery /> },
  { path: "/retention", label: "Customer Retention", short: "Retention", icon: ShoppingCart, element: <CustomerRetention /> },
  { path: "/growth", label: "Growth Opportunities", short: "Growth", icon: Leaf, element: <GrowthOpportunities /> },
  { path: "/analyst", label: "Pharmacy Genie", short: "Pharmacy Genie", icon: GenieIcon, element: <AiAnalyst /> },
  { path: "/actions", label: "Action Center", short: "Actions", icon: ListChecks, element: <ActionCenter /> },
  { path: "/value", label: "Value", short: "Value", icon: DollarSign, element: <ValueTab /> },
  { path: "/discovery", label: "Discovery Tracker", short: "Discovery", icon: SearchCheck, element: <DiscoveryTracker />, secondary: true },
  { path: "/under-the-hood", label: "Under the Hood", short: "Architecture", icon: Database, element: <UnderTheHood />, secondary: true },
  { path: "/playbook", label: "Pharmacy Playbook", short: "Playbook", icon: BookOpenCheck, element: <Playbook />, secondary: true },
];

function AisleLink({ tab, onClick, compact = false }: { tab: Tab; onClick?: () => void; compact?: boolean }) {
  const Icon = tab.icon;
  return (
    <NavLink
      to={tab.path}
      end={tab.path === "/"}
      onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
          isActive
            ? "border-[var(--pub-lime)] bg-white/15 text-white shadow-inner"
            : "border-transparent text-white/80 hover:bg-white/10 hover:text-white"
        } ${compact ? "w-full" : ""}`
      }
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15">
        <Icon className="h-3.5 w-3.5" />
      </span>
      {compact ? tab.label : tab.short}
    </NavLink>
  );
}

function FloatingGenie() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (pathname === "/analyst") return null;
  return (
    <button
      onClick={() => void navigate("/analyst")}
      className="no-print group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[var(--pub-deep)] py-3 pl-3 pr-4 text-white shadow-xl ring-1 ring-black/10 transition-all hover:bg-[var(--pub-green)] hover:shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pub-lime)]"
      aria-label="Open Pharmacy Genie"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pub-lime)] text-[var(--pub-deep)]">
        <GenieIcon className="h-5 w-5" />
      </span>
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold opacity-0 transition-all duration-300 group-hover:max-w-[160px] group-hover:opacity-100 sm:max-w-[160px] sm:opacity-100">
        Ask Pharmacy Genie
      </span>
    </button>
  );
}

function Layout() {
  const isMobile = useIsMobile();
  const [navOpen, setNavOpen] = useState(false);
  const primary = TABS.filter((t) => !t.secondary);
  const secondary = TABS.filter((t) => t.secondary);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* thin wordmark bar */}
      <div className="bg-[var(--pub-deep)] px-4 md:px-6 py-2.5 flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--pub-lime)] text-[var(--pub-deep)] font-black">℞</span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold text-white">Pharmacy Intelligence</span>
            <span className="block text-[10px] uppercase tracking-widest text-[var(--pub-lime)]">Manage the business, not just the report</span>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2 no-print">
          <StorageChip />
          <div className="hidden sm:block">
            <RoleSwitcher />
          </div>
          <NotificationBell />
        </div>
        <div className="md:hidden">
          <Sheet open={navOpen && isMobile} onOpenChange={setNavOpen}>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => setNavOpen(true)}>
              <Menu className="h-5 w-5" />
              <span className="sr-only">Open navigation</span>
            </Button>
            <SheetContent side="left" className="bg-[var(--pub-deep)] border-r-0">
              <SheetHeader>
                <SheetTitle className="text-white">Departments</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1.5 p-2">
                {TABS.map((t) => (
                  <AisleLink key={t.path} tab={t} compact onClick={() => setNavOpen(false)} />
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* aisle-sign nav */}
      <nav className="hidden md:flex items-center gap-1.5 bg-[var(--pub-green)] px-4 md:px-6 py-2 overflow-x-auto">
        {primary.map((t) => (
          <AisleLink key={t.path} tab={t} />
        ))}
        <div className="ml-auto flex items-center gap-1.5 pl-3 border-l border-white/20">
          {secondary.map((t) => (
            <AisleLink key={t.path} tab={t} />
          ))}
        </div>
      </nav>

      <StorageBanner />

      <main className="flex-1 w-full max-w-[1400px] mx-auto p-4 md:p-6">
        <Outlet />
      </main>

      <FloatingGenie />

      <footer className="border-t border-[var(--border)] bg-card px-4 md:px-6 py-3 text-center text-xs text-[var(--muted-foreground)]">
        <span className="font-semibold text-[var(--pub-orange)]">Synthetic data for demonstration only. Not actual company results.</span>
        <span className="mx-2 hidden sm:inline">·</span>
        <span className="block sm:inline">
          Conceptual demo of Databricks capabilities. Not an endorsement of any current tooling. No real PBM, patient, or employee data.
        </span>
      </footer>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: TABS.map((t) => ({ path: t.path, element: t.element })).concat([{ path: "*", element: <Overview /> }]),
  },
]);

export default function App() {
  return (
    <ActionProvider>
      <ValueProvider>
        <RouterProvider router={router} />
      </ValueProvider>
    </ActionProvider>
  );
}
