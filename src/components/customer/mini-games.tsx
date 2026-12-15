'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Gift,
  IceCreamCone,
  Leaf,
  ShoppingBag,
  Ticket,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  boardDefaults,
  boardOutcome,
  isBoardGame,
  moveBoard,
  publicBoard,
  startBoard,
  tileNeighbors,
  type BoardMove,
  type PublicBoard,
} from '@/lib/game-boards';
import type { Campaign } from '@/lib/model';

type Point = { x: number; y: number };
const scratchWidth = 640;
const scratchHeight = 260;
const brushRadius = 31;
const grid = { cols: 32, rows: 13 };
const revealCoverage = 45;

export function ScratchCard({
  sponsor,
  pending,
  onReveal,
}: {
  sponsor: string;
  pending: boolean;
  onReveal: () => Promise<void>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scratched = useRef(new Set<number>());
  const last = useRef<Point | null>(null);
  const activePointer = useRef<number | null>(null);
  const requested = useRef(false);
  const [coverage, setCoverage] = useState(0);
  const [canvasReady, setCanvasReady] = useState(false);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = '#d4ecdf';
    context.fillRect(0, 0, scratchWidth, scratchHeight);
    context.fillStyle = '#b7d9c5';
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 32; col++) {
        context.beginPath();
        context.arc(10 + col * 20, 10 + row * 20, (row + col) % 3 === 0 ? 2 : 1, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalCompositeOperation = 'destination-out';
    setCanvasReady(true);
  }, []);

  async function reveal() {
    if (pending || requested.current) return;
    requested.current = true;
    try {
      await onReveal();
    } finally {
      requested.current = false;
    }
  }

  function scratch(event: PointerEvent<HTMLCanvasElement>) {
    if (pending || requested.current || activePointer.current !== event.pointerId) return;
    const surface = event.currentTarget;
    const context = surface.getContext('2d');
    if (!context) return;
    const bounds = surface.getBoundingClientRect();
    const point = {
      x: ((event.clientX - bounds.left) * scratchWidth) / bounds.width,
      y: ((event.clientY - bounds.top) * scratchHeight) / bounds.height,
    };
    const start = last.current ?? point;
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - start.x, point.y - start.y) / 14));
    const cellWidth = scratchWidth / grid.cols;
    const cellHeight = scratchHeight / grid.rows;
    for (let step = 1; step <= steps; step++) {
      const x = start.x + ((point.x - start.x) * step) / steps;
      const y = start.y + ((point.y - start.y) * step) / steps;
      context.beginPath();
      context.arc(x, y, brushRadius, 0, Math.PI * 2);
      context.fill();
      for (
        let row = Math.max(0, Math.floor((y - brushRadius) / cellHeight));
        row <= Math.min(grid.rows - 1, Math.floor((y + brushRadius) / cellHeight));
        row++
      ) {
        for (
          let col = Math.max(0, Math.floor((x - brushRadius) / cellWidth));
          col <= Math.min(grid.cols - 1, Math.floor((x + brushRadius) / cellWidth));
          col++
        ) {
          if (Math.hypot((col + 0.5) * cellWidth - x, (row + 0.5) * cellHeight - y) <= brushRadius)
            scratched.current.add(row * grid.cols + col);
        }
      }
    }
    last.current = point;
    const next = Math.round((scratched.current.size / (grid.cols * grid.rows)) * 100);
    setCoverage(next);
    if (next >= revealCoverage) void reveal();
  }

  function stop(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointer.current !== event.pointerId) return;
    activePointer.current = null;
    last.current = null;
  }

  return (
    <div className="mini-game">
      <div className="scratch-ticket">
        <div className="scratch-ticket-label">
          <Ticket size={19} />
          <span>{sponsor}</span>
        </div>
        <div className="scratch-window">
          <div className="scratch-underlay" aria-hidden="true">
            <Gift size={37} />
          </div>
          {canvasReady && (
            <div
              className="scratch-hint"
              aria-hidden="true"
              style={{ opacity: Math.max(0, 1 - coverage / 25) }}
            >
              <strong>Gosok di sini</strong>
              <span>Ungkap hadiahmu</span>
            </div>
          )}
          <canvas
            ref={canvas}
            width={scratchWidth}
            height={scratchHeight}
            role="img"
            aria-label="Panel gosok kartu hadiah"
            onPointerDown={(event) => {
              if (pending || !canvasReady || activePointer.current !== null || event.button !== 0)
                return;
              activePointer.current = event.pointerId;
              event.currentTarget.setPointerCapture(event.pointerId);
              scratch(event);
            }}
            onPointerMove={scratch}
            onPointerUp={stop}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
          />
        </div>
      </div>
      <div className="scratch-progress">
        <label htmlFor="scratch-coverage">Progres gosok</label>
        <progress
          id="scratch-coverage"
          value={Math.min(coverage, revealCoverage)}
          max={revealCoverage}
        />
        <span>{Math.min(100, Math.round((coverage * 100) / revealCoverage))}%</span>
      </div>
      <Button size="lg" variant="green" disabled={pending} onClick={reveal}>
        {pending ? 'Membuka hadiah…' : 'Ungkap hadiah'}
      </Button>
    </div>
  );
}

