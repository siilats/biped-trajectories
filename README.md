# Terminal-Bench 4.1 biped trajectories

An interactive archive of 71 passing Harbor trials and the benchmark reference. Each entry includes walk, jump, and run. The viewer shows robot motion reconstructed with Drake, along with joint torques and ground-reaction forces.

- [Copilot Fusion f8d](https://biped.bytelogics.com/?trial=b4bfaf8d&gait=run)
- [Copilot Fusion 788](https://biped.bytelogics.com/?trial=c6e3d788&gait=run)
- [Human benchmark reference](https://biped.bytelogics.com/?trial=human-reference&gait=run)

The [trajectory folder](docs/trajectories) contains the original NPZ files and the JSON used by the viewer. Each trial links to its public Harbor run or tagged benchmark reference. JSON poses are sampled from the NPZ configurations, world coordinates are computed with Drake, and plot values are rounded for display. The NPZ files preserve the source arrays.

Serve `docs` over HTTP to view the archive locally. `export.py` regenerates the archive when given the local biped source folder and its manifest. That source folder must include the Terminal-Bench 4.1 robot model, archived outputs, and the locally generated reference outputs.

## RSIWatch

<a href="docs/rsiwatch.png"><img src="docs/rsiwatch.png" width="360" alt="RSIWatch dashboard showing the archived biped trials"></a>
