import { gameNames, type Game } from '@/lib/model';

// Small drawings of each mini game, used as the campaign thumbnail in tables.
const blue = 'var(--brand-blue)';
const green = 'var(--brand-green)';
const paper = 'var(--glyph-paper)';
const line = 'var(--glyph-line)';

function Drawing({ game }: { game: Game }) {
  if (game === 'spin') {
    const wedges = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const b = a + Math.PI / 3;
      const p = (angle: number) => `${20 + 13 * Math.cos(angle)} ${21 + 13 * Math.sin(angle)}`;
      return (
        <path key={i} d={`M20 21 L${p(a)} A13 13 0 0 1 ${p(b)} Z`} fill={[blue, paper, green][i % 3]} />
      );
    });
    return (
      <>
        {wedges}
        <circle cx="20" cy="21" r="13" fill="none" stroke={line} strokeWidth="1.5" />
        <circle cx="20" cy="21" r="2.5" fill={paper} stroke={line} strokeWidth="1.5" />
        <path d="M17 5.5h6L20 10z" fill={line} />
      </>
    );
  }
  if (game === 'scratch')
    return (
      <>
        <rect x="7" y="9" width="26" height="22" rx="4" fill={paper} stroke={line} strokeWidth="1.5" />
        <rect x="11" y="14" width="18" height="12" rx="2" fill="var(--glyph-silver)" />
        <path
          d="M13 24l4-4M17 25l7-7M22 24l4-4"
          stroke={paper}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="26.5" cy="17.5" r="2" fill={green} />
      </>
    );
  if (game === 'quiz')
    return (
      <>
        <path
          d="M9 10.5A3.5 3.5 0 0 1 12.5 7h15A3.5 3.5 0 0 1 31 10.5v12a3.5 3.5 0 0 1-3.5 3.5H18l-6 5v-5h0.5A3.5 3.5 0 0 1 9 22.5z"
          fill={blue}
        />
        <text x="20" y="22" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
          ?
        </text>
      </>
    );
  if (game === 'guess')
    return (
      <>
        <path d="M8 15l12-6 12 6v13l-12 6-12-6z" fill={paper} stroke={line} strokeWidth="1.5" />
        <path d="M8 15l12 6 12-6M20 21v13" fill="none" stroke={line} strokeWidth="1.5" />
        <circle cx="29.5" cy="10.5" r="6" fill={green} />
        <text x="29.5" y="14" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">
          ?
        </text>
      </>
    );
  if (game === 'memory')
    return (
      <>
        {[
          [8, 8, paper],
          [21, 8, blue],
          [8, 21, green],
          [21, 21, paper],
        ].map(([x, y, fill]) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="11"
            height="11"
            rx="2.5"
            fill={fill as string}
            stroke={fill === paper ? line : 'none'}
            strokeWidth="1.5"
          />
        ))}
      </>
    );
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const x = 7 + (i % 3) * 9;
        const y = 7 + Math.floor(i / 3) * 9;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width="8"
            height="8"
            rx="2"
            fill={i === 4 ? blue : i === 2 ? green : paper}
            stroke={i === 4 || i === 2 ? 'none' : line}
            strokeWidth="1.2"
          />
        );
      })}
    </>
  );
}

export function GameGlyph({ game, large = false }: { game: Game; large?: boolean }) {
  return (
    <span className={'game-glyph' + (large ? ' game-glyph-lg' : '')} title={gameNames[game]}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <Drawing game={game} />
      </svg>
    </span>
  );
}
