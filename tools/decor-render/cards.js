// The object behind a card on /pricing: the gold IDX mark rising over the IDX FULL card, seen
// frosted through its glass, crisp where it sticks out. Same studio light as the rest of the decor
// (scene.js passes the helpers in, and gives the cards' objects a brighter studio); the name carries
// the folder, so it renders into public/decor/cards/:
//   npm run render --prefix tools/decor-render -- cards/idx
export function cardObjects({ THREE, M, extrude, roundedPolygon, mesh, pose }) {
  /** Satin gold: rough enough to catch the studio's broad warm light at any angle. */
  const gold = () => M.gold(0.3);

  /* ── The IDX mark (src/components/icons.tsx → IDX_MARK, y up), 44.25 × 20 ── */
  const letterI = () => roundedPolygon([[0, 0], [5.5, 0], [5.5, 20], [0, 20]], 0.7);
  const letterD = () => {
    const s = new THREE.Shape();
    s.moveTo(7.25, 0);
    s.lineTo(15.25, 0);
    s.absarc(15.25, 10, 10, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(7.25, 20);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(12.75, 7);
    hole.lineTo(15.25, 7);
    hole.absarc(15.25, 10, 3, -Math.PI / 2, Math.PI / 2, false);
    hole.lineTo(12.75, 13);
    hole.closePath();
    s.holes.push(hole);
    return s;
  };
  const letterX = () =>
    roundedPolygon(
      [
        [22.25, 0],
        [29.25, 0],
        [33.25, 5.333],
        [37.25, 0],
        [44.25, 0],
        [36.75, 10],
        [44.25, 20],
        [37.25, 20],
        [33.25, 14.667],
        [29.25, 20],
        [22.25, 20],
        [29.75, 10],
      ],
      0.55,
    );
  const markDepth = { depth: 3.4, bevelThickness: 1.0, bevelSize: 0.62 };

  return {
    "cards/idx"() {
      const group = new THREE.Group();
      for (const shape of [letterI(), letterD(), letterX()]) group.add(mesh(extrude(shape, markDepth, false), gold()));
      return pose(group, 0.22, -0.55, 0.06);
    },
  };
}