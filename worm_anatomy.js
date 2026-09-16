// Neuron-level metadata for the C. elegans connectome in worm_data.js.
//
// This file answers "what is this neuron and where does it live" for all 279
// neurons of the hermaphrodite somatic nervous system. Cell classes, types and
// roles follow WormAtlas / WormBook. Positions are SCHEMATIC: the nerve-ring
// neurons are drawn as a ring ordered by processing depth (sensory -> inter ->
// command -> head motor) rather than at their true soma coordinates, because
// ~60% of the nervous system is packed into the first 5% of the animal and a
// to-scale drawing is unreadable. Ventral-cord motor neurons *are* placed at
// their true relative anterior-posterior order (their index number is their
// position along the body).

// ---------------------------------------------------------------------------
// class resolution: "AWCL" -> AWC, "RMDVL" -> RMD (sub V), "VA7" -> VA (idx 7)
// ---------------------------------------------------------------------------

// neurons that are unpaired — their trailing letter is part of the name
const SINGLETONS = new Set([
    'ALA', 'AQR', 'AVG', 'AVL', 'AVM', 'DVA', 'DVB', 'DVC', 'PDA', 'PDB',
    'PQR', 'PVM', 'PVR', 'PVT', 'RID', 'RIH', 'RIR', 'RIS',
]);
// classes that come in dorsal/ventral flavours: RMDDL -> RMD, sub 'D'
const DV_CLASSES = new Set([
    'IL1', 'IL2', 'OLQ', 'CEP', 'URY', 'URA', 'RMD', 'RME',
    'SMD', 'SMB', 'SIA', 'SIB', 'SAA', 'SAB',
]);

export function parseName(name) {
    const cord = /^(AS|DA|DB|DD|VA|VB|VC|VD)(\d+)$/.exec(name);
    if (cord) return { cls: cord[1], index: +cord[2], side: '', sub: cord[1][0] === 'D' ? 'D' : 'V' };
    if (SINGLETONS.has(name)) return { cls: name, index: 0, side: '', sub: '' };
    let cls = name, side = '', sub = '';
    if (/[LR]$/.test(cls)) { side = cls.slice(-1); cls = cls.slice(0, -1); }
    if (/[DV]$/.test(cls) && DV_CLASSES.has(cls.slice(0, -1))) { sub = cls.slice(-1); cls = cls.slice(0, -1); }
    return { cls, index: 0, side, sub };
}

// ---------------------------------------------------------------------------
// class table:  [type, place, role]
//   type  : sensory | inter | command | motor
//   place : where it is drawn
//           head ring    -> 'sensory' | 'inter' | 'command' | 'headmotor'
//           body strip   -> 'cord' (position from index) | 'tail' | a number
//                           (anterior->posterior fraction along the body)
// ---------------------------------------------------------------------------

