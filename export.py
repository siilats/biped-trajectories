"""Build browser data and preserve original trajectory files from the local biped archive."""
import json
from pathlib import Path
import shutil
import sys

import numpy as np

SITE = Path(__file__).resolve().parent / "docs"
BIPED = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SITE.parent
DATA = BIPED / "task/environment/data"
sys.path.insert(0, str(DATA))
from biped_model import BipedModel

model = BipedModel(DATA / "planar_walker.urdf")
plant = model.plant
bodies = [plant.GetBodyByName(name) for name in (
    "torso", "torso_mass", "left_lower_leg", "right_lower_leg"
)]
points = [(bodies[0], [0, 0, 0]), (bodies[1], [0, 0, 0])]
for body in bodies[2:]:
    points.extend([(body, [0, 0, 0]), (body, [0, 0, -0.5])])


def frame(q):
    model.set_positions(q)
    return [plant.CalcPointsPositions(model.context, body.body_frame(), point, plant.world_frame())
            .ravel()[[0, 2]].tolist() for body, point in points]


trials = json.loads((BIPED / "manifest.json").read_text())
trials.append({
    "entry": "Benchmark reference solution", "directory": "biped/reference",
    "trial": "https://github.com/harbor-framework/terminal-bench/blob/v4.1.0/tasks/biped-contact-dynamics/solution/generate_solution.py",
    "id": "human-reference",
})
index = []
for trial in trials:
    ident = trial.get("id") or trial["trial"].rsplit("/", 1)[-1][:8]
    source = BIPED / Path(trial["directory"]).relative_to("biped") / "results"
    folder = SITE / "trajectories" / ident
    folder.mkdir(parents=True, exist_ok=True)
    for gait in ("walk", "jump", "run"):
        original = source / f"{gait}.npz"
        shutil.copyfile(original, folder / original.name)
        with np.load(original, allow_pickle=False) as d:
            payload = {
                "t": d["t"].round(6).tolist(), "q": np.asarray([frame(q) for q in d["state"][:, :7]]).round(5).tolist(),
                "u": d["u"].round(3).tolist(), "f": d["contact_forces"].round(3).tolist(),
                "mode": d["mode"].astype(int).tolist(),
            }
        (folder / f"{gait}.json").write_text(json.dumps(payload, separators=(",", ":"), allow_nan=False))
    index.append({"id": ident, "name": trial["entry"], "source": trial["trial"]})
(SITE / "trials.json").write_text(json.dumps(index, indent=2) + "\n")
print(f"{len(index)} entries, {len(index) * 3} trajectories")
