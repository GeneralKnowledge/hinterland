// Talking to somebody: the page (a Leaf that is `low`) leaves the world in sight, and there the traveller looks them in the face. Afterwards everything is seen as before.
const RAD = Math.PI / 180;
export function facing(g) {
  const { st, shell, stage } = g;
  let was = null;
  // Whoever the page is named after, if they are here, or else whoever stands nearest: as they are drawn now.
  const near = (title = '') => {
    let best = null,
      least = 4;
    for (const o of g.crowd.list) {
      const own = o.p?.name && title.startsWith(o.p.name) ? 4 : 0,
        d = Math.hypot(o.x - st.x, o.z - st.z) - own;
      if (d < least && !o.dead) [best, least] = [o, d];
    }
    return best;
  };
  function face(o = near()) {
    if (!o || was) return;
    was = { first: st.first, yaw: st.yaw, pitch: st.pitch };
    const { fov } = stage.cam, // from the top to the bottom of the screen
      wide = innerWidth >= 800 || innerHeight <= 480, // then the page is at the right, else at the bottom
      t = Math.tan((fov * RAD) / 2),
      d = Math.max(0.6, Math.hypot(o.x - st.x, o.z - st.z)),
      up = Math.atan(((o.y ?? st.y) + 1.5 * (o.tall ?? 1) - st.y - 1.68) / d);
    g.view(true);
    st.yaw =
      Math.atan2(st.x - o.x, st.z - o.z) - (wide ? Math.atan(0.42 * t * (innerWidth / innerHeight)) : 0);
    st.pitch = up - (wide ? 0 : Math.atan(0.5 * t));
    for (const p of g.folk()) p.people.talks = o.id;
    for (let i = 0; i < 6; i++) g.update(0.1); // time to turn round
    g.draw(true);
  }
  const { aside, play } = shell;
  shell.aside = o => {
    aside.call(shell, o);
    if (o.el.classList.contains('low')) face(near(o.el.querySelector('h2')?.textContent));
  };
  shell.play = () => {
    if (was) {
      const { first, yaw, pitch } = was;
      was = null;
      for (const p of g.folk()) p.people.talks = null;
      Object.assign(st, { yaw, pitch });
      g.view(first);
    }
    play.call(shell);
  };
  return { face };
}
