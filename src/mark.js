// The mark is a T-handle showing the Dzhanibekov effect: its arms whirl around the stem,
// the intermediate axis, until the stem flips 180 degrees into the logo's pose. We integrate Euler's
// equations backwards from the authored pose, then play the motion forwards into it.
const mark = document.querySelector('svg.hero-mark');

if (mark && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const bar = mark.querySelector('[data-mark-bar]');
  const stem = mark.querySelector('[data-mark-stem]');
  const vector = mark.querySelector('[data-mark-vector]');
  const armsTrace = mark.querySelector('[data-trace-arms]');
  const stemTrace = mark.querySelector('[data-trace-stem]');
  const parts = [bar, stem, vector, armsTrace, stemTrace];
  const resting = parts.map(part => part.getAttribute('d'));

  const turns = 5.5;        // spins of the arms before settling
  const duration = 6500;    // milliseconds
  const settle = 0.45;      // final share of the duration spent slowing down
  const armWeight = 2.5;    // density of the arms relative to the stem; heavier flips more crisply
  const wobble = -1.6e-5;   // disturbance left at rest; nearer zero flips earlier. The sign and size
                            // also steer the flip along the red ring, so retune with care
  const follow = 700;       // milliseconds the red arrow takes to catch up with the stem

  // Resting pose in 3D: x right, y down, z towards the viewer. Depth follows from the
  // red ring's 51:111 foreshortening and from the stem being perpendicular to the bar.
  const junction = [155.5, 170];
  const barRest = [116.5, -150, 98.26];
  const stemRest = [127.5, 170, 108.34];
  const stemCorners = [[153, 171], [161, 165], [285, 334], [281, 346]];

  const radians = degrees => degrees * Math.PI / 180;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const barLength = Math.hypot(...barRest);
  const stemLength = Math.hypot(...stemRest);

  // The T turns about its centre of mass, just down the stem from the arms. Its moments
  // about the bar, the stem and the normal come out least, intermediate and greatest.
  const armMass = armWeight * 2 * barLength;
  const balance = stemLength / (2 * (armMass + stemLength));
  const pivot = junction.map((value, i) => value + balance * stemRest[i]);
  const aboutBar = stemLength ** 3 / 12 + stemLength * ((0.5 - balance) * stemLength) ** 2
    + armMass * (balance * stemLength) ** 2;
  const aboutStem = armMass * (2 * barLength) ** 2 / 12;
  const inertia = [aboutBar, aboutStem, aboutBar + aboutStem];

  // State: body-frame spin (3), bar direction (3), stem direction (3).
  const derivative = s => {
    const [p, q, r] = s;
    const e1 = s.slice(3, 6);
    const e2 = s.slice(6, 9);
    const e3 = cross(e1, e2);
    const spin = e1.map((_, i) => p * e1[i] + q * e2[i] + r * e3[i]);
    return [
      (inertia[1] - inertia[2]) * q * r / inertia[0],
      (inertia[2] - inertia[0]) * r * p / inertia[1],
      (inertia[0] - inertia[1]) * p * q / inertia[2],
      ...cross(spin, e1), ...cross(spin, e2)
    ];
  };
  const advance = (s, d, h) => s.map((value, i) => value + d[i] * h);
  const total = turns * 2 * Math.PI;
  const steps = turns * 400;
  const h = -total / steps;
  const poses = [[wobble, 1, 0, ...barRest.map(v => v / barLength), ...stemRest.map(v => v / stemLength)]];
  for (let i = 0; i < steps; i += 1) {
    const s = poses[i];
    const a = derivative(s);
    const b = derivative(advance(s, a, h / 2));
    const c = derivative(advance(s, b, h / 2));
    const d = derivative(advance(s, c, h));
    poses.push(s.map((value, j) => value + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])));
  }

  // Angle between the stem and its final direction: half a turn before the flip, then zero.
  const [p0, q0] = poses[0];
  const momentum = [0, 1, 2].map(i => inertia[0] * p0 * poses[0][3 + i] + inertia[1] * q0 * poses[0][6 + i]);
  const lean = s => Math.acos(Math.max(-1, Math.min(1,
    (s[6] * momentum[0] + s[7] * momentum[1] + s[8] * momentum[2]) / Math.hypot(...momentum))));
  const leans = poses.map(lean);
  const landedAt = Math.max(leans.findIndex(angle => angle > radians(3)), 1);
  const liftedAt = Math.max(leans.findIndex(angle => angle > radians(177)), landedAt + 1);

  // Keep the stem's width and angled cut while its projected length and direction change.
  const stemSpan = Math.hypot(stemRest[0], stemRest[1]);
  const corners = stemCorners.map(([x, y]) => {
    const dx = x - junction[0];
    const dy = y - junction[1];
    return {
      along: (dx * stemRest[0] + dy * stemRest[1]) / stemSpan ** 2,
      across: (dy * stemRest[0] - dx * stemRest[1]) / stemSpan
    };
  });

  // Centre form of the resting arc: M91 207 A111 51 38 1 1 130 233.5
  const tilt = radians(38);
  const ringPoint = degrees => {
    const x = 111 * Math.cos(radians(degrees));
    const y = 51 * Math.sin(radians(degrees));
    return `${(128.616 + x * Math.cos(tilt) - y * Math.sin(tilt)).toFixed(2)} ${(171.837 + x * Math.sin(tilt) + y * Math.cos(tilt)).toFixed(2)}`;
  };
  // Steady spin, then constant deceleration to a stop.
  const speed = 1 / (1 - settle / 2);
  const remainingAt = progress => total * (progress < 1 - settle
    ? 1 - speed * progress
    : speed * (1 - progress) ** 2 / (2 * settle));
  const progressAt = remaining => {
    const share = remaining / total;
    const steady = (1 - share) / speed;
    return steady < 1 - settle ? steady : 1 - Math.sqrt(2 * settle * share / speed);
  };

  // How far round its ring the red arrow has been drawn, from 0 to 1. It is the share of the
  // flip completed, averaged over the last moments: it sets off with the stem, follows the
  // same rhythm, and closes smoothly just after the stem lands.
  const flipShare = time => {
    if (time <= 0) return 0;
    const position = remainingAt(Math.min(time / duration, 1)) / total * steps;
    if (position <= landedAt) return 1;
    if (position >= liftedAt) return 0;
    const index = Math.floor(position);
    const angle = leans[index] + (leans[index + 1] - leans[index]) * (position - index);
    return Math.max(0, Math.min(1, (leans[liftedAt] - angle) / (leans[liftedAt] - leans[landedAt])));
  };
  const drawnAt = time => {
    const samples = 24;
    let sum = 0;
    for (let i = 0; i < samples; i += 1) sum += flipShare(time - follow * (i + 0.5) / samples);
    return sum / samples;
  };

  // Background traces: arcs of large circles about the T, projected like the T itself.
  // `u` and `v` are perpendicular unit vectors spanning the circle's plane.
  const arc = (u, v, radius, from, to) => {
    const points = [];
    for (let i = 0; i <= 60; i += 1) {
      const angle = radians(from + (to - from) * i / 60);
      const x = junction[0] + radius * (Math.cos(angle) * u[0] + Math.sin(angle) * v[0]);
      const y = junction[1] + radius * (Math.cos(angle) * u[1] + Math.sin(angle) * v[1]);
      points.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `M${points.join(' L')}`;
  };
  // One arc trails each arm, in the plane the arms sweep.
  const armsPath = (e1, e3) => `${arc(e1, e3, 700, 8, 158)} ${arc(e1, e3, 700, 188, 338)}`;
  // The other lies parallel to the red ring and circles with the red arrow.
  const ringU = [Math.cos(tilt), Math.sin(tilt)];
  const ringV = [-Math.sin(tilt) * 51 / 111, Math.cos(tilt) * 51 / 111];
  const stemPath = head => arc(ringU, ringV, 600, head - 300, head);

  // `remaining` is the spin angle left before the resting pose.
  const draw = remaining => {
    const position = remaining / total * steps;
    const index = Math.min(Math.floor(position), steps - 1);
    const mix = position - index;
    const at = i => poses[index][i] * (1 - mix) + poses[index + 1][i] * mix;

    const sx = at(6) * stemLength;
    const sy = at(7) * stemLength;
    const jx = pivot[0] - balance * sx;
    const jy = pivot[1] - balance * sy;

    const bx = at(3) * barLength;
    const by = at(4) * barLength;
    bar.setAttribute('d', `M${(jx - bx).toFixed(2)} ${(jy - by).toFixed(2)} L${(jx + bx).toFixed(2)} ${(jy + by).toFixed(2)}`);

    const span = Math.hypot(sx, sy) || 1;
    stem.setAttribute('d', `M${corners.map(({ along, across }) =>
      `${(jx + along * sx - across * sy / span).toFixed(2)} ${(jy + along * sy + across * sx / span).toFixed(2)}`).join(' L')} Z`);

    const drawn = drawnAt(progressAt(remaining) * duration);
    const sweep = 335.2706 * drawn;
    vector.style.visibility = sweep > 8 ? 'visible' : 'hidden';
    if (sweep > 8) vector.setAttribute('d', `M${ringPoint(94.1295)} A111 51 38 ${sweep > 180 ? 1 : 0} 1 ${ringPoint(94.1295 + sweep)}`);

    const e1 = [at(3), at(4), at(5)];
    armsTrace.setAttribute('d', armsPath(e1, cross(e1, [at(6), at(7), at(8)])));
    stemTrace.setAttribute('d', stemPath(69.4001 + 360 * drawn));
  };

  let start;
  const frame = now => {
    start ??= now;
    const progress = Math.min((now - start) / duration, 1);
    if (progress === 1) {
      parts.forEach((part, i) => part.setAttribute('d', resting[i]));
      vector.style.visibility = '';
      return;
    }
    draw(remainingAt(progress));
    requestAnimationFrame(frame);
  };
  draw(total);
  // Restart the entrance fade so the starting pose never appears as a jump.
  mark.style.animation = 'none';
  mark.getBoundingClientRect();
  mark.style.animation = '';
  requestAnimationFrame(frame);
}
