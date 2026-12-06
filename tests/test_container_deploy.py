import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

DEPLOY = Path(__file__).resolve().parents[1] / "deploy/container-apps/deploy.sh"

AZ_STUB = """
import json
import os
import sys

args = sys.argv[1:]
with open(os.environ["MOCK_AZ_LOG"], "a", encoding="utf-8") as log:
    log.write(json.dumps(args) + "\\n")
if tuple(args[:2]) in {("containerapp", "create"), ("containerapp", "update")}:
    with open(os.environ["MOCK_AZ_LOG"] + ".revision", "w", encoding="utf-8") as file:
        file.write("labinventory-demo--" + args[args.index("--revision-suffix") + 1])
command = tuple(args[:3])
query = args[args.index("--query") + 1] if "--query" in args else ""
responses = {
    ("sql", "db", "show"): os.environ["MOCK_SQL_FREE"],
    ("sql", "server", "show"): "sample.database.windows.net",
    ("containerapp", "list", "--resource-group"): os.environ["MOCK_APP_ID"],
    ("containerapp", "env", "list"): "",
}
if query == "properties.latestReadyRevisionName":
    with open(os.environ["MOCK_AZ_LOG"] + ".revision", encoding="utf-8") as file:
        print(file.read())
    sys.exit(0)
if tuple(args[:2]) == ("containerapp", "show"):
    responses[command] = {
        "properties.workloadProfileName": "Consumption",
        "properties.outboundIpAddresses[]": "192.0.2.10\\n192.0.2.11",
        "properties.configuration.ingress.fqdn": "test.example.invalid",
    }[query]
print(responses.get(command, ""))
"""


class ContainerDeploymentTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.temp = Path(directory.name)
        self.log = self.temp / "azure.jsonl"
        for name, code in {
            "az": AZ_STUB,
            "curl": 'import os; print(os.environ["MOCK_HEALTH"])\n',
        }.items():
            stub = self.temp / name
            stub.write_text(f"#!{sys.executable}\n{code}", encoding="utf-8")
            stub.chmod(0o755)
        self.env = {
            "PATH": f"{self.temp}:{os.defpath}",
            "ACA_GROUP": "example-app-group",
            "ACA_APP": "labinventory-demo",
            "ACA_LOCATION": "westeurope",
            "ACA_IMAGE": "ghcr.io/example/labinventory:test",
            "SQL_GROUP": "example-sql-group",
            "SQL_SERVER": "sample",
            "SQL_DATABASE": "labinventory",
            "SQL_USER": "demo-admin",
            "MOCK_AZ_LOG": str(self.log),
            "MOCK_SQL_FREE": "true",
            "MOCK_APP_ID": "",
            "MOCK_HEALTH": '{"database":"azure-sql","status":"ok"}',
        }

    def deploy(self, **variables):
        self.log.write_text("", encoding="utf-8")
        result = subprocess.run(
            ["bash", str(DEPLOY)],
            env={**self.env, **variables}, capture_output=True, text=True, check=False,
        )
        commands = [json.loads(line) for line in self.log.read_text().splitlines()]
        return result, commands

    def test_first_deploy_uses_consumption_and_sql_secret(self):
        result, commands = self.deploy(SQL_PASSWORD="test;pass}word")
        self.assertEqual(result.returncode, 0, result.stderr)
        environment = next(args for args in commands if args[:3] == ["containerapp", "env", "create"])
        self.assertEqual(environment[environment.index("--logs-destination") + 1], "none")
        app = next(args for args in commands if args[:2] == ["containerapp", "create"])
        for flag, value in {
            "--workload-profile-name": "Consumption",
            "--target-port": "8000",
            "--min-replicas": "0",
            "--max-replicas": "1",
            "--env-vars": "LABINVENTORY_SQL_CONNECTION_STRING=secretref:sql-connection",
        }.items():
            self.assertEqual(app[app.index(flag) + 1], value)
        self.assertIn("Pwd={test;pass}}word};", app[app.index("--secrets") + 1])
        self.assertNotIn("test;pass", result.stdout + result.stderr)
        rules = [args for args in commands if args[:4] == ["sql", "server", "firewall-rule", "create"]]
        self.assertEqual([args[args.index("--start-ip-address") + 1] for args in rules], ["192.0.2.10", "192.0.2.11"])
        self.assertTrue(all(args[args.index("--resource-group") + 1] == "example-sql-group" for args in rules))

    def test_redeploy_keeps_existing_secret_and_creates_revision(self):
        result, commands = self.deploy(MOCK_APP_ID="/app/id")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(any(args[:3] in [
            ["containerapp", "env", "create"], ["containerapp", "secret", "set"],
            ["containerapp", "create", "--resource-group"],
        ] for args in commands))
        app = next(args for args in commands if args[:2] == ["containerapp", "update"])
        self.assertRegex(app[app.index("--revision-suffix") + 1], r"^rev-\d{12}-\d+$")

    def test_private_registry_credentials_are_supplied_to_container_apps(self):
        result, commands = self.deploy(
            ACA_IMAGE="test.azurecr.io/labinventory:test",
            SQL_PASSWORD="test-password", REGISTRY_SERVER="test.azurecr.io",
            REGISTRY_USER="test", REGISTRY_PASSWORD="test-registry-password",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        app = next(args for args in commands if args[:2] == ["containerapp", "create"])
        self.assertEqual(app[app.index("--registry-server") + 1], "test.azurecr.io")
        self.assertNotIn("test-registry-password", result.stdout + result.stderr)

    def test_rejects_nonfree_database_before_creating_resources(self):
        result, commands = self.deploy(MOCK_SQL_FREE="false")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("AutoPause", result.stderr)
        self.assertFalse(any("create" in args[:4] for args in commands))

    def test_health_check_requires_azure_sql(self):
        result, _ = self.deploy(MOCK_APP_ID="/app/id", MOCK_HEALTH='{"database":"sqlite","status":"ok"}')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Expected the application to use Azure SQL", result.stderr)


if __name__ == "__main__":
    unittest.main()
