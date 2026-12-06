import { useDateFormat } from "../services/dates"
import { FormEvent, useMemo, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Grid2X2,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import type {
  Category,
  Equipment,
  EquipmentInput,
  EquipmentStatus,
} from "../types"
import {
  buttonPrimary,
  cardClass,
  EquipmentIcon,
  inputClass,
  Modal,
  PageHeader,
  StatusBadge,
} from "../components/ui"

const STATUSES: EquipmentStatus[] = [
  "Disponible",
  "En utilisation",
  "En maintenance",
  "Hors service",
]

export function EquipmentForm({
  busy,
  open,
  equipment,
  categories,
  onClose,
  onSubmit,
}: {
  busy: boolean
  open: boolean
  equipment?: Equipment | null
  categories: Category[]
  onClose: () => void
  onSubmit: (input: EquipmentInput) => Promise<boolean>
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void onSubmit({
      name: String(data.get("name")),
      category: String(data.get("category")),
      location: String(data.get("location")),
      acquisitionDate: String(data.get("acquisitionDate")),
      status: String(data.get("status")) as EquipmentStatus,
      description: String(data.get("description")),
    })
  }

  return (
    <Modal
      description="Complétez les informations d’identification et de suivi du matériel."
      onClose={() => {
        if (!busy) onClose()
      }}
      open={open}
      size="lg"
      title={equipment ? "Modifier l’équipement" : "Ajouter un équipement"}
    >
      <form className="mt-6" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nom de l’équipement
            </span>
            <input
              autoFocus
              className={inputClass}
              defaultValue={equipment?.name}
              name="name"
              placeholder="Ex. Analyseur de particules"
              required
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catégorie
            </span>
            <select
              className={inputClass}
              defaultValue={equipment?.category ?? categories[0]?.name}
              name="category"
              required
            >
              {equipment &&
                !categories.some(
                  (category) => category.name === equipment.category,
                ) && <option>{equipment.category}</option>}
              {!equipment && !categories.length && (
                <option value="">Créez d’abord une catégorie</option>
              )}
              {categories.map((category) => (
                <option key={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              État initial
            </span>
            <select
              className={inputClass}
              defaultValue={equipment?.status ?? "Disponible"}
              name="status"
            >
              {STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Localisation
            </span>
            <input
              className={inputClass}
              defaultValue={equipment?.location}
              name="location"
              placeholder="Ex. Laboratoire A · Paillasse 03"
              required
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Date d’acquisition
            </span>
            <input
              className={inputClass}
              defaultValue={
                equipment?.acquisitionDate ??
                new Date().toISOString().slice(0, 10)
              }
              name="acquisitionDate"
              required
              type="date"
            />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Description
            </span>
            <textarea
              className={`${inputClass} h-24 resize-none py-2.5`}
              defaultValue={equipment?.description}
              name="description"
              placeholder="Usage principal et caractéristiques de l’équipement..."
              required
            />
          </label>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            Annuler
          </button>
          <button
            className={buttonPrimary}
            disabled={busy || (!equipment && !categories.length)}
            type="submit"
          >
            {equipment ? "Enregistrer les modifications" : "Ajouter au parc"}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function EquipmentActions({
  item,
  onView,
  onEdit,
  onDelete,
}: {
  item: Equipment
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        aria-label={`Voir ${item.name}`}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
        onClick={onView}
        title="Voir la fiche"
      >
        <Eye className="h-4 w-4" />
      </button>
      <button
        aria-label={`Modifier ${item.name}`}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        onClick={onEdit}
        title="Modifier"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        aria-label={`Supprimer ${item.name}`}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
        onClick={onDelete}
        title="Supprimer"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

export default function EquipmentPage({
  busy,
  equipment,
  categories,
  onAdd,
  onEdit,
  onView,
  onDelete,
  onStatusChange,
}: {
  busy: boolean
  equipment: Equipment[]
  categories: Category[]
  onAdd: () => void
  onEdit: (item: Equipment) => void
  onView: (item: Equipment) => void
  onDelete: (item: Equipment) => void
  onStatusChange: (id: string, status: EquipmentStatus) => void
}) {
  const formatDate = useDateFormat()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("")
  const [status, setStatus] = useState("Tous")
  const [view, setView] = useState<"table" | "grid">("table")
  const [page, setPage] = useState(1)
  const pageSize = 6

  const categoryNames = [
    ...new Set([
      ...categories.map((entry) => entry.name),
      ...equipment.map((entry) => entry.category),
    ]),
  ]
  const currentCategory = categoryNames.includes(category) ? category : ""

  const filtered = useMemo(
    () =>
      equipment.filter((item) => {
        const normalized = query.toLocaleLowerCase("fr")
        return (
          (item.name.toLocaleLowerCase("fr").includes(normalized) ||
            item.id.toLocaleLowerCase("fr").includes(normalized) ||
            item.location.toLocaleLowerCase("fr").includes(normalized)) &&
          (!currentCategory || item.category === currentCategory) &&
          (status === "Tous" || item.status === status)
        )
      }),
    [equipment, query, currentCategory, status],
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )
  const [actionsId, setActionsId] = useState<string | null>(null)

  return (
    <>
      <PageHeader
        actions={
          <button className={buttonPrimary} onClick={onAdd}>
            <Plus className="h-4 w-4" />
            Ajouter un équipement
          </button>
        }
        description="Gérez le parc matériel, sa disponibilité et ses informations de suivi."
        eyebrow="Inventaire"
        title="Équipements"
      />

      <section className={cardClass}>
        <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pl-9`}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Rechercher par nom, ID ou localisation..."
              value={query}
            />
          </label>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <select
              className={`${inputClass} sm:w-44`}
              onChange={(event) => {
                setCategory(event.target.value)
                setPage(1)
              }}
              aria-label="Filtrer par catégorie"
              value={currentCategory}
            >
              <option value="">Toutes</option>
              {categoryNames.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
            <select
              className={`${inputClass} sm:w-43`}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              aria-label="Filtrer par état"
              value={status}
            >
              <option>Tous</option>
              {STATUSES.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
          </div>
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              aria-label="Vue en tableau"
              className={`rounded-lg p-1.5 ${
                view === "table"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-400"
              }`}
              onClick={() => setView("table")}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              aria-label="Vue en grille"
              className={`rounded-lg p-1.5 ${
                view === "grid"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-400"
              }`}
              onClick={() => setView("grid")}
            >
              <Grid2X2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {view === "table" ? (
          <div className="overflow-x-auto">
            <table className="inventory-table w-full min-w-[900px] text-left">
              <thead className="bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Équipement</th>
                  <th className="px-4 py-3.5">Catégorie</th>
                  <th className="px-4 py-3.5">Localisation</th>
                  <th className="px-4 py-3.5">Acquisition</th>
                  <th className="px-4 py-3.5">État</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((item) => (
                  <tr className="transition hover:bg-slate-50/70" key={item.id}>
                    <td className="px-5 py-3.5">
                      <button
                        className="flex items-center gap-3 text-left"
                        onClick={() => onView(item)}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <EquipmentIcon
                            className="h-[18px] w-[18px]"
                            type={item.icon}
                          />
                        </span>
                        <span>
                          <span className="block max-w-64 truncate text-xs font-semibold text-slate-850">
                            {item.name}
                          </span>
                          <span className="mt-0.5 block text-[10px] font-medium text-slate-400">
                            {item.id}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {item.category}
                    </td>
                    <td className="max-w-52 truncate px-4 py-3.5 text-xs text-slate-500">
                      {item.location}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-500">
                      {formatDate(item.acquisitionDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`Modifier l’état de ${item.name}`}
                        disabled={busy}
                        className="max-w-36 rounded-lg border border-transparent bg-transparent px-1 py-1 text-[11px] font-semibold text-slate-600 outline-none hover:border-slate-200 focus:border-indigo-400"
                        onChange={(event) =>
                          onStatusChange(
                            item.id,
                            event.target.value as EquipmentStatus,
                          )
                        }
                        value={item.status}
                      >
                        {STATUSES.map((entry) => (
                          <option key={entry}>{entry}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5">
                      <EquipmentActions
                        item={item}
                        onDelete={() => onDelete(item)}
                        onEdit={() => onEdit(item)}
                        onView={() => onView(item)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((item) => (
              <article
                className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-200 hover:shadow-md hover:shadow-slate-200/50"
                key={item.id}
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <EquipmentIcon type={item.icon} />
                  </span>
                  <button
                    aria-label={`Actions pour ${item.name}`}
                    aria-expanded={actionsId === item.id}
                    className="text-slate-400"
                    onClick={() =>
                      setActionsId(actionsId === item.id ? null : item.id)
                    }
                  >
                    <MoreHorizontal className="h-5 w-5" />
                  </button>
                </div>
                <button
                  className="mt-4 block w-full text-left"
                  onClick={() => onView(item)}
                >
                  <h3 className="truncate text-sm font-bold text-slate-900">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-400">{item.id}</p>
                </button>
                <div className="mt-4 grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <p className="text-slate-400">Catégorie</p>
                    <p className="mt-1 font-medium text-slate-700">
                      {item.category}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">État</p>
                    <div className="mt-1">
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                </div>
                <p className="mt-4 truncate border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  {item.location}
                </p>
                <div className="mt-2" hidden={actionsId !== item.id}>
                  <EquipmentActions
                    item={item}
                    onDelete={() => onDelete(item)}
                    onEdit={() => onEdit(item)}
                    onView={() => onView(item)}
                  />
                </div>
              </article>
            ))}
          </div>
        )}

        {visible.length === 0 && (
          <div className="py-16 text-center">
            <Search className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Aucun équipement trouvé
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Modifiez votre recherche ou vos filtres.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3.5">
          <p className="text-[11px] text-slate-500">
            {filtered.length} équipement{filtered.length !== 1 ? "s" : ""}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Page précédente"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-30"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-medium text-slate-600">
              {currentPage} / {pageCount}
            </span>
            <button
              aria-label="Page suivante"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-30"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
