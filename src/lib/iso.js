/** Date helper used by the seed data: today + `o` days as YYYY-MM-DD. */
export const iso = (o) => {
  const d = new Date();
  d.setDate(d.getDate() + o);
  return d.toISOString().slice(0, 10);
};
