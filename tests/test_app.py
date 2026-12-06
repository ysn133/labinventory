import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

from app import create_app


class InventoryTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.config = {"SQLITE_PATH": Path(directory.name) / "inventory.sqlite3"}
        self.client = create_app(self.config).test_client()

    def workspace(self):
        return self.client.get("/api/workspace").get_json()

    def create_equipment(self, **changes):
        return self.client.post("/api/equipment", json={
            "name": "Appareil de démonstration", "category": "Microscopie",
            "location": "Salle électricité", "acquisitionDate": "2025-08-17",
            "status": "Disponible", "description": "Vérification de la persistance", **changes,
        })

    def test_equipment_lifecycle_and_persistence(self):
        self.assertEqual(self.client.get("/api/health").json, {"status": "ok", "database": "sqlite"})
        self.assertEqual(len(self.workspace()["equipment"]), 9)
        response = self.create_equipment()
        self.assertEqual(response.status_code, 201)
        item = response.json
        path = f"/api/equipment/{item['id']}"
        self.assertEqual(self.client.patch(f"{path}/status", json={"status": "Hors service"}).status_code, 200)
        self.assertEqual(self.client.put(path, json={**item, "status": "Hors service", "name": "Analyseur révisé"}).status_code, 200)
        self.client = create_app(self.config).test_client()
        stored = self.workspace()
        self.assertEqual(len(stored["equipment"]), 10)
        self.assertEqual(stored["equipment"][0]["name"], "Analyseur révisé")
        self.assertEqual(stored["equipment"][0]["status"], "Hors service")
        self.assertEqual([event["type"] for event in stored["activities"][:3]], ["Modification", "Statut", "Ajout"])
        self.assertEqual({event["equipmentId"] for event in stored["activities"][:3]}, {item["id"]})
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.client.delete(path).status_code, 404)
        self.client = create_app(self.config).test_client()
        self.assertEqual(len(self.workspace()["equipment"]), 9)

    def test_category_rename_and_deletion_preserve_equipment(self):
        response = self.client.post("/api/categories", json={"name": "Instrumentation", "description": ""})
        self.assertEqual(response.status_code, 201)
        key = response.json["id"]
        self.assertEqual(self.client.post("/api/categories", json={"name": " instrumentation "}).status_code, 409)
        equipment = self.create_equipment(category="Instrumentation").json
        path = f"/api/categories/{key}"
        self.assertEqual(self.client.put(path, json={"name": "Optique"}).status_code, 200)
        self.assertEqual(self.workspace()["equipment"][0]["category"], "Optique")
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.workspace()["equipment"][0]["category"], "Optique")
        self.assertEqual(self.client.put(f"/api/equipment/{equipment['id']}", json={
            **equipment, "category": "Optique", "location": "Salle 2",
        }).status_code, 200)
        self.assertEqual(self.create_equipment(category="Optique").status_code, 400)

    def test_maintenance_lifecycle_preserves_logs(self):
        equipment = self.create_equipment().json
        path = f"/api/equipment/{equipment['id']}"
        data = {
            "equipmentId": equipment["id"], "type": "Contrôle", "technician": "Noémie",
            "scheduledDate": "2025-08-20", "description": "Essai", "status": "Planifiée",
        }
        self.assertEqual(self.client.post("/api/maintenance", json={**data, "equipmentId": "missing"}).status_code, 404)
        response = self.client.post("/api/maintenance", json=data)
        self.assertEqual(response.status_code, 201)
        key = response.json["id"]
        self.client.patch(f"/api/maintenance/{key}/status", json={"status": "Terminée"})
        self.client.put(path, json={**equipment, "name": "Nouveau nom"})
        self.client.delete(path)
        self.client = create_app(self.config).test_client()
        current = self.workspace()["maintenance"][0]
        self.assertEqual((current["id"], current["equipmentName"], current["status"]), (key, "Nouveau nom", "Terminée"))

    def test_invalid_data_rolls_back_and_repeated_status_is_idempotent(self):
        self.assertEqual(self.create_equipment(acquisitionDate="2025-02-31").status_code, 400)
        self.assertEqual(self.create_equipment(name=" ").status_code, 400)
        self.assertEqual(self.create_equipment(name="🧪" * 81).status_code, 400)
        self.assertEqual(self.create_equipment(status="Inconnu").status_code, 400)
        self.assertEqual(self.client.patch("/api/equipment/EQ-2025-001/status", json={"status": "Disponible"}).status_code, 200)
        self.assertEqual(len(self.workspace()["activities"]), 5)
        self.assertEqual(len(self.workspace()["equipment"]), 9)
        self.assertEqual(self.client.get("/api/workspace").headers["Cache-Control"], "no-store")
        self.assertEqual(self.client.get("/api/missing").status_code, 404)

    def test_settings_and_empty_initialization(self):
        self.client = create_app({**self.config, "SEED_DEMO": False}).test_client()
        state = self.workspace()
        self.assertEqual(state["equipment"], [])
        self.assertEqual(state["categories"], [])
        settings = {**state["settings"], "manager": "Sophie", "compact": False, "notifications": False, "dateFormat": "iso"}
        self.assertEqual(self.client.put("/api/settings", json={**settings, "compact": 1}).status_code, 400)
        self.assertEqual(self.client.put("/api/settings", json=settings).status_code, 200)
        self.client = create_app(self.config).test_client()
        self.assertEqual(self.workspace()["equipment"], [])
        self.assertEqual(self.workspace()["settings"], settings)

    def test_concurrent_requests_allocate_unique_ids(self):
        app = create_app(self.config)
        def create(index):
            response = app.test_client().post("/api/equipment", json={
                "name": f"Équipement {index}", "category": "Microscopie", "location": "Salle",
                "acquisitionDate": "2025-08-17", "status": "Disponible", "description": "Test",
            })
            self.assertEqual(response.status_code, 201)
            return response.json["id"]

        with ThreadPoolExecutor(max_workers=4) as pool:
            ids = list(pool.map(create, range(8)))
        self.assertEqual(len(set(ids)), 8)
        self.assertEqual(len(self.workspace()["equipment"]), 17)
        self.assertEqual(len(self.workspace()["activities"]), 13)


if __name__ == "__main__":
    unittest.main()
