'use client';

interface CharacterCounterProps {
  count: number;
  min: number;
  max: number;
}

export default function CharacterCounter({ count, min, max }: CharacterCounterProps) {
  let color = '#dc3545';
  if (count >= min && count <= max) {
    color = '#28a745';
  } else if (
    (count >= min - 10 && count < min) ||
    (count > max && count <= max + 10)
  ) {
    color = '#f0ad4e';
  }

  return (
    <span
      style={{
        fontSize: '0.7rem',
        fontFamily: 'monospace',
        color,
        fontWeight: 600,
      }}
    >
      {count} / {min}–{max} chars
    </span>
  );
}
