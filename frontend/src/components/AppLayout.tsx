import { useState, type ReactNode } from "react"
import type { Maintenance, Settings as LabSettings, Workspace } from "../types"
import { useDateFormat } from "../services/dates"
import {
  Bell,
  Boxes,
  ChevronRight,
  Clock3,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Settings,
  Tags,
  Wrench,
  X,
} from "lucide-react"

export type PageId = "dashboard" | "equipment" | "categories" | "maintenance" | "history" | "settings" | "details"

const navigation = [
  { id: "dashboard" as const, label: "Tableau de bord", icon: LayoutDashboard },
  { id: "equipment" as const, label: "Équipements", icon: Boxes },
  { id: "categories" as const, label: "Catégories", icon: Tags },
  { id: "maintenance" as const, label: "Maintenance", icon: Wrench },
  { id: "history" as const, label: "Historique", icon: Clock3 },
  { id: "settings" as const, label: "Paramètres", icon: Settings },
]

const pageNames: Record<PageId, string> = {
  dashboard: "Tableau de bord",
  equipment: "Équipements",
  categories: "Catégories",
  maintenance: "Maintenance",
  history: "Historique",
  settings: "Paramètres",
  details: "Détails de l’équipement",
}

function Sidebar({
  database,
  labName,
  page,
  mobileOpen,
  onNavigate,
  onClose,
}: {
  database?: Workspace["database"]
  labName?: string
  page: PageId
  mobileOpen: boolean
  onNavigate: (page: PageId) => void
  onClose: () => void
}) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Fermer la navigation"
          className="fixed inset-0 z-40 bg-slate-950/45 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800 bg-[#0b1120] text-slate-300 transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-17 items-center gap-3 border-b border-slate-800/80 px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-950/40">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold tracking-tight text-white">
              LabInventory
            </p>
            <p
              className="max-w-36 truncate text-[10px] font-medium tracking-wide text-slate-500 uppercase"
              title={labName}
            >
              {labName || "Gestion laboratoire"}
            </p>
          </div>
          <button
            aria-label="Fermer le menu"
            className="ml-auto text-slate-500 lg:hidden"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-slate-600 uppercase">
            Espace de travail
          </p>
          {navigation.map((item) => {
            const Icon = item.icon
            const active =
              page === item.id ||
              (page === "details" && item.id === "equipment")
            return (
              <button
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? "bg-indigo-500/15 text-white"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
                key={item.id}
                onClick={() => {
                  onNavigate(item.id)
                  onClose()
                }}
              >
                <Icon
                  className={`h-[18px] w-[18px] ${
                    active ? "text-indigo-400" : "text-slate-500"
                  }`}
                  strokeWidth={1.9}
                />
                {item.label}
                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="m-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs font-medium text-slate-300">
            {database === "azure-sql" ? "Stockage cloud" : "Stockage"}
          </p>
          <p className="mt-2 text-[10px] leading-4 text-slate-500">
            {database === "azure-sql"
              ? "Azure SQL Database"
              : database === "sqlite"
                ? "SQLite · base locale"
                : "Connexion à la base de données"}
          </p>
        </div>
      </aside>
    </>
  )
}

export default function AppLayout({
  database,
  maintenance,
  settings,
  page,
  children,
  mobileOpen,
  onMobileOpen,
  onMobileClose,
  onNavigate,
}: {
  database?: Workspace["database"]
  maintenance: Maintenance[]
  settings?: LabSettings
  page: PageId
  children: ReactNode
  mobileOpen: boolean
  onMobileOpen: () => void
  onMobileClose: () => void
  onNavigate: (page: PageId) => void
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const formatDate = useDateFormat()
  const reminders = maintenance
    .filter((item) => item.status !== "Terminée")
    .sort((first, second) =>
      first.scheduledDate.localeCompare(second.scheduledDate),
    )
  const manager = settings?.manager || "Laboratoire"
  const initials = manager
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
  return (
    <div
      data-compact={settings?.compact}
      className="min-h-screen bg-[#f7f8fb] text-slate-900"
    >
      <Sidebar
        database={database}
        labName={settings?.labName}
        mobileOpen={mobileOpen}
        onClose={onMobileClose}
        onNavigate={onNavigate}
        page={page}
      />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-17 items-center border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            aria-label="Ouvrir le menu"
            className="mr-3 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
            onClick={onMobileOpen}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-1.5 text-sm">
            <span className="hidden text-slate-400 sm:inline">
              LabInventory
            </span>
            <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:block" />
            <span className="truncate font-medium text-slate-700">
              {pageNames[page]}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {settings?.notifications && (
              <div className="relative">
                <button
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                >
                  <Bell className="h-[17px] w-[17px]" />
                  {reminders.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 ring-2 ring-white" />
                  )}
                </button>
                {notificationsOpen && (
                  <section
                    aria-label="Rappels de maintenance"
                    className="absolute top-11 right-0 w-[min(18rem,calc(100vw-5rem))] rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
                  >
                    <h2 className="text-xs font-bold">
                      Rappels de maintenance
                    </h2>
                    <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto text-xs text-slate-600">
                      {reminders.map((item) => (
                        <li key={item.id}>
                          {item.equipmentName} ·{" "}
                          {formatDate(item.scheduledDate)} · {item.status}
                        </li>
                      ))}
                      {!reminders.length && <li>Aucune opération à suivre.</li>}
                    </ul>
                    <button
                      className="mt-3 text-xs font-semibold text-indigo-700"
                      onClick={() => {
                        setNotificationsOpen(false)
                        onNavigate("maintenance")
                      }}
                    >
                      Voir la maintenance
                    </button>
                  </section>
                )}
              </div>
            )}
            <div className="hidden h-7 w-px bg-slate-200 sm:block" />
            <button
              aria-label="Paramètres du laboratoire"
              className="flex items-center gap-2.5 rounded-xl p-1 transition hover:bg-slate-50"
              onClick={() => {
                setNotificationsOpen(false)
                onNavigate("settings")
              }}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700">
                {initials}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-xs font-semibold text-slate-800">
                  {manager}
                </span>
                <span className="block text-[10px] text-slate-500">
                  Responsable
                </span>
              </span>
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  )
}
