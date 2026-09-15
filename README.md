# Worm Brain — *C. elegans* plays Ms. Pac-Man

A **C. elegans** nervous system driving the classic Ms. Pac-Man maze, running
entirely in the browser. No server, no API, no WebSocket — the whole "brain" is
the worm's real connectome, evaluated client-side.

> This is a model of the connectome, not a claim about worm cognition. The wiring
> is real; the mapping onto a maze is a demonstration.

---

## What it does

A 279-neuron connectome (the *C. elegans* hermaphrodite, Varshney 2011) steers
Pac-Man through the maze. The mapping is native worm behaviour:

| Pac-Man event | C. elegans circuit | Behaviour |
|---|---|---|
| **Ghost** | ASH (noxious) → AVA/AVD → A-class motor | **flee** — withdrawal reflex, moves away from the threat |
| **Dots** | AWA/AWC/ASE chemosensory → chemotaxis → B-class motor | **seek** — klinotaxis, climbs the food gradient |
| **Nothing nearby** | head motor (RIV/SMD) | **turn** — pirouette, reorient and keep searching |
| **Power pellet** | gustatory learning (reward) | remaps the ghost odour from danger → food (approach) |

The side panel shows the live state: the withdrawal/chemotaxis balance, the head
motor (pirouette) gauge, the locomotion command, and the actual motor neurons
(VA/DA reverse, VB/DB forward) firing.

---

## How it works

- **Connectome** (`worm_data.js`) — 279 neurons, 3,225 directed edges (chemical +
  gap junctions), packaged as a browser module.
- **Propagation** (`worm.js`) — a bounded fixed-hop random walk over the
  column-normalised adjacency (no feedback, so it can't diverge). The food/ghost
  signal is injected into the sensory neurons, propagates 4 hops, and the motor
  neuron activity is read out as flee / seek / turn.
- **Navigation** — klinotaxis (turn toward the adjacent corridor with the highest
  food concentration) and withdrawal (turn toward the corridor furthest from the
  nearest ghost), both shortest-path on the maze grid.
- **Reward** — the power pellet sets a `rewarded` flag that routes the ghost odour
  to the *food* sensors instead of the *danger* sensors, until the pellet expires.

The game shell is [jsPacman](https://github.com/8tentaculos/jsPacman) (Ms. Pac-Man
remake, MIT), with `rasti` vendored locally.

---

## Run it

It's a static site. Any of these work:

```bash
# just open it
open index.html            # (note: ES modules need http://, not file://, in some browsers)

# or serve it
python3 -m http.server 8000   # -> http://localhost:8000

# or push to GitHub Pages (Settings -> Pages -> deploy from branch)
```

No build step, no dependencies, no backend.

---

## Honest boundaries

- **Real**: the connectome (Varshney 2011), the neuron classes (sensory /
  interneuron / motor), and the native behaviours they implement — withdrawal is a
  strong, direct reflex (ASH→AVA→A-class motor); chemotaxis is a real but weaker
  gradient-climbing computation.
- **Schematic**: the *readout* — "which corridor has more food" is a shortest-path
  on the maze grid, computed, not sensed. The worm doesn't plan a maze; it climbs
  gradients and reorients. This is the same sensory-vs-decision boundary as any
  connectome-to-game demo.
- **Not modelled**: the body (muscles), the full chemotaxis dynamics (odor
  concentration over time), and most neuromodulation.

## Sources

- Connectome: Varshney, L. R., Chen, B. L., Paniagua, E., Hall, D. H. &
  Chklovskii, D. B. (2011). *Structural properties of the Caenorhabditis elegans
  neuronal network.* PLoS Comput. Biol. 7(2):e1001066.
- Game: [jsPacman](https://github.com/8tentaculos/jsPacman) (MIT), rasti (MIT).
- The connectome data is a published scientific resource; the game code retains
  its MIT license.
