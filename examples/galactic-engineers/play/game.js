// Playable adaptation of Bridge's Galactic Engineers. Costs are market energy, then hand materials.
const CARDS = [
  ["Solar Energy", 1, 0, "Gain 2 energy now.", "#ffd779"],
  ["Mineral Ore", 1, 0, "Gain 2 materials now.", "#87e8c2"],
  ["Solar Array", 3, 2, "1 star. +1 energy each turn.", "#8acaff"],
  ["Mining Rig", 3, 2, "1 star. +1 material each turn.", "#89daeb"],
  ["Habitat", 5, 4, "Score 1 star at each round end.", "#ffc68d"],
  ["Advanced Panels", 3, 1, "Double one array’s output. +3 stars.", "#cbacff"],
  ["Enhanced Drills", 3, 1, "Double one rig’s output. +3 stars.", "#cfaff9"],
  ["Emergency Shield", 2, 0, "Block the next Shortage for 3 stars, or earn 1 at upkeep.", "#f9959c"],
  ["Redistribution", 3, 0, "When your rival next buys, gain 2 materials and 1 star.", "#fe9eac"],
  ["Solar Flare", 4, 0, "Gain 1 star plus 1 per array. +1 energy.", "#fc9961"],
  ["Resource Shortage", 3, 0, "Rival loses 2 materials. Score 2 stars unless blocked.", "#ff8c70"],
].map(([name, cost, build, effect, color], id) => ({ name, cost, build, effect, color, id }));
const $ = (id) => document.getElementById(id);
const other = (who) => (who === "player" ? "opponent" : "player");
let gameState, timer;
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function station(name) {
  return {
    name,
    energy: 0,
    materials: 1,
    hand: [],
    deck: shuffle([0, 1, 2, 3, 0, 1]),
    discard: [],
    units: [],
    armed: [],
    points: 0,
  };
}
function log(s) {
  gameState.log.unshift(s);
  gameState.log.length = Math.min(40, gameState.log.length);
}
function restart() {
  clearTimeout(timer);
  if ($("modal").open) $("modal").close();
  const supply = shuffle(Array.from({ length: 6 }, () => [2, 3, 4, 4, 5, 6, 7, 8, 9, 10]).flat());
  const market = [4, ...supply.splice(0, 4)];
  supply.push(4);
  shuffle(supply);
  gameState = {
    player: station("You"),
    opponent: station("Vega"),
    supply,
    market,
    round: 1,
    who: "player",
    log: [],
    over: false,
  };
  log("Round 1 · Build your station. Play a card or buy a blueprint.");
  begin("player");
  render();
}
function begin(who) {
  const p = gameState[who];
  gameState.who = who;
  if (p.armed.includes(7)) {
    p.points++;
    p.armed.splice(p.armed.indexOf(7), 1);
    p.discard.push(7);
    log(p.name + " · Unused shield converted to 1 star.");
  }
  p.energy = 3;
  p.materials += 1;
  for (const unit of p.units) {
    if (unit.id === 2) p.energy += unit.level;
    if (unit.id === 3) p.materials += unit.level;
  }
  while (p.hand.length < 3) {
    if (!p.deck.length) p.deck = shuffle(p.discard.splice(0));
    if (!p.deck.length) break;
    p.hand.push(p.deck.pop());
  }
}
function canPlay(p, id) {
  if (p.materials < CARDS[id].build) return false;
  if (id === 5 || id === 6) return p.units.some((u) => u.id === id - 3 && u.level === 1);
  if (id === 7 || id === 8) return !p.armed.includes(id);
  return true;
}
function trigger(p, id) {
  const i = p.armed.indexOf(id);
  if (i < 0) return false;
  p.armed.splice(i, 1);
  p.discard.push(id);
  log(p.name + " · " + CARDS[id].name + " triggered.");
  return true;
}
function play(i) {
  const who = gameState.who,
    p = gameState[who],
    rival = gameState[other(who)],
    id = p.hand[i];
  if (gameState.over || id === undefined || !canPlay(p, id)) return;
  p.hand.splice(i, 1);
  p.materials -= CARDS[id].build;
  log(p.name + " · Played " + CARDS[id].name + ".");
  if (id >= 2 && id <= 4) {
    p.units.push({ id, level: 1 });
    if (id !== 4) p.points++;
  } else if (id === 5 || id === 6) {
    p.units.find((u) => u.id === id - 3 && u.level === 1).level = 2;
    p.points += 3;
  } else if (id === 7 || id === 8) p.armed.push(id);
  else {
    if (id === 0) p.energy += 2;
    if (id === 1) p.materials += 2;
    if (id === 9) {
      p.points += 1 + p.units.filter((u) => u.id === 2).length;
      p.energy++;
    }
    if (id === 10) {
      if (trigger(rival, 7)) rival.points += 3;
      else {
        p.points += 2;
        rival.materials = Math.max(0, rival.materials - 2);
      }
    }
    p.discard.push(id);
  }
}
function buy(i) {
  const g = gameState,
    p = g[g.who],
    rival = g[other(g.who)],
    id = g.market[i];
  if (g.over || id === undefined || p.energy < CARDS[id].cost) return;
  p.energy -= CARDS[id].cost;
  p.discard.push(id);
  if (g.supply.length) g.market[i] = g.supply.pop();
  else g.market.splice(i, 1);
  log(p.name + " · Bought " + CARDS[id].name + ".");
  if (trigger(rival, 8)) {
    rival.materials += 2;
    rival.points++;
  }
}
function endHand(p) {
  p.discard.push(...p.hand.splice(0));
}
function endTurn() {
  const g = gameState;
  if (g.over || g.who !== "player") return;
  endHand(g.player);
  begin("opponent");
  render();
  timer = setTimeout(() => {
    if (g === gameState) opponentTurn();
  }, 650);
}
function best(ids, allowed, score) {
  let winner = -1,
    high = -Infinity;
  ids.forEach((id, i) => {
    if (allowed(id) && score(id) > high) {
      high = score(id);
      winner = i;
    }
  });
  return winner;
}
function opponentTurn() {
  const g = gameState,
    p = g.opponent;
  if (g.over || g.who !== "opponent") return;
  for (;;) {
    const i = best(
      p.hand,
      (id) => canPlay(p, id),
      (id) => [20, 21, 4, 5, 11 - g.round, 7, 7, 12, 12, 15, 14][id],
    );
    if (i < 0) break;
    play(i);
  }
  const value = (id) => {
    if (id === 4) return g.round < 7 ? 10 : 3;
    if (id === 5 || id === 6) return p.units.some((u) => u.id === id - 3 && u.level === 1) ? 8 : 0;
    if (id === 9) return 4 + p.units.filter((u) => u.id === 2).length;
    if (id === 10) return g.player.armed.includes(7) ? 0 : 6;
    if (id === 2 || id === 3) return g.round < 5 ? 5 : 2;
    return 3;
  };
  while (g.round < 10) {
    const i = best(g.market, (id) => CARDS[id].cost <= p.energy && value(id) > 0, value);
    if (i < 0) break;
    buy(i);
  }
  endHand(p);
  for (const side of [p, g.player]) side.points += side.units.filter((u) => u.id === 4).length;
  if (g.round === 10) {
    g.over = true;
    const diff = g.player.points - p.points;
    const result = diff === 0 ? "Draw" : diff > 0 ? "You win" : "Vega wins";
    log(result + " · Final score " + g.player.points + " to " + p.points + ".");
    render();
    dialog(
      result,
      "<p>Your station: " +
        g.player.points +
        " stars<br>Vega: " +
        p.points +
        " stars</p><p>All 10 rounds complete.</p>",
      "View board",
    );
  } else {
    g.round++;
    begin("player");
    log("Round " + g.round + " · Your turn.");
    render();
  }
}

