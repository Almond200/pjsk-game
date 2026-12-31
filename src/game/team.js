export const skills = {
  score: {
    name: "Score up",
    bonus: 120,
    info: "+120% score",
    color: "#98bdf9",
  },
  perfect: {
    name: "Perfect scorer",
    bonus: 130,
    perfect: true,
    info: "+130% on Perfect",
    color: "#c6aff7",
  },
  heal: {
    name: "Healer",
    bonus: 100,
    heal: 450,
    info: "+450 life · +100% score",
    color: "#83d7c0",
  },
  lock: {
    name: "Perfect lock",
    bonus: 100,
    info: "Bad or better → Perfect · +100%",
    color: "#f1bd81",
  },
  life: {
    name: "Life scorer",
    info: "+90% below 800 life · +120–140% above",
    color: "#ed99b6",
  },
  combo: {
    name: "Combo scorer",
    info: "+140% until a break, then +90%",
    color: "#ffad97",
  },
  recovery: {
    name: "Perfect healer",
    heal: 800,
    bonus: 80,
    perfect: true,
    info: "+800 life · +80% on Perfect",
    color: "#9cd6ee",
  },
  off: {
    name: "No effect",
    bonus: 0,
    info: "Unassisted play",
    color: "#9da4b3",
  },
};
export const defaultTeam = ["score", "heal", "perfect", "lock", "combo"];
export function schedule(team, first, last, random = Math.random, markers) {
  if (!team) return [];
  const order = [0, 1, 2, 3, 4];
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.push(0);
  const start = Math.max(0, first - 300);
  const interval = (last + 250 - start) / 6;
  return order.map((slot, i) => {
    const timed = markers?.length === order.length;
    const t = timed ? markers[i] : start + i * interval;
    return {
      slot,
      key: team[slot],
      t,
      end:
        t + Math.min(5000, timed ? (markers[i + 1] ?? Infinity) - t : interval),
      encore: i === 5,
    };
  });
}
export function updateSkill(run, t) {
  while (run.events[run.next]?.t <= t) {
    const event = run.events[run.next++];
    const skill = skills[event.key];
    const before = run.life;
    if (skill.heal && run.life > 0) {
      run.life = Math.min(2000, run.life + skill.heal);
    }
    const bonus =
      event.key === "life"
        ? run.life < 800
          ? 90
          : 120 + Math.min(20, Math.floor((run.life - 800) / 10))
        : event.key === "combo"
          ? 140
          : skill.bonus;
    run.skill = { ...event, ...skill, bonus, restored: run.life - before };
  }
  if (run.skill?.end <= t) run.skill = null;
}
export function skillHit(run, t, grade) {
  updateSkill(run, t);
  const s = run.skill;
  if (!s) return { grade, multiplier: 1 };
  if (s.key === "lock" && grade < 4) grade = 0;
  if (s.key === "combo" && grade > 1) s.bonus = 90;
  return {
    grade,
    multiplier: s.perfect && grade !== 0 ? 1 : 1 + s.bonus / 100,
  };
}

export function skillDetails(skill) {
  const score =
    "+" + skill.bonus + "% " + (skill.perfect ? "Perfect score" : "score");
  if (skill.heal) return "+" + skill.restored + " life · " + score;
  if (skill.key === "lock") return "Bad or better → Perfect · " + score;
  return score;
}
