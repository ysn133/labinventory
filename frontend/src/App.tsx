import { useCallback, useEffect, useRef, useState } from "react"
import { AlertTriangle, LoaderCircle } from "lucide-react"
import AppLayout, { type PageId } from "./components/AppLayout"
import { buttonPrimary, Modal } from "./components/ui"
import CategoriesPage from "./pages/CategoriesPage"
import DashboardPage from "./pages/DashboardPage"
import EquipmentDetailsPage from "./pages/EquipmentDetailsPage"
import EquipmentPage, { EquipmentForm } from "./pages/EquipmentPage"
import HistoryPage from "./pages/HistoryPage"
import MaintenancePage from "./pages/MaintenancePage"
import SettingsPage from "./pages/SettingsPage"
import { api } from "./services/api"
import { DateFormatContext } from "./services/dates"
import type {
  Category,
  Equipment,
  EquipmentInput,
  EquipmentStatus,
  MaintenanceInput,
  MaintenanceStatus,
  Settings,
  Workspace,
} from "./types"

type DeleteTarget =
  | { kind: "equipment"; item: Equipment }
  | { kind: "category"; item: Category }
  | null

export default function App() {
  const [page, setPage] = useState<PageId>("dashboard")
  const [mobileOpen, setMobileOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Equipment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)
  const [error, setError] = useState("")
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const {
    equipment = [],
    categories = [],
    maintenance = [],
    activities = [],
    settings,
    database,
  } = workspace ?? {}
  const selected = equipment.find((item) => item.id === selectedId)

  const refresh = useCallback(async () => {
    setRefreshFailed(false)
    try {
      setWorkspace(await api.workspace())
    } catch (failure) {
      setRefreshFailed(true)
      setError(
        failure instanceof Error
          ? failure.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function mutate(action: () => Promise<unknown>) {
    if (writing.current) return false
    writing.current = true
    setBusy(true)
    setError("")
    try {
      await action()
      await refresh()
      return true
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Impossible d’enregistrer les données.",
      )
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }

  function navigate(nextPage: PageId) {
    setPage(nextPage)
    setError("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(item: Equipment) {
    setEditing(item)
    setFormOpen(true)
  }

  function openDetails(item: Equipment) {
    setSelectedId(item.id)
    navigate("details")
  }

  async function saveEquipment(input: EquipmentInput) {
    const saved = await mutate(() =>
      editing
        ? api.equipment.update(editing.id, input)
        : api.equipment.create(input),
    )
    if (saved) {
      setFormOpen(false)
      setEditing(null)
    }
    return saved
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const deleted = await mutate(() =>
      deleteTarget.kind === "equipment"
        ? api.equipment.delete(deleteTarget.item.id)
        : api.categories.delete(deleteTarget.item.id),
    )
    if (!deleted) return
    if (
      deleteTarget.kind === "equipment" &&
      selectedId === deleteTarget.item.id
    ) {
      setSelectedId(null)
      setPage("equipment")
    }
    setDeleteTarget(null)
  }

  function changeStatus(id: string, status: EquipmentStatus) {
    return mutate(() => api.equipment.updateStatus(id, status))
  }

  function createCategory(name: string, description: string) {
    return mutate(() => api.categories.create(name, description))
  }

  function updateCategory(id: string, name: string, description: string) {
    return mutate(() => api.categories.update(id, name, description))
  }

  function createMaintenance(input: MaintenanceInput) {
    return mutate(() => api.maintenance.create(input))
  }

  function changeMaintenanceStatus(id: string, status: MaintenanceStatus) {
    return mutate(() => api.maintenance.updateStatus(id, status))
  }

  function saveSettings(input: Settings) {
    return mutate(async () => {
      const saved = await api.settings.save(input)
      setWorkspace((current) => current && { ...current, settings: saved })
    })
  }

  let content
  if (loading) {
    content = (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <LoaderCircle className="mx-auto h-7 w-7 animate-spin text-indigo-500" />
          <p className="mt-3 text-xs font-medium text-slate-500">
            Chargement de l’espace de travail…
          </p>
        </div>
      </div>
    )
  } else if (!workspace) {
    content = null
  } else if (page === "dashboard") {
    content = (
      <DashboardPage
        activities={activities}
        equipment={equipment}
        maintenance={maintenance}
        manager={workspace.settings.manager}
        onAdd={openCreate}
        onDetails={openDetails}
        onInventory={() => navigate("equipment")}
        onMaintenance={() => navigate("maintenance")}
        onHistory={() => navigate("history")}
      />
    )
  } else if (page === "equipment" || (page === "details" && !selected)) {
    content = (
      <EquipmentPage
        busy={busy}
        categories={categories}
        equipment={equipment}
        onAdd={openCreate}
        onDelete={(item) => setDeleteTarget({ kind: "equipment", item })}
        onEdit={openEdit}
        onStatusChange={changeStatus}
        onView={openDetails}
      />
    )
  } else if (page === "details" && selected) {
    content = (
      <EquipmentDetailsPage
        busy={busy}
        activities={activities}
        equipment={selected}
        maintenance={maintenance}
        onBack={() => navigate("equipment")}
        onEdit={() => openEdit(selected)}
        onStatusChange={(status) => changeStatus(selected.id, status)}
      />
    )
  } else if (page === "categories") {
    content = (
      <CategoriesPage
        busy={busy}
        categories={categories}
        equipment={equipment}
        onCreate={createCategory}
        onDelete={(item) => setDeleteTarget({ kind: "category", item })}
        onUpdate={updateCategory}
      />
    )
  } else if (page === "maintenance") {
    content = (
      <MaintenancePage
        busy={busy}
        equipment={equipment}
        maintenance={maintenance}
        onCreate={createMaintenance}
        onStatusChange={changeMaintenanceStatus}
      />
    )
  } else if (page === "history") {
    content = <HistoryPage activities={activities} />
  } else {
    content = (
      <SettingsPage
        busy={busy}
        settings={workspace.settings}
        onSave={saveSettings}
      />
    )
  }

  return (
    <DateFormatContext.Provider value={settings?.dateFormat ?? "fr"}>
      <AppLayout
        database={database}
        maintenance={maintenance}
        settings={settings}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        onMobileOpen={() => setMobileOpen(true)}
        onNavigate={navigate}
        page={page}
      >
        {(error || refreshFailed) && (
          <div
            className="fixed right-4 bottom-4 z-[90] max-w-sm rounded-xl border border-rose-200 bg-white p-4 shadow-lg"
            role="alert"
          >
            <p className="text-sm text-rose-800">
              {error || "Les données affichées doivent être actualisées."}
            </p>
            {refreshFailed && (
              <button
                className="mt-2 text-sm font-semibold text-indigo-700"
                disabled={busy}
                onClick={() => {
                  setError("")
                  setLoading(!workspace)
                  void refresh()
                }}
              >
                Réessayer
              </button>
            )}
            {error && !refreshFailed && (
              <button
                className="mt-2 text-sm font-semibold text-indigo-700"
                onClick={() => setError("")}
              >
                Fermer le message
              </button>
            )}
          </div>
        )}
        {content}

        <EquipmentForm
          busy={busy}
          categories={categories}
          equipment={editing}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          onSubmit={saveEquipment}
          open={formOpen}
        />

        <Modal
          description={
            deleteTarget?.kind === "category"
              ? "La catégorie sera retirée de la liste. Les équipements existants ne seront pas supprimés."
              : "Cette action supprimera définitivement la fiche et ne peut pas être annulée."
          }
          onClose={() => {
            if (!busy) setDeleteTarget(null)
          }}
          open={Boolean(deleteTarget)}
          size="sm"
          title={
            deleteTarget?.kind === "category"
              ? "Supprimer cette catégorie ?"
              : "Supprimer cet équipement ?"
          }
        >
          <div className="mt-5 flex gap-3 rounded-xl bg-rose-50 p-3.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
            <p className="text-xs leading-5 text-rose-800">
              {deleteTarget?.item.name}
              {deleteTarget?.kind === "equipment"
                ? ` · ${deleteTarget.item.id}`
                : ""}
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              disabled={busy}
              onClick={() => setDeleteTarget(null)}
            >
              Annuler
            </button>
            <button
              className={`${buttonPrimary} bg-rose-600 hover:bg-rose-700 focus:ring-rose-200`}
              disabled={busy}
              onClick={confirmDelete}
            >
              Confirmer la suppression
            </button>
          </div>
        </Modal>
      </AppLayout>
    </DateFormatContext.Provider>
  )
}
