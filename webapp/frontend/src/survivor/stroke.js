// One breaststroke. Wrist height is measured from the local moving surface.
// Columns are hand width, height, forward reach,
// torso pitch, flotation height, knee flexion and forward speed.
const poses = [
  [0.0955, 0.01817, 0.67833, 1.42833, 0.00767, 0.07667, 0.8],
  [0.10417, 0.01433, 0.68321, 1.42875, 0.00715, 0.07375, 0.69833],
  [0.13783, 0.0035, 0.68033, 1.42167, 0.0075, 0.09333, 0.61667],
  [0.21173, -0.0185, 0.66412, 1.40292, 0.00975, 0.13562, 0.56146],
  [0.305, -0.0495, 0.60367, 1.37167, 0.0135, 0.21167, 0.545],
  [0.3865, -0.08471, 0.47717, 1.32875, 0.01802, 0.33104, 0.57583],
  [0.42, -0.11517, 0.32467, 1.27833, 0.02267, 0.48667, 0.64167],
  [0.38154, -0.132, 0.19835, 1.2275, 0.02673, 0.6625, 0.72375],
  [0.30133, -0.13083, 0.13717, 1.19167, 0.02917, 0.82333, 0.79833],
  [0.21833, -0.11063, 0.16437, 1.18521, 0.02904, 0.92729, 0.85104],
  [0.15233, -0.07917, 0.25383, 1.21, 0.02617, 0.925, 0.91],
  [0.11398, -0.04571, 0.36908, 1.26146, 0.02094, 0.7875, 0.99708],
  [0.0965, -0.0165, 0.48183, 1.32167, 0.01533, 0.575, 1.06667],
  [0.09, 0.004, 0.57025, 1.37229, 0.01129, 0.36292, 1.06979],
  [0.0895, 0.0155, 0.63017, 1.40667, 0.009, 0.19833, 1.01167],
  [0.09175, 0.01921, 0.66344, 1.42312, 0.00808, 0.10937, 0.91271],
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

// Match the two travelling waves in the ocean vertex shader, in world coordinates.
export function swell(x,z,time) {
  return .036*Math.sin(-3.3*z+1.2*x+time*1.6)+.023*Math.sin(5.1*x+2.1*z+time*1.25);
}
export const swimLevel=-.020;
