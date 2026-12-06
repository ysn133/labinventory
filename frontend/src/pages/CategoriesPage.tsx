import { FormEvent, useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import type { Category, Equipment } from "../types"
import {
  buttonPrimary,
  cardClass,
  EquipmentIcon,
  inputClass,
  Modal,
  PageHeader,
} from "../components/ui"

export default function CategoriesPage({
  busy,
  categories,
  equipment,
  onCreate,
  onUpdate,
  onDelete,
}: {
  busy: boolean
  categories: Category[]
  equipment: Equipment[]
  onCreate: (name: string, description: string) => Promise<boolean>
  onUpdate: (id: string, name: string, description: string) => Promise<boolean>
  onDelete: (category: Category) => void
}) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get("name"))
    const description = String(data.get("description"))
    const saved = await (editing
      ? onUpdate(editing.id, name, description)
      : onCreate(name, description))
    if (saved) {
      setOpen(false)
      setEditing(null)
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <button
            className={buttonPrimary}
            onClick={() => {
              setEditing(null)
              setOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            Nouvelle catégorie
          </button>
        }
        description="Organisez les équipements en groupes cohérents pour faciliter leur suivi."
        eyebrow="Organisation"
        title="Catégories"
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((category, index) => {
          const count = equipment.filter(
            (item) => item.category === category.name,
          ).length
          const tones = [
            "bg-indigo-50 text-indigo-600",
            "bg-blue-50 text-blue-600",
            "bg-violet-50 text-violet-600",
            "bg-emerald-50 text-emerald-600",
            "bg-amber-50 text-amber-600",
            "bg-cyan-50 text-cyan-600",
          ]
          return (
            <article
              className={`${cardClass} group p-5 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md hover:shadow-slate-200/50`}
              key={category.id}
            >
              <div className="flex items-start justify-between">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[index % tones.length]}`}
                >
                  <EquipmentIcon type={category.icon} />
                </span>
                <div className="flex opacity-70 transition group-hover:opacity-100">
                  <button
                    aria-label={`Modifier ${category.name}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    onClick={() => {
                      setEditing(category)
                      setOpen(true)
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    aria-label={`Supprimer ${category.name}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => onDelete(category)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <h2 className="mt-5 text-sm font-bold text-slate-900">
                {category.name}
              </h2>
              <p className="mt-1.5 min-h-9 text-xs leading-5 text-slate-500">
                {category.description}
              </p>
              <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-2xl font-bold tracking-tight text-slate-950">
                    {count}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    équipement{count !== 1 ? "s" : ""}
                  </p>
                </div>
                <div className="flex -space-x-2">
                  {equipment
                    .filter((item) => item.category === category.name)
                    .slice(0, 3)
                    .map((item) => (
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-slate-500"
                        key={item.id}
                      >
                        <EquipmentIcon className="h-3 w-3" type={item.icon} />
                      </span>
                    ))}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      <Modal
        description="Définissez un libellé clair pour classer les équipements."
        onClose={() => {
          if (!busy) setOpen(false)
        }}
        open={open}
        title={editing ? "Modifier la catégorie" : "Créer une catégorie"}
      >
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nom
            </span>
            <input
              className={inputClass}
              defaultValue={editing?.name}
              name="name"
              placeholder="Ex. Imagerie"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Description
            </span>
            <textarea
              className={`${inputClass} h-24 resize-none py-2.5`}
              defaultValue={editing?.description}
              name="description"
              placeholder="Décrivez les équipements de cette catégorie..."
              required
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700"
              disabled={busy}
              onClick={() => setOpen(false)}
              type="button"
            >
              Annuler
            </button>
            <button className={buttonPrimary} disabled={busy} type="submit">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}
