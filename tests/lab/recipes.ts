import assert from "node:assert/strict";
import { createSession } from "../../src/agent/loop.js";
import { frameworkProbe } from "../../src/tools/framework.js";
import { project } from "../bench/trial.js";
import { journeys } from "./capstone.js";

async function run(recipe: string, initial: Record<string, string>, expected: RegExp) {
  const { workspace, root } = project({ ...journeys[0], initial });
  const session = createSession("mock", 8192, "");
  session.root = session.cwd = root;
  const op = await frameworkProbe.prepare!({ recipe, files: Object.keys(initial) }, { session, workspace });
  assert.equal(JSON.parse(op.preview).network, "none");
  const result = await op.execute();
  assert.match(result.content, expected);
  console.log("PASS", recipe);
}
await run(
  "postgres-plan",
  {
    "schema.sql": "CREATE TABLE demo(id integer primary key)",
    "query.sql": "SELECT id FROM demo WHERE id=1",
  },
  /Scan/,
);
await run(
  "node-tests",
  { "sum.test.js": "require('node:test')('sum',()=>require('node:assert').equal(1+1,2))" },
  /pass 1/,
);
await run(
  "django-tests",
  {
    "manage.py":
      "import os,sys\nos.environ.setdefault('DJANGO_SETTINGS_MODULE', 'settings')\nfrom django.core.management import execute_from_command_line\nexecute_from_command_line(sys.argv)",
    "settings.py": "SECRET_KEY='fixture'\nINSTALLED_APPS=[]",
    "test_views.py":
      "from django.test import TestCase\nfrom django.db import connection\nclass Demo(TestCase):\n def test_db(self):\n  with connection.cursor() as c:\n   c.execute('select current_database()')\n   self.assertEqual(c.fetchone()[0], 'test_exercise')",
  },
  /Ran 1 test/,
);
await run(
  "next-build",
  {
    "app/layout.jsx": "export default function Root({children}){return <html><body>{children}</body></html>}",
    "app/page.jsx": "export default function Page(){return <main>Fixture</main>}",
  },
  /Compiled successfully/,
);

{
  const initial = {
    "app/layout.jsx": "export default function Root({children}){return <html><body>{children}</body></html>}",
    "app/page.jsx":
      "\"use client\";import {useState} from 'react';export default function Page(){const [n,set]=useState(0);return <main><button onClick={()=>set(n+1)}>Add</button><span>{n}</span></main>}",
  };
  const { workspace, root } = project({ ...journeys[0], initial });
  const session = createSession("mock", 8192, "");
  session.root = session.cwd = root;
  const op = await frameworkProbe.prepare!(
    {
      recipe: "next-journey",
      files: Object.keys(initial),
      steps: [
        { action: "click", value: "Add" },
        { action: "expect", value: "1" },
        { action: "reload" },
        { action: "expect", value: "0" },
      ],
    },
    { session, workspace },
  );
  assert.match((await op.execute()).content, /"steps":4/);
  console.log("PASS next-journey");
}
