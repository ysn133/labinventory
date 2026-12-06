import { useDateFormat } from "../services/dates"
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Pencil,
  Tags,
  Wrench,
} from "lucide-react"
import type {
  Activity,
  Equipment,
  EquipmentStatus,
  Maintenance,
} from "../types"
import {
  buttonPrimary,
  buttonSecondary,
  cardClass,
  EquipmentIcon,
  StatusBadge,
} from "../components/ui"

const STATUSES: EquipmentStatus[] = [
  "Disponible",
  "En utilisation",
  "En maintenance",
  "Hors service",
]

export default function EquipmentDetailsPage({
  busy,
  equipment,
  maintenance,
  activities,
  onBack,
  onEdit,
  onStatusChange,
}: {
  busy: boolean
  equipment: Equipment
  maintenance: Maintenance[]
  activities: Activity[]
  onBack: () => void
  onEdit: () => void
  onStatusChange: (status: EquipmentStatus) => void
}) {
  const formatDate = useDateFormat()
  const records = maintenance.filter(
    (item) => item.equipmentId === equipment.id,
  )
  const changes = activities.filter((item) => item.equipmentId === equipment.id)

  return (
    <>
      <button
        className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-indigo-600"
        onClick={onBack}
      >
        <ArrowLeft className="h-4 w-4" />
        Retour aux équipements
      </button>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-5">
          <section className={`${cardClass} overflow-hidden`}>
            <div className="grid md:grid-cols-[260px_1fr]">
              <div className="flex min-h-56 items-center justify-center bg-slate-100">
                {equipment.image ? (
                  <img
                    alt={equipment.name}
                    className="h-full min-h-56 w-full object-cover"
                    src={equipment.image}
                  />
                ) : (
                  <EquipmentIcon
                    className="h-20 w-20 text-indigo-300"
                    type={equipment.icon}
                  />
                )}
              </div>
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-indigo-600">
                      {equipment.id}
                    </p>
                    <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
                      {equipment.name}
                    </h1>
                  </div>
                  <StatusBadge status={equipment.status} />
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {equipment.description}
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 text-xs text-slate-500">
                    <Tags className="h-4 w-4 text-slate-400" />
                    <span>
                      <span className="block text-[10px] text-slate-400">
                        Catégorie
                      </span>
                      <span className="font-medium text-slate-700">
                        {equipment.category}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-500">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    <span>
                      <span className="block text-[10px] text-slate-400">
                        Localisation
                      </span>
                      <span className="font-medium text-slate-700">
                        {equipment.location}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-500">
                    <CalendarDays className="h-4 w-4 text-slate-400" />
                    <span>
                      <span className="block text-[10px] text-slate-400">
                        Date d’acquisition
                      </span>
                      <span className="font-medium text-slate-700">
                        {formatDate(equipment.acquisitionDate)}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <button className={buttonPrimary} onClick={onEdit}>
                    <Pencil className="h-4 w-4" />
                    Modifier la fiche
                  </button>
                  <select
                    disabled={busy}
                    className={`${buttonSecondary} outline-none`}
                    onChange={(event) =>
                      onStatusChange(event.target.value as EquipmentStatus)
                    }
                    value={equipment.status}
                  >
                    {STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className={cardClass}>
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Historique de maintenance
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Interventions réalisées ou planifiées
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {records.length ? (
                records.map((record) => (
                  <div className="flex gap-3.5 px-5 py-4" key={record.id}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-slate-800">
                          {record.type}
                        </p>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-600">
                          {record.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {record.description}
                      </p>
                      <p className="mt-1.5 text-[10px] text-slate-400">
                        {formatDate(record.scheduledDate)} · {record.technician}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="px-5 py-10 text-center text-xs text-slate-400">
                  Aucune maintenance enregistrée.
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className={cardClass}>
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">
              Changements récents
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Journal de cette fiche
            </p>
          </div>
          <div className="p-5">
            {(changes.length ? changes : activities.slice(0, 3)).map(
              (entry, index, list) => (
                <div className="relative flex gap-3 pb-5" key={entry.id}>
                  {index < list.length - 1 && (
                    <span className="absolute top-3 left-[5px] h-full w-px bg-slate-200" />
                  )}
                  <span className="relative mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-indigo-500 bg-white" />
                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      {entry.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">
                      {entry.description}
                    </p>
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      {formatDate(entry.date)} · {entry.time}
                    </p>
                  </div>
                </div>
              ),
            )}
          </div>
        </aside>
      </div>
    </>
  )
}
