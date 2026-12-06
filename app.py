import os
from datetime import date, datetime, timezone
from pathlib import Path
from unicodedata import normalize
from uuid import uuid4

from flask import Flask, abort, jsonify, request
from werkzeug.exceptions import HTTPException

from backend.database import Database, SETTINGS, insert, rows, update

EQUIPMENT_STATUSES = ("Disponible", "En utilisation", "En maintenance", "Hors service")
MAINTENANCE_STATUSES = ("Planifiée", "En cours", "Terminée")
ROOT = Path(__file__).resolve().parent


def text_field(data, key, limit, required=True):
    value = data.get(key, "")
    if isinstance(value, str):
        value = value.strip()
        # Azure SQL NVARCHAR limits are measured in UTF-16 code units.
        try:
            size = len(value.encode("utf-16-le")) // 2
        except UnicodeEncodeError:
            size = limit + 1
        if size <= limit and (value or not required) and "\x00" not in value:
            return value
    abort(400, description=f"Valeur invalide pour « {key} » (maximum {limit} caractères).")


def date_field(data, key):
    value = text_field(data, key, 10)
    try:
        if date.fromisoformat(value).isoformat() == value:
            return value
    except ValueError:
        pass
    abort(400, description=f"Date invalide pour « {key} ».")


def choice(data, key, allowed):
    value = data.get(key)
    if value not in allowed:
        abort(400, description=f"Valeur invalide pour « {key} ».")
    return value


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, description="Un objet JSON est attendu.")
    return data


def record(cursor, table, key):
    found = rows(cursor, f"SELECT * FROM {table} WHERE id = ?", (key,))
    if not found:
        abort(404, description="Cet élément est introuvable.")
    return found[0]


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def new_id(prefix):
    return f"{prefix}-{uuid4().hex[:16].upper()}"


def public(row):
    return {key: value for key, value in row.items() if key != "sortKey" and value is not None}


def activity(cursor, kind, title, description, equipment_id=None):
    now = timestamp()
    insert(cursor, "activities", {
        "id": new_id("ACT"), "type": kind, "title": title, "description": description,
        "date": now[:10], "time": now[11:16], "equipmentId": equipment_id, "sortKey": now,
    })


def normalized_name(value):
    return normalize("NFKC", value).casefold()


def equipment_input(cursor, data, current=None):
    category = text_field(data, "category", 120)
    matching = rows(cursor, "SELECT name, icon FROM categories WHERE name = ?", (category,))
    if matching:
        category, icon = matching[0]["name"], matching[0]["icon"]
    elif current and category == current["category"]:
        icon = current["icon"]
    else:
        abort(400, description="Sélectionnez une catégorie existante.")
    return {
        "name": text_field(data, "name", 160),
        "category": category,
        "location": text_field(data, "location", 200),
        "acquisitionDate": date_field(data, "acquisitionDate"),
        "status": choice(data, "status", EQUIPMENT_STATUSES),
        "description": text_field(data, "description", 2000),
        "icon": icon,
    }


def settings_response(row):
    data = {key: row[key] for key in SETTINGS}
    for key in ("compact", "notifications"):
        data[key] = bool(data[key])
    return data


