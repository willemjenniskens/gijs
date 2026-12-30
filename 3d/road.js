// The shape of the road. Everything that has to follow the curves uses this.
// s is the position along the road (world z), offset the distance right of the center line.
window.road = (() => {
  // [curve size in meters, curve length factor]: smaller size = gentler curves.
  const CURVES = [[22, 90], [6, 41]];

  const x = s => CURVES.reduce((sum, [size, length]) => sum + size * (1 - Math.cos(s / length)), 0);
  const slope = s => CURVES.reduce((sum, [size, length]) => sum + size / length * Math.sin(s / length), 0);

  return {
    x,
    // Rotation around the Y axis that lines something up with the road.
    angle: s => Math.atan(slope(s)),
    // World position of a spot next to the road.
    point(s, offset) {
      const dx = slope(s);
      const length = Math.hypot(1, dx);
      return { x: x(s) + offset / length, z: s - offset * dx / length };
    }
  };
})();
