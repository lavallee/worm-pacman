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

---

## The panel

The right-hand panel is a live instrument for the brain, not a scoreboard. Above
the fold it always shows the two odour channels being injected, the
chemotaxis↔withdrawal balance (with the band in which the flee index means
*neither* — a pirouette), the motor drive, and the decision it produced.

Below that, three views of the same 279 neurons:

**Anatomy** — the nerve ring drawn as a dial: four concentric rings, outer to
inner, for sensory neurons, interneurons, the five command classes, and the head
motor pool. Left/right homologues are mirrored across the vertical axis, chords
are real synapses (width ∝ synapse count), and the ones currently carrying signal
light up in the presynaptic neuron's colour. Under the dial, the body: an
undulating worm carrying all 74 ventral-cord motor neurons at their true
anterior→posterior order, plus the mid-body sensors and the tail ganglia. The
undulation travels head→tail when the brain commands forward and tail→head
during a reversal. Flanking readouts show what the game is injecting (ASH, AWA,
AWC…) and what the command layer did with it (AVA/AVD/AVE vs AVB/PVC/RIB).

**Circuit** — the sense → integrate → command → motor → behaviour pathway.
Every edge is an aggregate of real connectome weights between those neuron sets;
edge width is the synapse count and the travelling packets are live signal flux.

**Activity** — the flee index over the last 15 s with the two decision
thresholds drawn in, the two odour channels, and a raster of all 50 motor
neurons (VA/DA reverse, VB/DB forward, head), each block scaled against its own
loudest member so the pattern along the body is visible.

Hover any neuron anywhere for its name, class, role, live activation, rank, and
its strongest pre- and postsynaptic partners with real synapse counts. Click to
pin it.

---

## How it works

- **Connectome** (`worm_data.js`) — 279 neurons, 3,225 directed edges (chemical +
  gap junctions), packaged as a browser module.
- **Neuron metadata** (`worm_anatomy.js`) — cell class, type (sensory /
  interneuron / command / motor), placement and a one-line role for every one of
  the 279 neurons, following WormAtlas / WormBook.
- **Panel** (`panel.js`, `panel.css`) — canvas visualiser, ~60 fps, reads the
  full activation vector the brain publishes each tick.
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
- **Schematic in the drawing**: nerve-ring neurons are placed by processing depth
  (sensory → interneuron → command → head motor), not at their true soma
  coordinates — about 60% of the nervous system is packed into the first 5% of
  the animal, and a to-scale drawing is unreadable. Ventral-cord motor neurons
  *are* at their true relative anterior→posterior order. Dorsal-innervating
  classes (DA/DB/DD/AS) are drawn on the dorsal side even though their somata sit
  in the ventral cord, because what they drive is the point of the picture.

## Sources

- Connectome: Varshney, L. R., Chen, B. L., Paniagua, E., Hall, D. H. &
  Chklovskii, D. B. (2011). *Structural properties of the Caenorhabditis elegans
  neuronal network.* PLoS Comput. Biol. 7(2):e1001066.
- Neuron classes and roles: [WormAtlas](https://www.wormatlas.org/) and WormBook.
- Game: [jsPacman](https://github.com/8tentaculos/jsPacman) (MIT), rasti (MIT).
- The connectome data is a published scientific resource; the game code retains
  its MIT license.
