/** A supplier rating shown as "4 / 5". */
export function RatingText({ value }: { value: number }) {
  return <span className="tabular-nums">{value} / 5</span>;
}
