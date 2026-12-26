/** A number whose digits roll to the new value. Screen readers and copying get the plain number. */
export function RollingNumber({ value }: { value: number }) {
  const digits = [...String(value)];
  // Keyed from the right so the ones digit stays the ones digit when the length changes.
  return <span className="roll"><span className="sr-only">{value}</span><span aria-hidden="true">{digits.map((digit, index) =>
    <span key={digits.length - index} className="roll-digit" style={{ "--digit": digit, "--place": digits.length - index - 1 } as React.CSSProperties} />)}</span></span>;
}
