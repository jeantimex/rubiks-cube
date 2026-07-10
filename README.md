# Rubik's Cube Solver

A 3D interactive Rubik's Cube with an optimal solver using **Kociemba's Two-Phase Algorithm**.

## The Solving Algorithm

This implementation uses Herbert Kociemba's two-phase algorithm, one of the fastest known methods for finding near-optimal solutions to the Rubik's Cube. It typically solves any scrambled cube in **18-20 moves** (compared to the theoretical minimum of 20 moves, known as "God's Number").

### Why Two Phases?

A brute-force search through all possible move sequences is computationally infeasible. The cube has approximately **43 quintillion** (4.3 × 10¹⁹) possible states. Even at billions of positions per second, checking every state would take longer than the age of the universe.

Kociemba's insight was to break the problem into two smaller, manageable subproblems using **group theory**.

---

## Phase 1: Reduce to a Subgroup

### Goal
Transform the cube from any state into a specific subgroup called **G1**, where:
- All edge orientations are correct (0)
- All corner orientations are correct (0)  
- The four middle-layer edges (FL, FR, BL, BR) are in the middle layer (though not necessarily in their correct positions)

### Allowed Moves
All 18 standard moves: `U, U', U2, D, D', D2, R, R', R2, L, L', L2, F, F', F2, B, B', B2`

### State Space
The G1 subgroup has only **2,217,093,120** states (compared to 43 quintillion for the full cube). This reduction makes the search tractable.

### Coordinates Tracked
1. **Edge Orientation (0-2047)**: Each of 12 edges can be flipped (0 or 1). Only 11 need tracking since the 12th is determined by parity. 2¹¹ = 2,048 states.

2. **Corner Orientation (0-2186)**: Each of 8 corners can be twisted three ways (0, 1, or 2). Only 7 need tracking. 3⁷ = 2,187 states.

3. **UD-Slice Edges (0-494)**: Which 4 of the 12 edge positions contain the middle-layer edges. C(12,4) = 495 combinations.

---

## Phase 2: Solve Within the Subgroup

### Goal
Solve the cube completely from any G1 state.

### Allowed Moves
Only moves that preserve the G1 properties: `U, U', U2, D, D', D2, R2, L2, F2, B2`

Quarter turns of R, L, F, B would disrupt edge orientations, so only half turns are allowed for these faces.

### Coordinates Tracked
1. **Corner Permutation (0-40319)**: How the 8 corners are arranged. 8! = 40,320 permutations.

2. **Edge Permutation for UD-Slice (0-23)**: How the 4 middle-layer edges are arranged among themselves. 4! = 24 permutations.

3. **Edge Permutation for U/D faces (0-40319)**: How the 8 U/D layer edges are arranged. 8! = 40,320 permutations.

---

## Pruning Tables

The algorithm's speed comes from **pruning tables** — precomputed lookup tables that store the minimum number of moves needed to reach G1 (Phase 1) or the solved state (Phase 2) from any coordinate value.

### How Pruning Works

During the search, the algorithm looks up the current coordinates in the pruning tables. If the minimum moves needed exceeds the remaining depth budget, that branch is pruned immediately — no need to explore further.

### Table Sizes
- Phase 1 pruning table: ~500 KB
- Phase 2 pruning table: ~500 KB

These tables are computed once at startup (you see "Initializing solver..." during this process).

---

## The Search: IDA*

Both phases use **Iterative Deepening A*** (IDA*), a memory-efficient search algorithm:

```
function IDA*(start):
    threshold = heuristic(start)
    loop:
        result = search(start, 0, threshold)
        if result == FOUND: return solution
        if result == ∞: return NO_SOLUTION
        threshold = result

function search(node, g, threshold):
    f = g + heuristic(node)
    if f > threshold: return f
    if isGoal(node): return FOUND
    min = ∞
    for each move in allowedMoves:
        child = apply(node, move)
        result = search(child, g + 1, threshold)
        if result == FOUND: return FOUND
        if result < min: min = result
    return min
```

The heuristic is the maximum of all pruning table lookups for the current state, providing an admissible (never overestimates) lower bound.

---

## Move Notation

Standard Rubik's Cube notation:

| Move | Description |
|------|-------------|
| `R`  | Right face clockwise (90°) |
| `R'` | Right face counter-clockwise |
| `R2` | Right face 180° |
| `L`  | Left face clockwise |
| `U`  | Up face clockwise |
| `D`  | Down face clockwise |
| `F`  | Front face clockwise |
| `B`  | Back face clockwise |

"Clockwise" means when looking directly at that face.

---

## Optimality

Kociemba's algorithm finds solutions that are **near-optimal** but not always the shortest possible. The algorithm:

1. Finds the shortest Phase 1 solution
2. For each Phase 1 solution length, tries to minimize Phase 2 length
3. Continues searching for better total solutions up to a time limit

In practice, solutions are typically within 1-2 moves of optimal. Finding the true optimal solution would require checking all Phase 1 solutions, which takes significantly longer.

---

## Complexity Comparison

| Method | Avg Moves | Time |
|--------|-----------|------|
| Beginner's Method | 100+ | Manual |
| CFOP (Human Speedcubing) | 50-60 | Seconds |
| Kociemba Two-Phase | 18-20 | Milliseconds |
| Optimal (God's Algorithm) | ≤20 | Minutes to hours |

---

## References

- Kociemba, H. (1992). "Close to God's Algorithm"
- Rokicki, T. et al. (2014). "God's Number is 20" — Proved using 35 CPU-years of computation
- [Cube Explorer](http://kociemba.org/cube.htm) — Kociemba's original implementation
- [cubejs](https://github.com/ldez/cubejs) — JavaScript implementation used in this project

---

## The Cube State

The cube state is represented as a string of 54 characters (9 facelets × 6 faces):

```
             |------------|
             | U0  U1  U2 |
             | U3  U4  U5 |
             | U6  U7  U8 |
|------------|------------|------------|------------|
| L0  L1  L2 | F0  F1  F2 | R0  R1  R2 | B0  B1  B2 |
| L3  L4  L5 | F3  F4  F5 | R3  R4  R5 | B3  B4  B5 |
| L6  L7  L8 | F6  F7  F8 | R6  R7  R8 | B6  B7  B8 |
|------------|------------|------------|------------|
             | D0  D1  D2 |
             | D3  D4  D5 |
             | D6  D7  D8 |
             |------------|
```

Each position contains a letter (U, R, F, D, L, B) indicating which face's color is currently at that position. The solved state is:

```
UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB
```

---

## Author

**Yong Su** ([jeantimex](https://github.com/jeantimex)) & **Claude** ([Anthropic](https://anthropic.com))

## License

[MIT](LICENSE)
