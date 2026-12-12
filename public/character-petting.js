// Adapted from CX ArtLab BoopFace v0.9.2 src/boopface-petting.js (MIT).
// Commit f2643b0fc72eaf8fa388ecd2690dec70281e8825. Full notice: /vendor/boopface/LICENSE.
// Extracts normalized stroke recognition; Moshu owns the artwork and pose layer.
export function pettingDetector() {
  let previous = null, direction = 0, distance = 0, strokes = [], cooldown = 0;
  const reset = () => { previous = null; direction = 0; distance = 0; strokes = []; };
  return { reset, move(x, y, time, enabled = true) {
    if(!enabled || x <= .14 || x >= .86 || y <= .04 || y >= .5) { reset(); return false; }
    if(previous !== null) {
      const dx = x - previous, next = Math.sign(dx);
      if(next && next !== direction) {
        if(distance > .12) { strokes = strokes.filter(t => time - t < 1600); strokes.push(time); }
        direction = next; distance = 0;
      }
      distance += Math.abs(dx);
    }
    previous = x;
    if(strokes.length >= 3 && time >= cooldown) { cooldown = time + 5000; reset(); return true; }
    return false;
  }};
}
