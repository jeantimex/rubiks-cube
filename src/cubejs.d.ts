declare module 'cubejs' {
  export default class Cube {
    constructor(state?: string);
    static initSolver(): void;
    static random(): Cube;
    static fromString(str: string): Cube;
    move(moves: string): Cube;
    solve(): string;
    asString(): string;
    clone(): Cube;
    identity(): Cube;
    isSolved(): boolean;
  }
}
