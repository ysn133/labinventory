import { FormEvent, useState } from "react"
import type { Settings } from "../types"
import { Building2, Check, MonitorCog, Save } from "lucide-react"
import {
  buttonPrimary,
  cardClass,
  inputClass,
  PageHeader,
} from "../components/ui"

export default function SettingsPage({
  busy,
  settings,
  onSave,
}: {
  busy: boolean
  settings: Settings
  onSave: (settings: Settings) => Promise<boolean>
}) {
  const [saved, setSaved] = useState(false)
  const [compact, setCompact] = useState(settings.compact)
  const [notifications, setNotifications] = useState(settings.notifications)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(false)
    const data = new FormData(event.currentTarget)
    const success = await onSave({
      labName: String(data.get("labName")),
      university: String(data.get("university")),
      manager: String(data.get("manager")),
      email: String(data.get("email")),
      phone: String(data.get("phone")),
      compact,
      notifications,
      dateFormat: data.get("dateFormat") as Settings["dateFormat"],
    })
    setSaved(success)
  }

  return (
    <>
      <PageHeader
        description="Configurez les informations générales et les préférences d’affichage."
        eyebrow="Configuration"
        title="Paramètres"
      />
      <form
        className="grid gap-5 xl:grid-cols-[1fr_0.75fr]"
        onSubmit={save}
        onChange={() => setSaved(false)}
      >
        <section className={cardClass}>
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Building2 className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Informations du laboratoire
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Coordonnées affichées dans l’application
              </p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nom du laboratoire
              </span>
              <input
                className={inputClass}
                name="labName"
                defaultValue={settings.labName}
                required
              />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Université
              </span>
              <input
                className={inputClass}
                name="university"
                defaultValue={settings.university}
              />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Responsable
              </span>
              <input
                className={inputClass}
                name="manager"
                defaultValue={settings.manager}
              />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Adresse électronique
              </span>
              <input
                className={inputClass}
                name="email"
                defaultValue={settings.email}
                type="email"
              />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Téléphone
              </span>
              <input
                className={inputClass}
                name="phone"
                defaultValue={settings.phone}
              />
            </label>
          </div>
        </section>

        <section className={cardClass}>
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <MonitorCog className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Préférences d’affichage
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Personnalisez votre espace de travail
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 px-5">
            <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
              <span>
                <span className="block text-xs font-semibold text-slate-700">
                  Affichage compact
                </span>
                <span className="mt-1 block text-[11px] text-slate-500">
                  Réduire l’espacement dans les tableaux
                </span>
              </span>
              <button
                aria-label="Affichage compact"
                className={`relative h-6 w-11 rounded-full transition ${
                  compact ? "bg-indigo-600" : "bg-slate-200"
                }`}
                aria-pressed={compact}
                onClick={() => {
                  setCompact(!compact)
                  setSaved(false)
                }}
                type="button"
              >
                <span
                  className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${
                    compact ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
              <span>
                <span className="block text-xs font-semibold text-slate-700">
                  Alertes de maintenance
                </span>
                <span className="mt-1 block text-[11px] text-slate-500">
                  Afficher les rappels dans la barre supérieure
                </span>
              </span>
              <button
                aria-label="Alertes de maintenance"
                className={`relative h-6 w-11 rounded-full transition ${
                  notifications ? "bg-indigo-600" : "bg-slate-200"
                }`}
                aria-pressed={notifications}
                onClick={() => {
                  setNotifications(!notifications)
                  setSaved(false)
                }}
                type="button"
              >
                <span
                  className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${
                    notifications ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </label>
            <label className="block py-4">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Format de date
              </span>
              <select
                className={inputClass}
                name="dateFormat"
                defaultValue={settings.dateFormat}
              >
                <option value="fr">JJ/MM/AAAA</option>
                <option value="iso">AAAA-MM-JJ</option>
              </select>
            </label>
          </div>
        </section>
        <div className="flex justify-end xl:col-span-2">
          <button className={buttonPrimary} disabled={busy} type="submit">
            {saved ? (
              <Check className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saved ? "Paramètres enregistrés" : "Enregistrer les paramètres"}
          </button>
        </div>
      </form>
    </>
  )
}