const memoryFaces = [
  { label: 'Cangkir', Icon: Coffee, tone: 'coffee' },
  { label: 'Croissant', Icon: Croissant, tone: 'amber' },
  { label: 'Soda', Icon: CupSoda, tone: 'blue' },
  { label: 'Daun', Icon: Leaf, tone: 'green' },
  { label: 'Kukis', Icon: Cookie, tone: 'amber' },
  { label: 'Es krim', Icon: IceCreamCone, tone: 'pink' },
  { label: 'Tas belanja', Icon: ShoppingBag, tone: 'blue' },
  { label: 'Voucher', Icon: Ticket, tone: 'green' },
];

type BoardProps = {
  disabled: boolean;
  onMove: (move: BoardMove) => void;
};

export function MemoryGame({
  board,
  images,
  sponsor,
  disabled,
  onMove,
}: BoardProps & {
  board: Extract<PublicBoard, { kind: 'memory' }>;
  images: string[];
  sponsor: string;
}) {
  const pairs = board.cards.filter((card) => card.matched).length / 2;
  const open = board.cards.some((card) => card.face !== null && !card.matched);
  const { awaitingClear, revision } = board;
  const autoClear = useRef<number | null>(null);

  useEffect(() => {
    if (disabled || !awaitingClear || autoClear.current === revision) return;
    const timer = setTimeout(() => {
      autoClear.current = revision;
      onMove({ step: 'memory_clear', revision });
    }, 1150);
    return () => clearTimeout(timer);
  }, [awaitingClear, disabled, onMove, revision]);

  return (
    <div className="mini-game">
      <div className="mini-game-stats">
        <span>
          <strong>{pairs} / 8</strong> pasangan
        </span>
        <span>
          <strong>
            {board.moves} / {board.limit}
          </strong>{' '}
          langkah
        </span>
      </div>
      <div className="memory-board" role="group" aria-label={'Papan Memory Game ' + sponsor}>
        {board.cards.map((card, index) => {
          const face = card.face === null ? null : memoryFaces[card.face];
          const image = card.face === null ? '' : images[card.face];
          const faceLabel = image ? 'Pasangan ' + (card.face! + 1) : face?.label;
          const blocked = disabled || awaitingClear || card.face !== null;
          return (
            <button
              type="button"
              key={index}
              className={
                'memory-card ' +
                (face ? 'memory-' + face.tone : 'memory-hidden') +
                (card.matched ? ' memory-matched' : '')
              }
              aria-label={
                'Kartu ' +
                (index + 1) +
                (face ? ', ' + faceLabel + (card.matched ? ', cocok' : '') : ', tertutup')
              }
              aria-disabled={blocked}
              onClick={() => {
                if (!blocked) onMove({ step: 'memory_flip', index, revision });
              }}
            >
              {image ? (
                <img src={image} alt="" />
              ) : face ? (
                <face.Icon size={27} aria-hidden="true" />
              ) : (
                <Gift size={22} aria-hidden="true" />
              )}
              {card.matched && <span className="memory-match-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="mini-game-feedback" role="status">
        {awaitingClear
          ? 'Kedua kartu belum cocok.'
          : open
            ? 'Pilih kartu kedua.'
            : 'Pilih dua kartu untuk mencari pasangan.'}
      </div>
      {awaitingClear && !disabled && (
        <Button variant="outline" size="lg" onClick={() => onMove({ step: 'memory_clear', revision })}>
          Tutup kedua kartu
        </Button>
      )}
    </div>
  );
}

export function PuzzleGame({
  board,
  image,
  disabled,
  onMove,
}: BoardProps & {
  board: Extract<PublicBoard, { kind: 'puzzle' }>;
  image: string;
}) {
  const empty = board.tiles.indexOf(0);
  const movable = tileNeighbors(empty);
  function move(index: number) {
    if (!disabled && movable.includes(index))
      onMove({ step: 'puzzle_move', index, revision: board.revision });
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const offset = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    move(empty + offset);
  }

  return (
    <div className="mini-game">
      <div className="mini-game-stats">
        <span>
          <strong>
            {board.moves} / {board.limit}
          </strong>{' '}
          langkah
        </span>
        <details className="puzzle-guide">
          <summary>Lihat gambar acuan</summary>
          <img src={image} alt="Gambar acuan puzzle sponsor" />
        </details>
      </div>
      <div
        className="puzzle-board"
        role="group"
        aria-label="Papan puzzle 3 kali 3"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        {board.tiles.map((tile, index) => {
          const position = tile - 1;
          const available = !disabled && movable.includes(index);
          return tile ? (
            <button
              type="button"
              className="puzzle-piece"
              key={index}
              aria-label={'Keping ' + tile + (movable.includes(index) ? ', bisa digeser' : '')}
              aria-disabled={!available}
              onClick={() => move(index)}
            >
              <img
                src={image}
                alt=""
                draggable={false}
                style={{ left: -(position % 3) * 100 + '%', top: -Math.floor(position / 3) * 100 + '%' }}
              />
              <span>{tile}</span>
            </button>
          ) : (
            <span className="puzzle-blank" key={index} aria-label="Ruang kosong" />
          );
        })}
      </div>
      <p className="mini-game-feedback">
        Ketuk keping di sebelah ruang kosong atau gunakan tombol panah.
      </p>
    </div>
  );
}

export function MiniGamePreview({ campaign, sponsor }: { campaign: Campaign; sponsor: string }) {
  const settings = campaign.boardSettings ?? boardDefaults;
  const newBoard = () =>
    isBoardGame(campaign.game)
      ? startBoard(campaign.game, settings, (size) => Math.floor(Math.random() * size))
      : null;
  const [board, setBoard] = useState(newBoard);
  const [scratchResult, setScratchResult] = useState('');
  const [reset, setReset] = useState(0);
  const outcome = board ? boardOutcome(board) : null;
  const view = board ? publicBoard(board) : null;
  function onMove(move: BoardMove) {
    setBoard((current) =>
      current && current.revision === move.revision ? (moveBoard(current, move) ?? current) : current,
    );
  }
  function restart() {
    setBoard(newBoard());
    setScratchResult('');
    setReset((value) => value + 1);
  }
  const image = settings.puzzleImage || campaign.banner || '/creative/kopi-loka.png';
  return (
    <div className="mini-game-preview">
      {campaign.game === 'scratch' && !scratchResult && (
        <ScratchCard
          key={reset}
          sponsor={sponsor}
          pending={false}
          onReveal={async () => {
            let ticket = Math.random() * campaign.prizes.reduce((sum, prize) => sum + prize.weight, 0);
            const prize = campaign.prizes.find((item) => (ticket -= item.weight) < 0);
            setScratchResult(prize?.label ?? 'No reward');
          }}
        />
      )}
      {view?.kind === 'memory' && (
        <MemoryGame
          board={view}
          images={settings.memoryImages}
          sponsor={sponsor}
          disabled={Boolean(outcome)}
          onMove={onMove}
        />
      )}
      {view?.kind === 'puzzle' && (
        <PuzzleGame board={view} image={image} disabled={Boolean(outcome)} onMove={onMove} />
      )}
      {(outcome || scratchResult) && (
        <p className="notice notice-success" role="status">
          {scratchResult || (outcome === 'won' ? 'Challenge completed' : 'Move limit reached')}
        </p>
      )}
      <Button variant="outline" onClick={restart}>
        Reset preview
      </Button>
    </div>
  );
}
