import { useDateFormat } from "../services/dates"
import { FormEvent, useState } from "react"
import { CalendarClock, CheckCircle2, Plus, Wrench } from "lucide-react"
import type {
  Equipment,
  Maintenance,
  MaintenanceInput,
  MaintenanceStatus,
} from "../types"
import {
  buttonPrimary,
  cardClass,
  EquipmentIcon,
  inputClass,
  Modal,
  PageHeader,
} from "../components/ui"

const statusStyles: Record<MaintenanceStatus, string> = {
  Planifiée: "bg-blue-50 text-blue-700",
  "En cours": "bg-amber-50 text-amber-700",
  Terminée: "bg-emerald-50 text-emerald-700",
}

export default function MaintenancePage({
  busy,
  maintenance,
  equipment,
  onCreate,
  onStatusChange,
}: {
  busy: boolean
  maintenance: Maintenance[]
  equipment: Equipment[]
  onCreate: (input: MaintenanceInput) => Promise<boolean>
  onStatusChange: (id: string, status: MaintenanceStatus) => void
}) {
  const formatDate = useDateFormat()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<"Actives" | "Planifiées" | "Terminées">(
    "Actives",
  )
  const visible = maintenance.filter((item) => {
    if (tab === "Actives") return item.status === "En cours"
    if (tab === "Planifiées") return item.status === "Planifiée"
    return item.status === "Terminée"
  })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const status = String(data.get("status")) as MaintenanceStatus
    const saved = await onCreate({
      equipmentId: String(data.get("equipmentId")),
      type: String(data.get("type")),
      description: String(data.get("description")),
      scheduledDate: String(data.get("scheduledDate")),
      technician: String(data.get("technician")),
      status,
    })
    if (saved) {
      setTab(
        {
          "En cours": "Actives",
          Planifiée: "Planifiées",
          Terminée: "Terminées",
        }[status] as typeof tab,
      )
      setOpen(false)
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <button
            className={buttonPrimary}
            onClick={() => setOpen(true)}
            disabled={!equipment.length}
            title={
              equipment.length ? undefined : "Ajoutez d’abord un équipement"
            }
          >
            <Plus className="h-4 w-4" />
            Planifier une opération
          </button>
        }
        description="Planifiez, suivez et documentez les interventions sur le parc matériel."
        eyebrow="Suivi technique"
        title="Maintenance"
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "En cours",
            value: maintenance.filter((item) => item.status === "En cours")
              .length,
            icon: Wrench,
            tone: "bg-amber-50 text-amber-600",
          },
          {
            label: "Planifiées",
            value: maintenance.filter((item) => item.status === "Planifiée")
              .length,
            icon: CalendarClock,
            tone: "bg-blue-50 text-blue-600",
          },
          {
            label: "Terminées",
            value: maintenance.filter((item) => item.status === "Terminée")
              .length,
            icon: CheckCircle2,
            tone: "bg-emerald-50 text-emerald-600",
          },
        ].map((stat) => {
          const Icon = stat.icon
          return (
            <div
              className={`${cardClass} flex items-center gap-3.5 p-4`}
              key={stat.label}
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-xl font-bold text-slate-950">{stat.value}</p>
                <p className="text-xs text-slate-500">{stat.label}</p>
              </div>
            </div>
          )
        })}
      </div>
      <section className={cardClass}>
        <div className="flex gap-1 overflow-x-auto border-b border-slate-100 p-3">
          {(["Actives", "Planifiées", "Terminées"] as const).map((entry) => (
            <button
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === entry
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
              key={entry}
              onClick={() => setTab(entry)}
            >
              {entry}
            </button>
          ))}
        </div>
        <div className="divide-y divide-slate-100">
          {visible.map((item) => {
            const eq = equipment.find((entry) => entry.id === item.equipmentId)
            return (
              <article
                className="grid gap-4 p-5 lg:grid-cols-[1.2fr_1.4fr_0.8fr_auto] lg:items-center"
                key={item.id}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <EquipmentIcon type={eq?.icon ?? "flask"} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {item.equipmentName}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {item.id} · {item.type}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-5 text-slate-500">
                  {item.description}
                </p>
                <div className="text-xs">
                  <p className="font-semibold text-slate-700">
                    {formatDate(item.scheduledDate)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {item.technician}
                  </p>
                </div>
                <select
                  aria-label={`Modifier l’état de l’opération ${item.id}`}
                  disabled={busy}
                  className={`h-8 rounded-lg border-0 px-2 text-[11px] font-semibold outline-none ${statusStyles[item.status]}`}
                  onChange={(event) =>
                    onStatusChange(
                      item.id,
                      event.target.value as MaintenanceStatus,
                    )
                  }
                  value={item.status}
                >
                  <option>Planifiée</option>
                  <option>En cours</option>
                  <option>Terminée</option>
                </select>
              </article>
            )
          })}
          {!visible.length && (
            <p className="py-14 text-center text-xs text-slate-400">
              Aucune opération dans cette section.
            </p>
          )}
        </div>
      </section>

      <Modal
        description="Enregistrez une intervention et assignez-la à un équipement."
        onClose={() => {
          if (!busy) setOpen(false)
        }}
        open={open}
        size="lg"
        title="Nouvelle opération de maintenance"
      >
        <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Équipement
            </span>
            <select className={inputClass} name="equipmentId">
              {equipment.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.id}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Type d’opération
            </span>
            <input
              className={inputClass}
              name="type"
              placeholder="Maintenance préventive"
              required
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Technicien
            </span>
            <input
              className={inputClass}
              name="technician"
              placeholder="Nom ou prestataire"
              required
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Date prévue
            </span>
            <input
              className={inputClass}
              name="scheduledDate"
              required
              type="date"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              État
            </span>
            <select className={inputClass} name="status">
              <option>Planifiée</option>
              <option>En cours</option>
              <option>Terminée</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Description
            </span>
            <textarea
              className={`${inputClass} h-24 resize-none py-2.5`}
              name="description"
              required
            />
          </label>
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700"
              disabled={busy}
              onClick={() => setOpen(false)}
              type="button"
            >
              Annuler
            </button>
            <button className={buttonPrimary} disabled={busy} type="submit">
              Enregistrer l’opération
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}
