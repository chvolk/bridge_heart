import assert from "node:assert/strict";
import { isolated } from "../../src/tools/lab.js";
import { pg } from "../../src/tools/fixtureDb.js";

// Real Django migration graph over generated rows. Never loads project settings.
const program =
  pg +
  String.raw`
import django, pathlib
from django.conf import settings
from concurrent.futures import ThreadPoolExecutor
settings.configure(SECRET_KEY="fixture",INSTALLED_APPS=["inventory"],
    DATABASES={"default":{"ENGINE":"django.db.backends.postgresql","USER":"trainee","HOST":work,"NAME":"exercise"}})
folder=pathlib.Path(work)/"inventory"
m=folder/"migrations"
m.mkdir(parents=True)
for directory in [folder,m]:
    (directory/"__init__.py").touch()
sys.path.insert(0,work)
(m/"0001_initial.py").write_text("""
from django.db import migrations,models
class Migration(migrations.Migration):
    initial=True
    dependencies=[]
    operations=[migrations.CreateModel(name="Shelf", fields=[
        ("id",models.AutoField(primary_key=True)),("org",models.TextField()),("code",models.TextField()),
        ("notes",models.TextField(null=True))])]
""")
(m/"0002_unique.py").write_text("""
from django.db import migrations,models
class Migration(migrations.Migration):
    dependencies=[("inventory","0001_initial")]
    operations=[migrations.AddConstraint(model_name="shelf",constraint=models.UniqueConstraint(
        fields=("org","code"),name="unique_shelf"))]
""")
django.setup()
from django.db import connection,connections,IntegrityError,transaction
from django.db.migrations.executor import MigrationExecutor
def apply(revision):
    state=MigrationExecutor(connection).migrate([("inventory",revision)])
    if revision: return state.apps.get_model("inventory","Shelf")
model=apply("0001_initial")
model.objects.create(code="alpha",org="blue",notes="keep")
model.objects.create(code="alpha",org="gold")
old=list(model.objects.order_by("id").values())
model=apply("0002_unique")
assert old==list(model.objects.order_by("id").values())
def add(_):
    try:
        with transaction.atomic():
            model.objects.create(code="beta",org="blue")
        return True
    except IntegrityError:
        return False
    finally:
        connections.close_all()
with ThreadPoolExecutor(max_workers=3) as pool:
    assert sum(pool.map(add,range(3)))==1
try:
    with transaction.atomic():
        model.objects.filter(org="blue").update(notes="must roll back")
        model.objects.create(code="alpha",org="gold")
except IntegrityError:
    pass
else:
    raise AssertionError("duplicate insert accepted")
assert model.objects.get(org="blue",code="alpha").notes=="keep"
model=apply("0001_initial")
assert list(model.objects.order_by("id").values())[:2]==old
with transaction.atomic():
    model.objects.create(code="alpha",org="gold")
    transaction.set_rollback(True)
apply(None)
model=apply("0002_unique")
assert not model.objects.exists()
print("migration controls passed")
`;
assert.equal((await isolated(program, {})).trim(), "migration controls passed");
console.log(
  "PASS Django migrations, data preservation, competing writes, constraints, rollback and clean install",
);
