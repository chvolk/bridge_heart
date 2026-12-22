"""Independent static grader for Bridge's strict Sol Invictus benchmark.

Run with Python 3.9+ and an optional scenario path. No extraction or game install.
"""

from collections import deque
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import sys
from zipfile import ZipFile


def check(condition, message):
    if not condition:
        raise ValueError(message)


def name(body):
    return body["primary_fixture_override_name"].lstrip(":")


def verify(path):
    here = Path(__file__).resolve()
    reference = here.parents[3] / "examples/modding/sol_invictus/design.json"
    expected = json.loads(reference.read_text(encoding="utf-8"))["bodies"]
    roster = {p["name"]: sorted(p["moons"]) for p in expected if p.get("moons")}
    check(path.stat().st_size <= 1_000_000, "Archive too large")
    blob = path.read_bytes()
    members = ["scenario_info.json", "galaxy_chart.json", "galaxy_chart_fillings.json"]
    with ZipFile(BytesIO(blob)) as archive:
        check(sorted(archive.namelist()) == sorted(members), "Unexpected package members")
        check(sum(f.file_size for f in archive.infolist()) <= 1_000_000, "Contents too large")
        # Reading each entire member through zipfile checks its CRC.
        info, chart, fillings = [json.loads(archive.read(m)) for m in members]
    check(all(doc["version"] == 1 for doc in (info, chart, fillings)), "Wrong schema version")
    check(info["name"].lstrip(":") == "Sol Invictus", "Unexpected scenario name")
    check(info["desired_player_slots_configuration"]["player_count"] == 2, "Expected two players")
    star, = chart["root_nodes"]
    check(star["filling_name"] == "random_yellow_star", "Expected one yellow star")
    top = star["child_nodes"]
    children = [(p, m) for p in top for m in p.get("child_nodes", [])]
    nodes = [star, *top, *(m for _, m in children)]
    check(len(nodes) == 68 and len(children) == 30, "Incorrect node or moon count")
    check(len({name(n).casefold() for n in nodes}) == len(nodes), "Duplicate body name")
    check(len({tuple(n["position"]) for n in nodes}) == len(nodes), "Overlapping centers")
    actual = {name(p): sorted(map(name, p["child_nodes"])) for p in top if p.get("child_nodes")}
    check(actual == roster, "Incorrect moon names or parents")
    radii = {name(p): math.dist(star["position"], p["position"]) for p in top}
    order = "Mercury Venus Earth Mars Ceres Jupiter Saturn Uranus Neptune Pluto Haumea Makemake Eris".split()
    check(all(radii[a] < radii[b] for a, b in zip(order, order[1:])), "Incorrect orbital order")
    dwarfs = {name(p) for p in top if p["filling_name"] == "random_moon_planet"}
    check(dwarfs == {"Ceres", "Pluto", "Haumea", "Makemake", "Eris"}, "Unexpected dwarf planets")
    for kind, inner, outer in [
        ("random_asteroid", radii["Mars"], radii["Jupiter"]),
        ("random_ice_asteroid", radii["Neptune"], math.inf),
    ]:
        belt = [radii[name(p)] for p in top if p["filling_name"] == kind]
        check(len(belt) == 12 and all(inner < r < outer for r in belt), "Invalid belt " + kind)

    graph = {n["id"]: set() for n in nodes}
    check(len(graph) == len(nodes), "Duplicate node ID")
    for edge in chart["phase_lanes"]:
        a, b = edge["node_a"], edge["node_b"]
        check(a != b and b not in graph[a], "Invalid or duplicate lane")
        graph[a].add(b)
        graph[b].add(a)
    for parent, moon in children:
        check(moon["filling_name"] == "random_moon_planet" and not moon.get("child_nodes"), name(moon))
        check(moon["id"] in graph[parent["id"]], "Missing parent lane for " + name(moon))
        check(math.dist(moon["position"], parent["position"]) < radii[name(parent)], name(moon))
    homes = [n for n in nodes if "ownership" in n]
    check(len(homes) == 2 and {name(p) for p in homes} == {"Earth", "Mars"}, "Invalid homes")
    check({p["ownership"]["player_index"] for p in homes} == {0, 1}, "Invalid player assignment")
    distances = {}
    for home in homes:
        check(home["filling_name"] == "player_home_planet", "Invalid starting world")
        queue = deque([home["id"]])
        hops = {home["id"]: 0}
        while queue:
            current = queue.popleft()
            for neighbor in graph[current]:
                if neighbor not in hops:
                    hops[neighbor] = hops[current] + 1
                    queue.append(neighbor)
        check(len(hops) == len(nodes), "Unreachable node from " + name(home))
        distances[name(home)] = max(hops.values())
    return dict(sha256=sha256(blob).hexdigest(), nodes=len(nodes), moons=len(children),
                lanes=len(chart["phase_lanes"]), max_hops=distances, start_distance=hops[homes[0]["id"]])


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("Sol-Invictus.scenario")
    print(json.dumps(verify(target), indent=2))
