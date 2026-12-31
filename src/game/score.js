// Local milestones for the game's standard 200k team power.
export const milestones = [
  ["C", 300000],
  ["B", 500000],
  ["A", 700000],
  ["S", 1000000],
];
export const scoreLimit = 1100000;
export function scoreRank(score) {
  return milestones.findLast(([, target]) => score >= target)?.[0] ?? "D";
}

export function scorePanel(root, settings) {
  const bar = root.querySelector(".scoreBar");
  const badge = root.querySelector(".scoreBadge");
  const points = root.querySelector("#points");
  const gain = root.querySelector(".scoreGain");
  const fill = bar.querySelector(".scoreFill");
  const marks = milestones.map(([rank, target]) => {
    const mark = document.createElement("span");
    mark.textContent = rank;
    mark.style.left = (target / scoreLimit) * 100 + "%";
    bar.append(mark);
    return mark;
  });
  let last = 0,
    changed = -Infinity;
  return (score, time) => {
    if (score !== last || time === 0) {
      const rank = scoreRank(score);
      points.textContent = String(score).padStart(7, "0");
      if (badge.textContent !== rank) {
        badge.textContent = rank;
        badge.dataset.rank = rank;
        if (
          score &&
          settings.effects === "Standard" &&
          !settings.lightweight &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          badge.animate(
            [{ transform: "scale(1.24)" }, { transform: "scale(1)" }],
            { duration: 240, easing: "ease-out" },
          );
      }
      bar.setAttribute("aria-valuenow", Math.min(score, scoreLimit));
      bar.setAttribute("aria-valuetext", score + " points, rank " + rank);
      fill.style.transform = "scaleX(" + Math.min(score / scoreLimit, 1) + ")";
      marks.forEach((mark, i) =>
        mark.classList.toggle("reached", score >= milestones[i][1]),
      );
      if (settings.scoreGain && score > last) {
        gain.textContent = "+" + (score - last);
        changed = time;
      } else changed = -Infinity;
      last = score;
    }
    if (gain.textContent && time - changed > 460) gain.textContent = "";
  };
}
