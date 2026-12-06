export type EquipmentStatus = "Disponible" | "En utilisation" | "En maintenance" | "Hors service"

export type Equipment = {
  id: string
  name: string
  category: string
  location: string
  acquisitionDate: string
  status: EquipmentStatus
  description: string
  icon: string
  image?: string
}

export type Category = {
  id: string
  name: string
  icon: string
  color: string
  description: string
}

export type MaintenanceStatus = "Planifiée" | "En cours" | "Terminée"

export type Maintenance = {
  id: string
  equipmentId: string
  equipmentName: string
  type: string
  description: string
  scheduledDate: string
  technician: string
  status: MaintenanceStatus
}

export type ActivityType = "Ajout" | "Modification" | "Statut" | "Maintenance" | "Suppression"

export type Activity = {
  id: string
  type: ActivityType
  title: string
  description: string
  date: string
  time: string
  equipmentId?: string
}

export type EquipmentInput = Omit<Equipment, "id" | "icon" | "image">
export type MaintenanceInput = Omit<Maintenance, "id" | "equipmentName">

export type Settings = {
  labName: string
  university: string
  manager: string
  email: string
  phone: string
  compact: boolean
  notifications: boolean
  dateFormat: "fr" | "iso"
}

export type Workspace = {
  equipment: Equipment[]
  categories: Category[]
  maintenance: Maintenance[]
  activities: Activity[]
  settings: Settings
  database: "azure-sql" | "sqlite"
}
