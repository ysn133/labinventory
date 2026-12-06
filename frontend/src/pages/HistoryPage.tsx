import { useDateFormat } from "../services/dates"
import { useMemo, useState } from "react"
import {
  CalendarDays,
  FilePenLine,
  FlaskConical,
  Plus,
  Search,
  Trash2,
  Wrench,
} from "lucide-react"
import type { Activity, ActivityType } from "../types"
import { cardClass, inputClass, PageHeader } from "../components/ui"

const typeStyles: Record<ActivityType, { color: string; icon: typeof Plus }> = {
  Ajout: { color: "bg-emerald-50 text-emerald-600", icon: Plus },
  Modification: {
    color: "bg-blue-50 text-blue-600",
    icon: FilePenLine,
  },
  Statut: { color: "bg-indigo-50 text-indigo-600", icon: FlaskConical },
  Maintenance: { color: "bg-amber-50 text-amber-600", icon: Wrench },
  Suppression: { color: "bg-rose-50 text-rose-600", icon: Trash2 },
}

export default function HistoryPage({
  activities,
}: {
  activities: Activity[]
}) {
  const formatDate = useDateFormat()
  const [type, setType] = useState("Tous")
  const [date, setDate] = useState("")
  const [query, setQuery] = useState("")
  const visible = useMemo(
    () =>
      activities.filter(
        (item) =>
          (type === "Tous" || item.type === type) &&
          (!date || item.date === date) &&
          (!query ||
            `${item.title} ${item.description}`
              .toLocaleLowerCase("fr")
              .includes(query.toLocaleLowerCase("fr"))),
      ),
    [activities, date, query, type],
  )

  return (
    <>
      <PageHeader
        description="Consultez la chronologie complète des actions et changements du laboratoire."
        eyebrow="Journal d’activité"
        title="Historique"
      />
      <section className={cardClass}>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3">
          <label className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pl-9`}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher une activité..."
              value={query}
            />
          </label>
          <select
            className={inputClass}
            onChange={(event) => setType(event.target.value)}
            value={type}
          >
            <option>Tous</option>
            <option>Ajout</option>
            <option>Modification</option>
            <option>Statut</option>
            <option>Maintenance</option>
            <option>Suppression</option>
          </select>
          <label className="relative">
            <CalendarDays className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pl-9`}
              onChange={(event) => setDate(event.target.value)}
              type="date"
              value={date}
            />
          </label>
        </div>
        <div className="p-5 sm:p-6">
          <div className="relative">
            <span className="absolute top-4 bottom-4 left-[17px] w-px bg-slate-200" />
            <div className="space-y-5">
              {visible.map((item) => {
                const config = typeStyles[item.type]
                const Icon = config.icon
                return (
                  <article className="relative flex gap-4" key={item.id}>
                    <span
                      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-4 ring-white ${config.color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-xs font-bold text-slate-800">
                              {item.title}
                            </h2>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-slate-500 ring-1 ring-slate-200">
                              {item.type}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-500">
                            {item.description}
                          </p>
                        </div>
                        <time className="text-[10px] text-slate-400">
                          {formatDate(item.date)} · {item.time}
                        </time>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
          {!visible.length && (
            <p className="py-12 text-center text-xs text-slate-400">
              Aucune activité ne correspond aux filtres.
            </p>
          )}
        </div>
      </section>
    </>
  )
}