def create_app(config=None):
    app = Flask(__name__, static_folder=str(ROOT / "frontend" / "dist"), static_url_path="")
    app.config.from_mapping(
        SQLITE_PATH=os.environ.get("LABINVENTORY_SQLITE_PATH", ROOT / "instance" / "labinventory.sqlite3"),
        SQL_CONNECTION_STRING=os.environ.get("LABINVENTORY_SQL_CONNECTION_STRING"),
        SEED_DEMO=os.environ.get("LABINVENTORY_SEED_DEMO", "1") == "1",
        MAX_CONTENT_LENGTH=32 * 1024,
    )
    app.config.update(config or {})
    if os.environ.get("WEBSITE_SITE_NAME") and not app.config["SQL_CONNECTION_STRING"]:
        raise RuntimeError("Azure App Service requires LABINVENTORY_SQL_CONNECTION_STRING.")

    db = Database(app.config["SQLITE_PATH"], app.config["SQL_CONNECTION_STRING"], app.config["SEED_DEMO"])

    @app.get("/")
    def home():
        return app.send_static_file("index.html")

    @app.before_request
    def prepare_api():
        if request.path.startswith("/api/") and request.endpoint not in (None, "static"):
            db.initialize()

    @app.after_request
    def prevent_api_caching(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(HTTPException)
    def http_error(error):
        if request.path.startswith("/api/"):
            return jsonify(error=error.description), error.code
        return error

    def database_error(error):
        app.logger.error("Database operation failed (%s)", type(error).__name__)
        return jsonify(error="Base de données indisponible. Réessayez dans un instant."), 503

    for error in db.errors:
        app.register_error_handler(error, database_error)

    @app.get("/api/health")
    def health():
        with db.transaction() as cursor:
            record(cursor, "settings", 1)
        return {"status": "ok", "database": db.kind}

    @app.get("/api/workspace")
    def workspace():
        with db.transaction() as cursor:
            result = {}
            for table in ("equipment", "categories", "maintenance", "activities"):
                direction = "ASC" if table == "categories" else "DESC"
                entries = rows(cursor, f"SELECT * FROM {table} ORDER BY sortKey {direction}, id")
                result[table] = [public(entry) for entry in entries]
            result["settings"] = settings_response(record(cursor, "settings", 1))
            result["database"] = db.kind
        return result

    @app.post("/api/equipment")
    def add_equipment():
        data = body()
        with db.transaction(write=True) as cursor:
            item = equipment_input(cursor, data)
            item.update(id=new_id("EQ"), sortKey=timestamp())
            insert(cursor, "equipment", item)
            activity(cursor, "Ajout", "Nouvel équipement ajouté", f"{item['name']} · {item['id']}", item["id"])
        return public(item), 201

    @app.route("/api/equipment/<key>", methods=["PUT", "DELETE"])
    def edit_equipment(key):
        with db.transaction(write=True) as cursor:
            item = record(cursor, "equipment", key)
            key = item["id"]
            if request.method == "DELETE":
                cursor.execute("DELETE FROM equipment WHERE id = ?", (key,))
                activity(cursor, "Suppression", "Équipement supprimé", f"{item['name']} · {key}", key)
                return "", 204
            changes = equipment_input(cursor, body(), item)
            update(cursor, "equipment", key, changes)
            cursor.execute("UPDATE maintenance SET equipmentName = ? WHERE equipmentId = ?", (changes["name"], key))
            activity(cursor, "Modification", "Fiche équipement modifiée", changes["name"], key)
            if changes["status"] != item["status"]:
                activity(cursor, "Statut", "Statut mis à jour", f"{changes['name']} passé à « {changes['status']} »", key)
            item.update(changes)
        return public(item)

    @app.patch("/api/equipment/<key>/status")
    def equipment_status(key):
        status = choice(body(), "status", EQUIPMENT_STATUSES)
        with db.transaction(write=True) as cursor:
            item = record(cursor, "equipment", key)
            if status != item["status"]:
                update(cursor, "equipment", item["id"], {"status": status})
                activity(cursor, "Statut", "Statut mis à jour", f"{item['name']} passé à « {status} »", item["id"])
                item["status"] = status
        return public(item)

    def category_fields(cursor, key=None):
        data = body()
        name = text_field(data, "name", 120)
        for candidate in rows(cursor, "SELECT id, name FROM categories"):
            if candidate["id"] != key and normalized_name(candidate["name"]) == normalized_name(name):
                abort(409, description="Une catégorie porte déjà ce nom.")
        return {"name": name, "description": text_field(data, "description", 2000, required=False)}

    @app.post("/api/categories")
    def add_category():
        with db.transaction(write=True) as cursor:
            item = category_fields(cursor)
            item.update(id=new_id("CAT"), sortKey=timestamp(), icon="flask", color="blue")
            insert(cursor, "categories", item)
            activity(cursor, "Ajout", "Catégorie ajoutée", item["name"])
        return public(item), 201

    @app.route("/api/categories/<key>", methods=["PUT", "DELETE"])
    def edit_category(key):
        with db.transaction(write=True) as cursor:
            item = record(cursor, "categories", key)
            key = item["id"]
            if request.method == "DELETE":
                cursor.execute("DELETE FROM categories WHERE id = ?", (key,))
                activity(cursor, "Suppression", "Catégorie supprimée", item["name"])
                return "", 204
            changes = category_fields(cursor, key)
            update(cursor, "categories", key, changes)
            cursor.execute("UPDATE equipment SET category = ? WHERE category = ?", (changes["name"], item["name"]))
            activity(cursor, "Modification", "Catégorie modifiée", changes["name"])
            item.update(changes)
        return public(item)

    @app.post("/api/maintenance")
    def add_maintenance():
        data = body()
        equipment_id = text_field(data, "equipmentId", 64)
        with db.transaction(write=True) as cursor:
            equipment = record(cursor, "equipment", equipment_id)
            item = {
                "id": new_id("MNT"), "equipmentId": equipment["id"], "equipmentName": equipment["name"],
                "type": text_field(data, "type", 160), "description": text_field(data, "description", 2000),
                "scheduledDate": date_field(data, "scheduledDate"),
                "technician": text_field(data, "technician", 160),
                "status": choice(data, "status", MAINTENANCE_STATUSES), "sortKey": timestamp(),
            }
            insert(cursor, "maintenance", item)
            activity(cursor, "Maintenance", "Maintenance enregistrée", f"{item['equipmentName']} · {item['id']}", equipment["id"])
        return public(item), 201

    @app.patch("/api/maintenance/<key>/status")
    def maintenance_status(key):
        status = choice(body(), "status", MAINTENANCE_STATUSES)
        with db.transaction(write=True) as cursor:
            item = record(cursor, "maintenance", key)
            if status != item["status"]:
                update(cursor, "maintenance", item["id"], {"status": status})
                activity(cursor, "Maintenance", "Statut de maintenance mis à jour",
                         f"{item['equipmentName']} · {item['id']} · {status}", item["equipmentId"])
                item["status"] = status
        return public(item)

    @app.put("/api/settings")
    def save_settings():
        data = body()
        settings = {
            "labName": text_field(data, "labName", 160),
            "university": text_field(data, "university", 160, required=False),
            "manager": text_field(data, "manager", 160, required=False),
            "email": text_field(data, "email", 254, required=False),
            "phone": text_field(data, "phone", 60, required=False),
            "compact": choice(data, "compact", (True, False)),
            "notifications": choice(data, "notifications", (True, False)),
            "dateFormat": choice(data, "dateFormat", ("fr", "iso")),
        }
        if not all(type(settings[key]) is bool for key in ("compact", "notifications")):
            abort(400, description="Les préférences doivent être booléennes.")
        if settings["email"] and ("@" not in settings["email"] or any(char.isspace() for char in settings["email"])):
            abort(400, description="Adresse électronique invalide.")
        with db.transaction(write=True) as cursor:
            update(cursor, "settings", 1, settings)
        return settings

    return app


app = create_app()
