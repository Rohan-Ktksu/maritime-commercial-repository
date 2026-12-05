// One breaststroke. The wrist path is in swim-direction coordinates relative to the torso pivot.
// Columns are hand width, height, forward reach,
// torso pitch, flotation height, knee flexion and forward speed.
const poses = [
  [0.0955, -0.06267, 0.67833, 1.42833, 0.05267, 0.07667, 0.8],
  [0.10402, -0.06794, 0.68142, 1.42875, 0.05167, 0.07375, 0.69833],
  [0.13667, -0.07583, 0.666, 1.42167, 0.05167, 0.09333, 0.61667],
  [0.20794, -0.08529, 0.62385, 1.40292, 0.0539, 0.13562, 0.56146],
  [0.29683, -0.0965, 0.55383, 1.37167, 0.0585, 0.21167, 0.545],
  [0.37321, -0.10908, 0.46077, 1.32875, 0.06515, 0.33104, 0.57583],
  [0.40583, -0.11917, 0.36633, 1.27833, 0.07267, 0.48667, 0.64167],
  [0.37444, -0.12292, 0.29444, 1.2275, 0.07956, 0.6625, 0.72375],
  [0.30367, -0.12017, 0.26117, 1.19167, 0.08383, 0.82333, 0.79833],
  [0.22604, -0.112, 0.276, 1.18521, 0.08383, 0.92729, 0.85104],
  [0.16067, -0.10083, 0.32983, 1.21, 0.07983, 0.925, 0.91],
  [0.11937, -0.08915, 0.40827, 1.26146, 0.0729, 0.7875, 0.99708],
  [0.09833, -0.07833, 0.49433, 1.32167, 0.06533, 0.575, 1.06667],
  [0.09023, -0.06948, 0.57181, 1.37229, 0.05935, 0.36292, 1.06979],
  [0.0895, -0.0635, 0.63017, 1.40667, 0.0555, 0.19833, 1.01167],
  [0.09175, -0.06115, 0.66344, 1.42312, 0.05365, 0.10937, 0.91271],
];
export const strokePeriod = 2.8;
export const strokeDistance = strokePeriod * poses.reduce((sum, pose) => sum + pose[6], 0) / poses.length;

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
