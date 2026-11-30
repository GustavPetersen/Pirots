namespace backend.engine;

using backend.engine.domain;
using backend.engine.config;
using backend.dtos;

/// <summary>
/// Holds the running state of a single spin. Create a new instance per spin.
/// </summary>
public class SpinSimulation
{
    private static readonly Color[] colors = Enum.GetValues<Color>();
    private readonly int bet;
    private readonly Random random;
    private readonly Symbol[] board = new Symbol[GameConfig.xDim * GameConfig.yDim]; // row-major order
    private readonly Dictionary<Color, int> pPlacements = [];
    private readonly List<List<Step>> pWalks = [];
    private readonly List<Symbol> symbolReel = [];
    private readonly Dictionary<Color, int> diamondLevels = new()
    {
        {Color.Blue, 1},
        {Color.Green, 1},
        {Color.Orange, 1},
        {Color.Red, 1},
    };

    public SpinSimulation(int bet, Random? random = null)
    {
        this.bet = bet;
        this.random = random ?? new Random();
        Array.Fill(board, Empty.Instance);
    }

    public SpinResult Run()
    {
        // Simulate board until no prisoner can walk anymore
        bool pMoved;
        do
        {
            Dictionary<int, Symbol> boardChanges = []; // tile -> updated symbol

            FillSymbols(boardChanges);
            FillPrisoners(boardChanges);
            symbolReel.AddRange(boardChanges.Values);

            pMoved = WalkPrisoners();
            ApplyGravity();

        } while (pMoved);

        return new SpinResult(symbolReel, pWalks);
    }

    private void FillSymbols(Dictionary<int, Symbol> boardChanges)
    {
        for (int tile = 0; tile < board.Length; tile++)
        {
            if (board[tile] is not Empty) continue;

            Symbol symbol = random.Next(100) switch
            {
                > 90 => new Multiplier(),
                _ => new Diamond(colors[random.Next(colors.Length)]),
            };

            board[tile] = symbol;
            boardChanges.Add(tile, symbol);
        }
    }

    private void FillPrisoners(Dictionary<int, Symbol> boardChanges)
    {
        foreach (Color color in colors)
        {
            if (pPlacements.ContainsKey(color)) continue;

            int tile;
            do tile = boardChanges.ElementAt(random.Next(boardChanges.Count)).Key;
            while (pPlacements.ContainsValue(tile));

            Prisoner symbol = new(color);
            board[tile] = symbol;
            boardChanges[tile] = symbol;

            pPlacements.Add(color, tile);
        }
    }

    /// <returns>Whether any prisoner moved</returns>
    private bool WalkPrisoners()
    {
        bool pMoved = false;
        foreach (Color color in colors)
        {
            List<Step> walk = WalkPrisoner(color);
            pWalks.Add(walk);
            pMoved |= walk.Count > 1; // walk always contains starting position
        }
        return pMoved;
    }

    // Push all symbols down
    private void ApplyGravity()
    {
        for (int tile = board.Length - GameConfig.xDim - 1; tile >= 0; tile--) // Skip last row
        {
            int downTile = tile;
            while ((downTile += GameConfig.xDim) < board.Length && board[downTile] is Empty) { }
            downTile -= GameConfig.xDim; // We have overshot by 1 row

            if (downTile == tile) continue;
            if (board[tile] is Prisoner p) pPlacements[p.Color] = downTile;

            board[downTile] = board[tile];
            board[tile] = Empty.Instance;
        }
    }

    private List<Step> WalkPrisoner(Color color)
    {
        List<Step> walk = []; // Could maintain a parallel HashSet for O(1) lookups
        Stack<int> stack = [];

        int start = pPlacements[color];
        decimal baseMulti = GameConfig.colorBaseMultiplier[color];

        walk.Add(new(start, 0));
        stack.Push(start);

        while (stack.Count != 0)
        {
            int curTile = stack.Pop();
            foreach (int adjTile in Adjacent(curTile))
            {
                // Compute Step 
                Symbol symbol = board[adjTile];
                Step? step = symbol switch
                {
                    Diamond d when d.Color == color => new(adjTile, baseMulti * diamondLevels[color] * bet),
                    Multiplier => new(adjTile, 0),
                    _ => null,
                };

                if (step is null) continue;
                board[adjTile] = Empty.Instance; // Guaranteed side-effect

                // Handle symbol specific side-effects
                switch (symbol)
                {
                    case Multiplier:
                        diamondLevels[color] = Math.Min(diamondLevels[color] + 1, GameConfig.maxDiamondLevel);
                        break;
                }

                walk.Add(step);
                stack.Push(adjTile);
            }
        }

        int endTile = walk.Last().Tile;
        pPlacements[color] = endTile;
        board[endTile] = new Prisoner(color);

        return walk;
    }

    private static IEnumerable<int> Adjacent(int tile)
    {
        int size = GameConfig.xDim * GameConfig.yDim;
        int width = GameConfig.xDim;
        int xCoord = tile % width;

        if (tile >= width) yield return tile - width;       // up
        if (tile < size - width) yield return tile + width; // down
        if (xCoord > 0) yield return tile - 1;              // left
        if (xCoord < width - 1) yield return tile + 1;      // right
    }
}
