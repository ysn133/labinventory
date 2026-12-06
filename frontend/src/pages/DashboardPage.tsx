import { useDateFormat } from "../services/dates"
import {
  ArrowRight,
  Boxes,
  CircleCheck,
  Clock3,
  FlaskConical,
  Plus,
  Wrench,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type {
  Activity,
  Equipment,
  EquipmentStatus,
  Maintenance,
} from "../types"
import {
  cardClass,
  EquipmentIcon,
  STATUS_COLORS,
  StatusBadge,
} from "../components/ui"

const activityStyles = {
  Ajout: "bg-emerald-50 text-emerald-600",
  Modification: "bg-blue-50 text-blue-600",
  Statut: "bg-indigo-50 text-indigo-600",
  Maintenance: "bg-amber-50 text-amber-600",
  Suppression: "bg-rose-50 text-rose-600",
}

export default function DashboardPage({
  equipment,
  maintenance,
  activities,
  manager,
  onAdd,
  onInventory,
  onMaintenance,
  onHistory,
  onDetails,
}: {
  equipment: Equipment[]
  maintenance: Maintenance[]
  activities: Activity[]
  manager: string
  onAdd: () => void
  onInventory: () => void
  onMaintenance: () => void
  onHistory: () => void
  onDetails: (item: Equipment) => void
}) {
  const formatDate = useDateFormat()
  const count = (status: EquipmentStatus) =>
    equipment.filter((item) => item.status === status).length
  const statusData = ([
    "Disponible",
    "En utilisation",
    "En maintenance",
    "Hors service",
  ] as EquipmentStatus[]).map((name) => ({ name, value: count(name) }))
  const categoryData = Array.from(
    new Set(equipment.map((item) => item.category)),
  ).map((name) => ({
    name,
    value: equipment.filter((item) => item.category === name).length,
  }))
  const activeMaintenance = maintenance.filter(
    (item) => item.status !== "Terminée",
  )

  const month = new Date().toISOString().slice(0, 7)
  const addedThisMonth = activities.filter(
    (item) =>
      item.type === "Ajout" && item.equipmentId && item.date.startsWith(month),
  ).length
  const stats = [
    {
      label: "Total des équipements",
      value: equipment.length,
      detail: `+${addedThisMonth} ce mois`,
      icon: Boxes,
      style: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Disponibles",
      value: count("Disponible"),
      detail: `${Math.round((count("Disponible") / (equipment.length || 1)) * 100)} % du parc`,
      icon: CircleCheck,
      style: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "En utilisation",
      value: count("En utilisation"),
      detail: "Activité en cours",
      icon: Clock3,
      style: "bg-blue-50 text-blue-600",
    },
    {
      label: "En maintenance",
      value: count("En maintenance"),
      detail: "Action requise",
      icon: Wrench,
      style: "bg-amber-50 text-amber-600",
    },
  ]

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-[11px] font-bold tracking-[0.14em] text-indigo-600 uppercase">
            Vue d’ensemble
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Bonjour{manager && `, ${manager.split(/\s+/)[0]}`}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Voici l’état de votre parc d’équipements aujourd’hui.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            onClick={onInventory}
          >
            <Boxes className="h-4 w-4" />
            Voir l’inventaire
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            onClick={onAdd}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Ajouter</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div className={`${cardClass} p-4.5`} key={stat.label}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-slate-950">
                    {stat.value}
                  </p>
                </div>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.style}`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </span>
              </div>
              <p className="mt-3 text-[11px] font-medium text-slate-400">
                {stat.detail}
              </p>
            </div>
          )
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[0.9fr_1.35fr]">
        <section className={`${cardClass} p-5`}>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Répartition par état
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              État actuel du parc matériel
            </p>
          </div>
          <div className="mt-2 grid items-center sm:grid-cols-[1fr_0.9fr] xl:grid-cols-1 2xl:grid-cols-[1fr_0.9fr]">
            <div className="relative h-52 min-w-0">
              <ResponsiveContainer height="100%" width="100%">
                <PieChart>
                  <Pie
                    cx="50%"
                    cy="50%"
                    data={statusData}
                    dataKey="value"
                    innerRadius={57}
                    outerRadius={78}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {statusData.map((entry) => (
                      <Cell fill={STATUS_COLORS[entry.name]} key={entry.name} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      fontSize: 12,
                      boxShadow: "0 8px 24px rgba(15,23,42,.08)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-slate-950">
                  {equipment.length}
                </span>
                <span className="text-[10px] text-slate-400">équipements</span>
              </div>
            </div>
            <div className="space-y-2.5">
              {statusData.map((entry) => (
                <div
                  className="flex items-center gap-2 text-xs"
                  key={entry.name}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[entry.name] }}
                  />
                  <span className="text-slate-500">{entry.name}</span>
                  <span className="ml-auto font-semibold text-slate-800">
                    {entry.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={`${cardClass} p-5`}>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Équipements par catégorie
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Répartition des ressources du laboratoire
            </p>
          </div>
          <div className="mt-5 h-[230px]">
            <ResponsiveContainer height="100%" width="100%">
              <BarChart data={categoryData} margin={{ left: -24, right: 4 }}>
                <CartesianGrid
                  stroke="#eef2f7"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  axisLine={false}
                  dataKey="name"
                  fontSize={10}
                  tick={{ fill: "#64748b" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  fontSize={10}
                  tick={{ fill: "#94a3b8" }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="#6366f1"
                  radius={[5, 5, 0, 0]}
                  barSize={30}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <section className={cardClass}>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Maintenance à suivre
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Interventions en cours et planifiées
              </p>
            </div>
            <button
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              onClick={onMaintenance}
            >
              Tout voir
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {activeMaintenance.slice(0, 3).map((maintenance) => {
              const item = equipment.find(
                (entry) => entry.id === maintenance.equipmentId,
              )
              return (
                <button
                  className="flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition hover:bg-slate-50/70"
                  key={maintenance.id}
                  onClick={() => (item ? onDetails(item) : onMaintenance())}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <EquipmentIcon type={item?.icon ?? "flask"} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-800">
                      {maintenance.equipmentName}
                    </span>
                    <span className="mt-1 block truncate text-[11px] text-slate-500">
                      {maintenance.type} ·{" "}
                      {formatDate(maintenance.scheduledDate)}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                      maintenance.status === "En cours"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    {maintenance.status}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className={cardClass}>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Activité récente
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Dernières actions enregistrées
              </p>
            </div>
            <button
              aria-label="Voir l’historique"
              className="rounded p-1 text-slate-400 hover:text-indigo-600"
              onClick={onHistory}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {activities.slice(0, 4).map((entry) => (
              <div className="flex gap-3 px-5 py-3.5" key={entry.id}>
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${activityStyles[entry.type]}`}
                >
                  {entry.type === "Maintenance" ? (
                    <Wrench className="h-3.5 w-3.5" />
                  ) : entry.type === "Ajout" ? (
                    <Plus className="h-3.5 w-3.5" />
                  ) : (
                    <FlaskConical className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {entry.title}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {entry.description}
                  </p>
                </div>
                <span className="ml-auto shrink-0 text-[10px] text-slate-400">
                  {entry.time}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