export const CLASSES = {
    // --- amphid / labial sensory neurons (head) ------------------------------
    AWA: ['sensory', 'sensory', 'Olfaction: attractive volatile odours (diacetyl). One of the food sensors this demo drives.', 'food'],
    AWC: ['sensory', 'sensory', 'Olfaction: attractive volatiles (benzaldehyde, isoamyl alcohol). Odour *removal* triggers a turn.', 'food'],
    AWB: ['sensory', 'sensory', 'Olfaction: repulsive volatile odours — drives avoidance.', 'food'],
    ASE: ['sensory', 'sensory', 'Gustation: water-soluble attractants. ASEL fires on salt increases, ASER on decreases — a differentiator.', 'food'],
    ASG: ['sensory', 'sensory', 'Amphid chemosensor: attractants and dauer pheromone.', 'food'],
    ASI: ['sensory', 'sensory', 'Amphid chemosensor: reports food abundance; gates the dauer decision.', 'food'],
    ASK: ['sensory', 'sensory', 'Amphid chemosensor: amino acids and pheromone; drives food-leaving.', 'food'],
    ASJ: ['sensory', 'sensory', 'Amphid chemosensor: light avoidance and dauer exit.', 'env'],
    ADF: ['sensory', 'sensory', 'Serotonergic amphid chemosensor: food and pathogen signals.', 'food'],
    AFD: ['sensory', 'sensory', 'Thermosensor: stores a memory of the cultivation temperature.', 'env'],
    ASH: ['sensory', 'sensory', 'The principal nociceptor — osmotic shock, nose touch, chemical repellents. Drives the escape reflex. This demo feeds "ghost" here.', 'nocic'],
    ADL: ['sensory', 'sensory', 'Amphid nociceptor: repellents and pheromone avoidance.', 'nocic'],
    BAG: ['sensory', 'sensory', 'CO2 and O2 sensor.', 'env'],
    URX: ['sensory', 'sensory', 'Oxygen sensor; drives aerotaxis and aggregation.', 'env'],
    CEP: ['sensory', 'sensory', 'Dopaminergic cephalic mechanosensor: senses the texture of a bacterial lawn, slows the worm on food.', 'mech'],
    ADE: ['sensory', 'sensory', 'Dopaminergic anterior deirid mechanosensor.', 'mech'],
    OLL: ['sensory', 'sensory', 'Outer labial mechanosensor: head touch.', 'mech'],
    OLQ: ['sensory', 'sensory', 'Outer labial quadrant mechanosensor: nose touch, foraging.', 'mech'],
    IL1: ['sensory', 'sensory', 'Inner labial mechanosensor/motor: head withdrawal from nose touch.', 'mech'],
    IL2: ['sensory', 'sensory', 'Inner labial chemo/mechanosensor; drives nictation in the dauer larva.', 'mech'],
    URY: ['sensory', 'sensory', 'Head mechanosensor of the anterior ganglion.', 'mech'],
    URB: ['sensory', 'sensory', 'Head sensory neuron; synapses onto the head motor pool.', 'mech'],
    FLP: ['sensory', 'sensory', 'Harsh-touch and thermal nociceptor of the head.', 'nocic'],

    // --- nerve-ring interneurons --------------------------------------------
    AIY: ['inter', 'inter', 'Chemotaxis interneuron: suppresses turning, so the worm keeps running up a gradient.'],
    AIZ: ['inter', 'inter', 'Chemotaxis interneuron: converts odour change into turning rate (klinotaxis).'],
    AIA: ['inter', 'inter', 'First-layer chemosensory interneuron; gates associative learning about odours.'],
    AIB: ['inter', 'inter', 'First-layer interneuron: promotes reversals and omega turns.'],
    AIM: ['inter', 'inter', 'Interneuron; glutamatergic modulation of feeding state.'],
    AIN: ['inter', 'inter', 'Interneuron of the ventral ganglion; chemosensory relay.'],
    RIA: ['inter', 'inter', 'Head-steering integrator: compares the motor command with sensory input. The worm’s main "turn now" computation.'],
    RIB: ['inter', 'inter', 'Forward-locomotion interneuron: head movement and speed.'],
    RIC: ['inter', 'inter', 'Octopaminergic interneuron: modulates locomotion during food search.'],
    RIM: ['inter', 'inter', 'Reversal interneuron, tyraminergic — suppresses head bending during escape.'],
    RIF: ['inter', 'inter', 'Interneuron of the ventral ganglion.'],
    RIG: ['inter', 'inter', 'Interneuron; oxygen and arousal circuits.'],
    RIH: ['inter', 'inter', 'Serotonergic hub interneuron of the nerve ring.'],
    RIP: ['inter', 'inter', 'The only link from the somatic nervous system to the pharyngeal nervous system.'],
    RIR: ['inter', 'inter', 'Interneuron of the lateral ganglion.'],
    RIS: ['inter', 'inter', 'Sleep-active GABAergic interneuron; induces quiescence.'],
    RMG: ['inter', 'inter', 'Hub-and-spoke gap-junction hub coupling nociceptors and pheromone sensors.'],
    ADA: ['inter', 'inter', 'Lateral-ganglion interneuron; modulates locomotion state.'],
    ALA: ['inter', 'inter', 'Interneuron; stress-induced sleep and quiescence.'],
    AUA: ['inter', 'inter', 'Interneuron paired with URX in the oxygen circuit.'],
    AVF: ['inter', 'inter', 'Interneuron; egg-laying and locomotion modulation.'],
    AVG: ['inter', 'inter', 'Retrovesicular-ganglion interneuron; pioneers the ventral cord in development.'],
    AVH: ['inter', 'inter', 'Interneuron of the ventral ganglion.'],
    AVJ: ['inter', 'inter', 'Interneuron of the ventral ganglion.'],
    AVK: ['inter', 'inter', 'Neuropeptide (FLP) hub coordinating locomotion state.'],
    AVL: ['inter', 'inter', 'GABAergic interneuron/motor neuron of the defecation motor programme.'],
    BDU: ['inter', 'inter', 'Interneuron of the lateral body; relays to the head.'],
    SAA: ['inter', 'inter', 'Proprioceptive head interneuron: couples head bend to turning.'],
    SDQ: ['inter', 'inter', 'Interneuron of the lateral body wall; oxygen circuits.'],

    // --- command interneurons (the layer that picks forward vs backward) -----
    AVA: ['command', 'command', 'Backward command interneuron — the master REVERSE driver, gap-junction coupled to the A-class motor neurons.'],
    AVD: ['command', 'command', 'Backward command interneuron; relays anterior touch into a reversal.'],
    AVE: ['command', 'command', 'Backward command interneuron; drives reversal of the anterior body.'],
    AVB: ['command', 'command', 'Forward command interneuron — drives the B-class motor neurons and sustained forward crawling.'],
    PVC: ['command', 'command', 'Forward command interneuron. Its soma sits in the tail; it drives forward locomotion with AVB.'],

    // --- head motor neurons --------------------------------------------------
    SMD: ['motor', 'headmotor', 'Head/neck motor neuron: steers the head — gradual klinotaxis turns and deep omega bends.'],
    SMB: ['motor', 'headmotor', 'Head/neck motor neuron: sets the amplitude of head swings during foraging.'],
    RMD: ['motor', 'headmotor', 'Head motor neuron: sets head bending amplitude; dorsal and ventral members cross-inhibit.'],
    RME: ['motor', 'headmotor', 'GABAergic head motor neuron: limits head bending amplitude during foraging.'],
    RIV: ['motor', 'headmotor', 'Ventral head motor neuron: drives the deep ventral turn of an omega escape.'],
    RMF: ['motor', 'headmotor', 'Head motor neuron of the ventral ganglion.'],
    RMH: ['motor', 'headmotor', 'Head motor neuron of the lateral ganglion.'],
    URA: ['motor', 'headmotor', 'Head motor neuron of the anterior ganglion; innervates head muscle.'],
    SIA: ['motor', 'headmotor', 'Head motor neuron; also a target of neuromodulation.'],
    SIB: ['motor', 'headmotor', 'Head motor neuron; couples head and neck movement.'],
    SAB: ['motor', 'headmotor', 'Anterior body motor neuron; proprioceptive, active during reversal.'],
    RID: ['motor', 'headmotor', 'Dorsal-process neuron; sustains forward locomotion.'],

    // --- ventral-cord motor neurons (position = index along the body) --------
    DA: ['motor', 'cord', 'Dorsal A-class motor neuron — contracts DORSAL muscle during BACKWARD locomotion.'],
    VA: ['motor', 'cord', 'Ventral A-class motor neuron — contracts VENTRAL muscle during BACKWARD locomotion.'],
    DB: ['motor', 'cord', 'Dorsal B-class motor neuron — contracts DORSAL muscle during FORWARD locomotion.'],
    VB: ['motor', 'cord', 'Ventral B-class motor neuron — contracts VENTRAL muscle during FORWARD locomotion.'],
    DD: ['motor', 'cord', 'GABAergic inhibitory motor neuron: relaxes dorsal muscle while ventral contracts.'],
    VD: ['motor', 'cord', 'GABAergic inhibitory motor neuron: relaxes ventral muscle while dorsal contracts.'],
    AS: ['motor', 'cord', 'Dorsal-innervating cord motor neuron with no ventral partner.'],
    VC: ['motor', 'cord', 'Vulval muscle motor neuron; egg laying.'],

    // --- body sensory neurons (position given as a body fraction) -----------
    ALM: ['sensory', 0.30, 'Anterior gentle-touch receptor. Touch here makes the worm reverse.'],
    AVM: ['sensory', 0.42, 'Ventral gentle-touch receptor; anterior touch → reversal.'],
    PVM: ['sensory', 0.63, 'Posterior ventral touch receptor.'],
    PVD: ['sensory', 0.60, 'Harsh-touch and cold nociceptor whose dendrites tile the whole body.'],
    PDE: ['sensory', 0.67, 'Dopaminergic posterior deirid mechanosensor.'],
    PLM: ['sensory', 0.79, 'Posterior gentle-touch receptor. Tail touch makes the worm speed forward.'],
    AQR: ['sensory', 0.20, 'Oxygen/CO2 sensor bathed in body fluid; aerotaxis.'],
    ALN: ['sensory', 0.84, 'Process-bearing neuron of the posterior body; oxygen circuits.'],
    PLN: ['sensory', 0.86, 'Posterior lateral neuron; oxygen circuits.'],
    HSN: ['motor', 0.50, 'Serotonergic egg-laying motor neuron; also slows locomotion on food.'],

    // --- tail ganglia ---------------------------------------------------------
    PHA: ['sensory', 'tail', 'Phasmid chemosensor: tail avoidance; modulates how long a reversal lasts.'],
    PHB: ['sensory', 'tail', 'Phasmid chemosensor: repellent avoidance.'],
    PHC: ['sensory', 'tail', 'Tail mechano/thermosensor.'],
    PQR: ['sensory', 'tail', 'Oxygen sensor of the tail.'],
    LUA: ['inter', 'tail', 'Lumbar interneuron: relays tail sensory input to the command neurons.'],
    DVA: ['inter', 'tail', 'Stretch-sensitive tail interneuron — proprioceptive feedback that tunes bending amplitude.'],
    DVB: ['motor', 'tail', 'GABAergic tail motor neuron; enteric (defecation) muscle.'],
    DVC: ['inter', 'tail', 'Tail interneuron; modulates reversal.'],
    PVN: ['inter', 'tail', 'Preanal-ganglion interneuron.'],
    PVP: ['inter', 'tail', 'Interneuron projecting the length of the cord; coordinates locomotion state.'],
    PVQ: ['inter', 'tail', 'Interneuron running the ventral cord to the nerve ring.'],
    PVR: ['inter', 'tail', 'Lumbar-ganglion interneuron.'],
    PVT: ['inter', 'tail', 'Interneuron running the full length of the cord; a state hub.'],
    PVW: ['inter', 'tail', 'Lumbar-ganglion interneuron.'],
    PDA: ['motor', 'tail', 'Tail motor neuron of the preanal ganglion.'],
    PDB: ['motor', 'tail', 'Tail motor neuron of the preanal ganglion.'],
};