function art({ id, color }) {
  const shapes = [
    '<circle r="19" fill="currentColor"/><circle r="26" stroke-dasharray="2 4" stroke-width="7"/>',
    '<path d="M-25 17L-33 -7 -22 -18 -12 -8 1 -28 15 -20 15 -2 26 -9 31 5 15 21Z" fill="#295a67"/><path d="M-14 18L1 -28 7 16 15 -20M-25 17L-22 -18 -8 15M7 16L26 -9"/>',
    '<g transform="rotate(-21)"><path d="M-45 0H45M0 -23V23"/><rect x="-10" y="-11" width="20" height="22" rx="4" fill="#355775"/><path d="M-49 -13H-16V13H-49ZM16 -13H49V13H16Z" fill="#27588c"/><path d="M-49 0H-16M16 0H49M-38 -13V13M-27 -13V13M27 -13V13M38 -13V13"/></g>',
    '<path d="M-42 27L-23 3H16L48 29M-18 4L-8 -24H8L19 4M-14 -8H13M-26 3H27M0 -25V21M-6 9L0 22 6 9M8 -24H29L15 -8"/>',
    '<path d="M-39 14A39 39 0 0 1 39 14ZM-20 14Q-20 -25 0 -25Q20 -25 20 14M-35 -2H35M-45 15H45M-39 20H39"/><path fill="#955744" d="M-20 14V3H-12V-7H-4V14M2 14V-14H9V0H20V14"/>',
    '<g transform="skewX(-26)"><path d="M-34 -18H34V18H-34Z" fill="#50367b"/><path d="M-34 0H34M-34 -9H34M-34 9H34M-18 -18V18M0 -18V18M18 -18V18"/></g><path d="M0 -24L-12 1H-1L-5 22 14 -5H3L8 -24Z" fill="currentColor"/>',
    '<path d="M-20 -17L0 29 20 -17Z" fill="#57397c"/><path stroke-width="4" d="M-24 -23H24M-22 -10L20 -16M-14 2L14 -3M-9 12L9 9M-36 9L-19 23M31 8L17 22"/>',
    '<path d="M0 -26L25 -16Q24 14 0 27Q-24 14 -25 -16Z" fill="#61314e"/><path d="M0 -18L17 -10Q15 11 0 18Q-15 11 -17 -10ZM0 -18V18"/>',
    '<circle cx="-25" cy="3" r="11"/><circle cx="25" cy="-3" r="11"/><path d="M-29 -15Q0 -35 23 -19L12 -18M29 15Q0 35 -23 19L-12 18M-12 0H12"/>',
    '<path d="M-59 15Q-18 -39 27 12T60 -7M-59 18Q-28 -22 21 18T60 -2M-53 20Q-35 -47 25 6T60 -12"/><circle cx="-20" cy="12" r="17" fill="currentColor"/>',
    '<path d="M-30 21L0 -27 30 21Z" fill="#6d3534"/><path stroke-width="5" d="M0 -10V6M0 10V14"/>',
  ];
  return `<svg aria-hidden="true" viewBox="0 0 160 80" style="color:${color}">
    <circle cx="139" cy="16" r="24" fill="currentColor" opacity=".17"/>
    <ellipse cx="139" cy="16" rx="39" ry="6" fill="none" stroke="currentColor" opacity=".42" transform="rotate(-26 139 16)"/>
    ${Array.from({ length: 29 }, (_, i) => `<circle cx="${(i * 53) % 160}" cy="${(i * i * 23 + id * 13) % 76}" r="${i % 4 ? 0.6 : 1}" fill="#d8ebff" opacity=".7"/>`).join("")}
    <path d="M0 65L30 51 60 68 98 55 117 64 160 46V80H0Z" fill="currentColor" opacity=".16"/>
    <path d="M0 72L23 64 90 75 127 65 160 71V80H0Z" fill="currentColor" opacity=".28"/>
    <g transform="translate(80 39)" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round">${shapes[id]}</g></svg>`;
}
function showCards(ids, market) {
  const g = gameState,
    p = g.player;
  const row = $(market ? "market" : "player-hand");
  row.replaceChildren();
  ids.forEach((id, i) => {
    const c = CARDS[id],
      button = document.createElement("button");
    button.className = "card";
    button.style.setProperty("--ink", c.color);
    const ready = market ? p.energy >= c.cost : canPlay(p, id);
    button.disabled = g.over || g.who !== "player" || !ready;
    const price = market ? "⚡ " + c.cost : c.build ? "◆ " + c.build : "Free";
    const action = market
      ? "Buy"
      : ready
        ? "Play"
        : id === 5
          ? "Need array"
          : id === 6
            ? "Need rig"
            : id === 7 || id === 8
              ? "Armed"
              : "Build";
    button.innerHTML =
      art(c) +
      "<strong>" +
      c.name +
      "</strong><span class='desc'>" +
      c.effect +
      "</span><span class='cost'><span>" +
      action +
      "</span><span>" +
      price +
      "</span></span>";
    button.onclick = () => {
      if (button.disabled || g.who !== "player" || g !== gameState) return;
      market ? buy(i) : play(i);
      render();
    };
    row.append(button);
  });
}
function render() {
  const g = gameState,
    p = g.player;
  for (const who of ["player", "opponent"]) {
    const side = g[who];
    $(who + "-stats").innerHTML =
      "<b>⚡ " + side.energy + "</b><i>◆ " + side.materials + "</i><span>★ " + side.points + "</span>";
    const names = side.units
      .map((u) => CARDS[u.id].name + (u.level === 2 ? " ×2" : ""))
      .concat(side.armed.map((id) => "◈ " + CARDS[id].name));
    $(who + "-play-area").innerHTML =
      names.map((n) => "<span class='unit'>" + n + "</span>").join("") ||
      "<small>No structures in orbit</small>";
  }
  $("round").textContent = "Round " + g.round + " / 10";
  $("cycle").textContent = "Deck " + p.deck.length + " · Discard " + p.discard.length;
  $("supply").textContent = g.supply.length + " in supply · Purchases go to discard";
  $("end-turn-btn").disabled = g.over || g.who !== "player";
  $("end-turn-btn").textContent = g.over
    ? "Match over"
    : g.who === "player"
      ? "End turn →"
      : "Vega is building…";
  showCards(g.market, true);
  showCards(p.hand, false);
  $("log-content").innerHTML = g.log.map((line) => "<div>" + line + "</div>").join("");
  $("log-content").scrollTop = 0;
}
function dialog(title, html, action) {
  $("caption").textContent = title;
  $("body").innerHTML = html;
  $("dismiss").textContent = action;
  $("modal").showModal();
}
$("help").onclick = () =>
  dialog(
    "How to play",
    `<p>Outscore Vega in 10 rounds. You act first, then Vega. Both start with the same six blueprints, shuffled separately.</p>
<p>Each turn, energy resets to 3 and you gain 1 material. Arrays supply extra energy and rigs add materials. Only materials carry over.</p>
<p>Play any available cards in your hand. Structures stay in orbit. Upgrades attach to the first matching unmodified structure. Reactions stay armed until triggered or expired.</p>
<p>Buy from the shared market with energy. Purchases and spent one-shot cards go to your discard. End your turn to discard the rest of your hand. Draw three next turn, reshuffling your discard when needed.</p>
<p>Habitats earn a star after both players act, including the round they enter play. Purchases in the final round won't be drawn. Equal scores are a draw.</p>`,
    "Back to game",
  );
$("dismiss").onclick = () => $("modal").close();
$("end-turn-btn").onclick = endTurn;
$("restart-btn").onclick = restart;
restart();
