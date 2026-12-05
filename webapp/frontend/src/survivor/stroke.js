// One breaststroke in garment coordinates. Columns are hand width, height, reach,
// torso pitch, flotation height, knee flexion and forward speed.
const poses = [
  [0.11717, 0.15017, 0.48767, 0.76833, 0.08467, 0.16333, 0.23],
  [0.12812, 0.14915, 0.49335, 0.77354, 0.08285, 0.14188, 0.20083],
  [0.15783, 0.143, 0.48917, 0.77, 0.08317, 0.13167, 0.17667],
  [0.21606, 0.12783, 0.46875, 0.75333, 0.0865, 0.15042, 0.15125],
  [0.28967, 0.10567, 0.42583, 0.72667, 0.09283, 0.20167, 0.13333],
  [0.35806, 0.0801, 0.35812, 0.69396, 0.10183, 0.28646, 0.13271],
  [0.39383, 0.05517, 0.27917, 0.655, 0.11283, 0.41, 0.14833],
  [0.37619, 0.03585, 0.20675, 0.61125, 0.12462, 0.56958, 0.17646],
  [0.31767, 0.03067, 0.15983, 0.575, 0.13417, 0.72667, 0.21333],
  [0.2401, 0.04537, 0.15323, 0.55917, 0.13848, 0.83521, 0.25542],
  [0.16917, 0.07133, 0.184, 0.56833, 0.13667, 0.855, 0.3],
  [0.12558, 0.09785, 0.24337, 0.60229, 0.12887, 0.7625, 0.34167],
  [0.1065, 0.1205, 0.317, 0.65, 0.11733, 0.595, 0.36333],
  [0.10321, 0.13687, 0.38929, 0.69833, 0.10483, 0.40646, 0.35104],
  [0.10717, 0.1465, 0.44533, 0.73667, 0.09433, 0.25667, 0.315],
  [0.11167, 0.14996, 0.47512, 0.75813, 0.088, 0.1875, 0.27062],
];
export const strokePeriod = 2.8;

// Periodic cubic interpolation keeps both the hands and their velocity continuous at the wrap.
export function sampleStroke(time, values) {
  const position = (time / strokePeriod % 1) * poses.length;
  const index = Math.floor(position);
  const f = position - index;
  const at = offset => poses[(index + offset + poses.length) % poses.length];
  const before = at(-1), start = at(0), end = at(1), after = at(2);
  for (let channel = 0; channel < start.length; channel++) {
    const a = start[channel], b = end[channel];
    const m = .5 * (b - before[channel]), n = .5 * (after[channel] - a);
    values[channel] = a + f * (m + f * (3 * (b - a) - 2 * m - n + f * (2 * (a - b) + m + n)));
  }
}