// how many members each cord class has, for index -> body-position mapping
const CORD_N = { AS: 11, DA: 9, DB: 7, DD: 6, VA: 12, VB: 11, VC: 5, VD: 13 };
// lane offsets in the body strip: negative = dorsal (above), positive = ventral
const CORD_LANE = { AS: -0.95, DA: -0.72, DB: -0.48, DD: -0.24, VD: 0.24, VB: 0.48, VA: 0.72, VC: 0.95 };

/**
 * Build per-neuron metadata for a list of neuron names (WORM_NEURONS order).
 * Returns objects: { i, name, cls, side, sub, type, place, role, group, ap }
 */
export function describeNeurons(names) {
    return names.map((name, i) => {
        const { cls, index, side, sub } = parseName(name);
        const entry = CLASSES[cls] || ['inter', 'inter', ''];
        const [type, place, role, group] = entry;
        const n = {
            i, name, cls, index, side, sub, type, role,
            group: group || null,
            place: typeof place === 'number' ? 'body' : place,
            ap: null, lane: 0,
        };
        if (typeof place === 'number') {
            n.ap = place;
            n.lane = sub === 'D' ? -0.55 : (side === 'L' ? 0.5 : 0.62);
        } else if (place === 'cord') {
            const total = CORD_N[cls] || 12;
            n.ap = 0.19 + 0.64 * (index - 1) / Math.max(1, total - 1);
            n.lane = CORD_LANE[cls] ?? 0;
        } else if (place === 'tail') {
            n.ap = 0.90;
        }
        return n;
    });
}
