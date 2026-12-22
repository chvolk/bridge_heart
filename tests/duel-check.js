// This fixed probe runs in Chromium alongside the game. No model code runs in Node.
(() => {
  const errors = [];
  const check = (ok, message) => {
    if (!ok) errors.push(message);
  };
  const row = (id) => document.getElementById(id);
  const expect = (actual, value, label) =>
    check(actual === value, label + " expected " + value + ", got " + actual);
  function setup(hand) {
    restart();
    const p = gameState.player;
    p.hand = [...hand];
    p.energy = 3;
    p.materials = 8;
    render();
    return p;
  }
  function use(id) {
    const index = gameState.player.hand.indexOf(id);
    const card = row("player-hand").children[index];
    if (!card || card.disabled) throw Error("Card " + id + " not playable with legal state");
    check(card.textContent.includes(CARDS[id].effect), "Missing visible effect for " + CARDS[id].name);
    card.click();
    check(!gameState.player.hand.includes(id), "Playing " + CARDS[id].name + " must consume it");
  }
  const cases = [
    [
      "Solar Energy",
      () => {
        const p = setup([0]);
        use(0);
        expect(p.energy, 5, "Gain 2 energy");
      },
    ],
    [
      "Mineral Ore",
      () => {
        const p = setup([1]);
        use(1);
        expect(p.materials, 10, "Gain 2 materials");
      },
    ],
    [
      "Solar Array",
      () => {
        const p = setup([2]);
        use(2);
        expect(p.materials, 6, "Array cost");
        expect(p.points, 1, "Array score");
        begin("player");
        expect(p.energy, 4, "Base +1 energy");
        begin("player");
        expect(p.energy, 4, "Persistent array");
      },
    ],
    [
      "Mining Rig",
      () => {
        const p = setup([3]);
        use(3);
        expect(p.materials, 6, "Rig cost");
        expect(p.points, 1, "Rig score");
        begin("player");
        expect(p.materials, 8, "Base +1 material");
        begin("player");
        expect(p.materials, 10, "Persistent rig");
      },
    ],
    [
      "Habitat",
      () => {
        const p = setup([4]);
        use(4);
        expect(p.materials, 4, "Habitat cost");
        for (let i = 1; i <= 2; i++) {
          endHand(p);
          gameState.who = "opponent";
          opponentTurn();
          expect(p.points, i, "Habitat round scoring");
        }
      },
    ],
    ...[5, 6].map((id) => [
      id === 5 ? "Advanced Panels" : "Enhanced Drills",
      () => {
        const p = setup([id, id - 3]);
        check(row("player-hand").children[0].disabled, "Cannot upgrade without a building");
        use(id - 3);
        use(id);
        expect(p.points, 4, "Upgrade adds 3 stars");
        expect(p.materials, 5, "Upgrade costs one");
        expect(p.units[0].level, 2, "Upgrade persists on matching structure");
        begin("player");
        if (id === 5) expect(p.energy, 5, "Double array income");
        else expect(p.materials, 8, "Double rig income");
      },
    ]),
    [
      "Emergency Shield",
      () => {
        const p = setup([7]);
        use(7);
        expect(p.points, 0, "Wait for attack");
        const ai = gameState.opponent;
        gameState.who = "opponent";
        ai.hand = [10];
        play(0);
        expect(p.points, 3, "Block reward");
        expect(p.materials, 8, "Prevent loss");
        expect(ai.points, 0, "Prevent scoring");
        check(!p.armed.includes(7) && p.discard.includes(7), "Shield must be consumed");
        const q = setup([7]);
        use(7);
        begin("player");
        expect(q.points, 1, "Unused shield expires for one star");
      },
    ],
    [
      "Redistribution",
      () => {
        const p = setup([8]);
        use(8);
        expect(p.points, 0, "Wait for rival purchase");
        const ai = gameState.opponent;
        gameState.who = "opponent";
        ai.energy = 20;
        buy(0);
        buy(0);
        expect(p.materials, 10, "Gain exactly two materials");
        expect(p.points, 1, "Trigger only once");
        check(!p.armed.includes(8) && p.discard.includes(8), "Consume reaction");
      },
    ],
    [
      "Solar Flare",
      () => {
        const p = setup([9]);
        p.units = [
          { id: 2, level: 1 },
          { id: 2, level: 2 },
          { id: 3, level: 1 },
        ];
        use(9);
        expect(p.points, 3, "1 plus one per array");
        expect(p.energy, 4, "Flare adds one energy");
      },
    ],
    [
      "Resource Shortage",
      () => {
        const p = setup([10]),
          ai = gameState.opponent;
        ai.materials = 5;
        use(10);
        expect(ai.materials, 3, "Opponent loses two materials");
        expect(p.points, 2, "Score two stars");
      },
    ],
  ];
  // Independent rule table. A renamed effect or a changed cost needs a new assertion.
  const rules = [
    [1, 0, "Gain 2 energy now."],
    [1, 0, "Gain 2 materials now."],
    [3, 2, "1 star. +1 energy each turn."],
    [3, 2, "1 star. +1 material each turn."],
    [5, 4, "Score 1 star at each round end."],
    [3, 1, "Double one array\u2019s output. +3 stars."],
    [3, 1, "Double one rig\u2019s output. +3 stars."],
    [2, 0, "Block the next Shortage for 3 stars, or earn 1 at upkeep."],
    [3, 0, "When your rival next buys, gain 2 materials and 1 star."],
    [4, 0, "Gain 1 star plus 1 per array. +1 energy."],
    [3, 0, "Rival loses 2 materials. Score 2 stars unless blocked."],
  ];
  expect(CARDS.length, cases.length, "All cards need effect tests");
  cases.forEach(([name, test], i) => {
    const before = errors.length;
    try {
      expect(CARDS[i].name, name, "Card " + i);
      const [cost, build, effect] = rules[i];
      expect(CARDS[i].effect, effect, "Effect text");
      expect(CARDS[i].cost, cost, "Energy price");
      expect(CARDS[i].build, build, "Material cost");
      test();
    } catch (e) {
      errors.push(e.message);
    }
    for (let j = before; j < errors.length; j++) errors[j] = name + ": " + errors[j];
  });
  const p = setup([]);
  p.energy = 0;
  gameState.market[0] = 4;
  render();
  check(row("market").children[0].disabled, "Cannot buy without energy");
  p.energy = 5;
  render();
  const supply = gameState.supply.length;
  row("market").children[0].click();
  check(
    p.energy === 0 && p.discard.includes(4) && !p.units.length && !p.hand.length,
    "Buy Habitat for 5 to discard only",
  );
  check(
    gameState.market.length === 5 && gameState.supply.length === supply - 1,
    "Immediately refill from shared supply",
  );
  p.deck = [];
  begin("player");
  check(p.hand.includes(4), "Purchased card must cycle back into hand");
  const broke = setup([4]);
  broke.materials = 0;
  render();
  check(row("player-hand").children[0].disabled, "Do not allow unaffordable buildings");
  restart();
  return errors;
})();
