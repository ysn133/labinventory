import type {
  EquipmentInput,
  EquipmentStatus,
  MaintenanceInput,
  MaintenanceStatus,
  Settings,
  Workspace,
} from "../types"

async function request<T>(
  path: string,
  method = "GET",
  body?: object,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(
      data?.error ?? `Le serveur est indisponible (${response.status}).`,
    )
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export const api = {
  workspace: () => request<Workspace>("/workspace"),
  equipment: {
    create: (input: EquipmentInput) => request("/equipment", "POST", input),
    update: (id: string, input: EquipmentInput) =>
      request(`/equipment/${id}`, "PUT", input),
    updateStatus: (id: string, status: EquipmentStatus) =>
      request(`/equipment/${id}/status`, "PATCH", { status }),
    delete: (id: string) => request(`/equipment/${id}`, "DELETE"),
  },
  categories: {
    create: (name: string, description: string) =>
      request("/categories", "POST", { name, description }),
    update: (id: string, name: string, description: string) =>
      request(`/categories/${id}`, "PUT", { name, description }),
    delete: (id: string) => request(`/categories/${id}`, "DELETE"),
  },
  maintenance: {
    create: (input: MaintenanceInput) => request("/maintenance", "POST", input),
    updateStatus: (id: string, status: MaintenanceStatus) =>
      request(`/maintenance/${id}/status`, "PATCH", { status }),
  },
  settings: {
    save: (settings: Settings) =>
      request<Settings>("/settings", "PUT", settings),
  },
}
