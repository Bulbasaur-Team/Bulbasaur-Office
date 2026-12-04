/** Новогоднее оформление интерфейса: 1 декабря — 15 января включительно, по локальной дате. */
export function isNewYearSeason(now = new Date()): boolean {
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && day >= 1) || (month === 0 && day <= 15);
}

export function applyNewYearSeason(now = new Date()): void {
  document.documentElement.classList.toggle("season-ny", isNewYearSeason(now));
}
