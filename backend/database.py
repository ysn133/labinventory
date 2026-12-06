import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from threading import Lock

SETTINGS = {
    "labName": "Laboratoire de Sciences Appliquées",
    "university": "Université de Lyon",
    "manager": "Amélie Caron",
    "email": "laboratoire@universite.fr",
    "phone": "+33 4 72 00 00 00",
    "compact": True,
    "notifications": True,
    "dateFormat": "fr",
}

SCHEMA = {
    "categories": """
        id NVARCHAR(64) PRIMARY KEY, name NVARCHAR(120) NOT NULL,
        icon NVARCHAR(24) NOT NULL, color NVARCHAR(24) NOT NULL,
        description NVARCHAR(2000) NOT NULL, sortKey VARCHAR(40) NOT NULL
    """,
    "equipment": """
        id NVARCHAR(64) PRIMARY KEY, name NVARCHAR(160) NOT NULL,
        category NVARCHAR(120) NOT NULL, location NVARCHAR(200) NOT NULL,
        acquisitionDate VARCHAR(10) NOT NULL,
        status NVARCHAR(24) NOT NULL CHECK (status IN (N'Disponible', N'En utilisation', N'En maintenance', N'Hors service')),
        description NVARCHAR(2000) NOT NULL, icon NVARCHAR(24) NOT NULL,
        image NVARCHAR(300), sortKey VARCHAR(40) NOT NULL
    """,
    "maintenance": """
        id NVARCHAR(64) PRIMARY KEY, equipmentId NVARCHAR(64) NOT NULL,
        equipmentName NVARCHAR(160) NOT NULL, type NVARCHAR(160) NOT NULL,
        description NVARCHAR(2000) NOT NULL, scheduledDate VARCHAR(10) NOT NULL,
        technician NVARCHAR(160) NOT NULL,
        status NVARCHAR(24) NOT NULL CHECK (status IN (N'Planifiée', N'En cours', N'Terminée')),
        sortKey VARCHAR(40) NOT NULL
    """,
    "activities": """
        id NVARCHAR(64) PRIMARY KEY, type NVARCHAR(24) NOT NULL,
        title NVARCHAR(100) NOT NULL, description NVARCHAR(500) NOT NULL,
        date VARCHAR(10) NOT NULL, time VARCHAR(5) NOT NULL,
        equipmentId NVARCHAR(64), sortKey VARCHAR(40) NOT NULL
    """,
    "settings": """
        id INTEGER PRIMARY KEY CHECK (id = 1), labName NVARCHAR(160) NOT NULL,
        university NVARCHAR(160) NOT NULL, manager NVARCHAR(160) NOT NULL,
        email NVARCHAR(254) NOT NULL, phone NVARCHAR(60) NOT NULL,
        compact BIT NOT NULL, notifications BIT NOT NULL, dateFormat VARCHAR(3) NOT NULL
    """,
}


def rows(cursor, statement, params=()):
    cursor.execute(statement, params)
    columns = [column[0] for column in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def insert(cursor, table, values):
    columns = ", ".join(values)
    params = ", ".join("?" for _ in values)
    cursor.execute(f"INSERT INTO {table} ({columns}) VALUES ({params})", tuple(values.values()))


def update(cursor, table, key, values):
    assignments = ", ".join(f"{column} = ?" for column in values)
    cursor.execute(f"UPDATE {table} SET {assignments} WHERE id = ?", (*values.values(), key))


class Database:
    def __init__(self, sqlite_path, connection_string=None, seed=True):
        self.sqlite_path = Path(sqlite_path)
        self.connection_string = connection_string
        self.seed = seed
        self.initialized = False
        self.init_lock = Lock()
        self.errors = (sqlite3.Error,)
        if connection_string:
            import pyodbc

            # Idle connections prevent Azure SQL serverless from auto-pausing.
            pyodbc.pooling = False
            self.odbc = pyodbc
            self.errors += (pyodbc.Error,)

    @property
    def kind(self):
        return "azure-sql" if self.connection_string else "sqlite"

    @contextmanager
    def transaction(self, *, write=False):
        if self.connection_string:
            connection = self.odbc.connect(self.connection_string, timeout=20, autocommit=True)
            connection.timeout = 15
        else:
            self.sqlite_path.parent.mkdir(parents=True, exist_ok=True)
            connection = sqlite3.connect(self.sqlite_path, isolation_level=None, timeout=15)

        cursor = connection.cursor()
        try:
            if self.connection_string:
                cursor.execute("BEGIN TRANSACTION")
                # A shared lock keeps the multi-table workspace read consistent.
                mode = "Exclusive" if write else "Shared"
                result = cursor.execute(f"""
                    SET NOCOUNT ON;
                    DECLARE @result int;
                    EXEC @result = sys.sp_getapplock
                        @Resource = N'LabInventory', @LockMode = N'{mode}',
                        @LockOwner = N'Transaction', @LockTimeout = 10000;
                    SELECT @result;
                """).fetchone()[0]
                if result < 0:
                    raise self.odbc.OperationalError("Unable to lock inventory database")
            else:
                cursor.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield cursor
            cursor.execute("COMMIT")
        except BaseException:
            if self.connection_string:
                cursor.execute("IF XACT_STATE() <> 0 ROLLBACK TRANSACTION")
            elif connection.in_transaction:
                connection.rollback()
            raise
        finally:
            cursor.close()
            connection.close()

    def initialize(self):
        with self.init_lock:
            if self.initialized:
                return
            with self.transaction(write=True) as cursor:
                for table, fields in SCHEMA.items():
                    if self.connection_string:
                        cursor.execute(f"IF OBJECT_ID(N'dbo.{table}', N'U') IS NULL CREATE TABLE dbo.{table} ({fields})")
                    else:
                        sqlite_fields = fields.replace("N'", "'")
                        cursor.execute(f"CREATE TABLE IF NOT EXISTS {table} ({sqlite_fields})")
                if not rows(cursor, "SELECT id FROM settings WHERE id = 1"):
                    insert(cursor, "settings", {"id": 1, **SETTINGS})
                    if self.seed:
                        self.seed_demo_data(cursor)
            self.initialized = True

    @staticmethod
    def seed_demo_data(cursor):
        data = json.loads(Path(__file__).with_name("seed.json").read_text(encoding="utf-8"))
        for table, entries in data.items():
            for index, entry in enumerate(entries):
                order = index if table == "categories" else len(entries) - index
                entry["sortKey"] = f"0000-{order:02}"
                insert(cursor, table, entry)
