export const difficulties = [
  "Easy",
  "Normal",
  "Hard",
  "Expert",
  "Master",
  "Append",
];
export function browse(
  songs,
  { query, category, favorites, sort, difficulty },
) {
  const matches = songs.filter(
    (song) =>
      (category === "All" ||
        song.tags.includes(category) ||
        (category === "Saved" && favorites.has(song.id))) &&
      [
        song.title,
        song.artist,
        song.reading,
        song.original || "",
        song.english || "",
      ].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  if (sort === 1 || sort === 2) {
    const key = sort === 1 ? "title" : "artist";
    matches.sort((a, b) => a[key].localeCompare(b[key]));
  }
  if (sort >= 3)
    matches.sort((a, b) => {
      const x = a.levels[difficulty],
        y = b.levels[difficulty];
      if (!x || !y) return Number(!x) - Number(!y);
      return (
        (sort === 3 ? 1 : -1) *
        (parseFloat(x.replace("+", ".5")) - parseFloat(y.replace("+", ".5")))
      );
    });
  return matches;
}
