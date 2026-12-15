export const boardDefaults = {
  memoryMaxMoves: 24,
  memoryImages: [] as string[],
  puzzleMaxMoves: 36,
  puzzleShuffleMoves: 12,
  puzzleImage: '',
};
export type BoardSettings = typeof boardDefaults;
export type BoardGame = 'memory' | 'puzzle';
export type BoardMove =
  | { step: 'memory_flip'; index: number; revision: number }
  | { step: 'memory_clear'; revision: number }
  | { step: 'puzzle_move'; index: number; revision: number };
export type MemoryBoard = {
  kind: 'memory';
  revision: number;
  deck: number[];
  opened: number[];
  matched: number[];
  moves: number;
  limit: number;
};
export type PuzzleBoard = {
  kind: 'puzzle';
  revision: number;
  tiles: number[];
  moves: number;
  limit: number;
};
export type GameBoard = MemoryBoard | PuzzleBoard;
const pairCount = 8;
const solvedTiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
type RandomIndex = (size: number) => number;

export function isBoardGame(game: string): game is BoardGame {
  return game === 'memory' || game === 'puzzle';
}

export function tileNeighbors(index: number) {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return [
    row > 0 ? index - 3 : -1,
    col > 0 ? index - 1 : -1,
    col < 2 ? index + 1 : -1,
    row < 2 ? index + 3 : -1,
  ].filter((tile) => tile >= 0);
}

function swap(values: number[], first: number, second: number) {
  [values[first], values[second]] = [values[second], values[first]];
}

export function startBoard(kind: BoardGame, settings: BoardSettings, random: RandomIndex): GameBoard {
  if (kind === 'memory') {
    const faces = Array.from({ length: pairCount }, (_, index) => index);
    const deck = faces.concat(faces);
    for (let index = deck.length - 1; index > 0; index--) swap(deck, index, random(index + 1));
    return {
      kind,
      revision: 0,
      deck,
      opened: [],
      matched: [],
      moves: 0,
      limit: settings.memoryMaxMoves,
    };
  }

  const tiles = [...solvedTiles];
  const visited = new Set([tiles.join('')]);
  let empty = tiles.indexOf(0);
  let previous = -1;
  for (let move = 0; move < settings.puzzleShuffleMoves; move++) {
    const neighbors = tileNeighbors(empty);
    const fresh = neighbors.filter((tile) => {
      const candidate = [...tiles];
      swap(candidate, tile, empty);
      return !visited.has(candidate.join(''));
    });
    const options = fresh.length ? fresh : neighbors.filter((tile) => tile !== previous);
    const selected = options[random(options.length)];
    swap(tiles, empty, selected);
    visited.add(tiles.join(''));
    previous = empty;
    empty = selected;
  }
  if (tiles.every((tile, index) => tile === solvedTiles[index])) {
    // Dropping the final shuffle move leaves a solvable board within the same move budget.
    swap(tiles, empty, previous);
  }
  return { kind, revision: 0, tiles, moves: 0, limit: settings.puzzleMaxMoves };
}

export function boardOutcome(board: GameBoard) {
  const won =
    board.kind === 'memory'
      ? board.matched.length === board.deck.length
      : board.tiles.every((tile, index) => tile === solvedTiles[index]);
  return won ? 'won' : board.moves >= board.limit ? 'lost' : null;
}

export function publicBoard(board: GameBoard) {
  if (board.kind === 'puzzle') return board;
  return {
    kind: board.kind,
    revision: board.revision,
    moves: board.moves,
    limit: board.limit,
    cards: board.deck.map((face, index) => ({
      face: board.matched.includes(index) || board.opened.includes(index) ? face : null,
      matched: board.matched.includes(index),
    })),
    awaitingClear: board.opened.length === 2,
  };
}
export type PublicBoard = ReturnType<typeof publicBoard>;

export function moveBoard(board: GameBoard, action: BoardMove) {
  if (board.kind === 'memory' && action.step === 'memory_clear') {
    if (board.opened.length !== 2) return null;
    return { ...board, opened: [], revision: board.revision + 1 };
  }
  if (boardOutcome(board)) return null;
  if (board.kind === 'memory' && action.step === 'memory_flip') {
    if (
      action.index < 0 ||
      action.index >= board.deck.length ||
      board.opened.length === 2 ||
      board.opened.includes(action.index) ||
      board.matched.includes(action.index)
    )
      return null;
    const opened = [...board.opened, action.index];
    const revision = board.revision + 1;
    if (opened.length === 1) return { ...board, revision, opened };
    const moves = board.moves + 1;
    if (board.deck[opened[0]] === board.deck[opened[1]]) {
      return { ...board, revision, opened: [], moves, matched: [...board.matched, ...opened] };
    }
    return { ...board, revision, opened, moves };
  }
  if (board.kind === 'puzzle' && action.step === 'puzzle_move') {
    const empty = board.tiles.indexOf(0);
    if (!tileNeighbors(empty).includes(action.index)) return null;
    const tiles = [...board.tiles];
    swap(tiles, empty, action.index);
    return { ...board, revision: board.revision + 1, tiles, moves: board.moves + 1 };
  }
  return null;
}
