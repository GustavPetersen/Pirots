import { type SpinResult, type SlotSymbol, } from "../utils/types";
import { Container, Sprite, Text, Texture } from "pixi.js";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { CustomBounce } from "gsap/CustomBounce";
import { BOARD_WIDTH, BOARD_HEIGHT, sleep, getSymbolTexture, PRISONERS, } from "../utils/constants";
import { spawnTrail, trailColor } from "./effects/trail";
import { particleColor, spawnBurst } from "./effects/particle";
import { breakIn, lightsOut } from "./effects/intro";
import { DropShadowFilter } from "pixi-filters";

export async function renderSpin(stage: Container, spinResult: SpinResult) {
    const ms = 600;
    const walkMs = 180;
    const prisonerDelay = 400;
    const glowMs = 500;
    const fallDelay = 250;
    const board: SlotSymbol[] = new Array(BOARD_WIDTH * BOARD_HEIGHT).fill("empty");
    const payoutLabel = stage.getChildByLabel("payoutLabel")! as Text;
    payoutLabel.text = "Payout: 0";

    const sprites = board.map((_, i) => getSpriteAtTile(stage, i));
    const dropHeight = (tileCenter(stage, BOARD_WIDTH).y - tileCenter(stage, 0).y) * BOARD_HEIGHT;
    let firstFill = true;
    let falls: Promise<number>[] = [];
    

    const boardContainer = stage.getChildByLabel("board")!;
    await lightsOut(boardContainer, sprites);

    while (!spinResult.symbolReel.isEmpty()) {
        // Fill board
        const refills: Promise<number>[] = [];
        board.forEach((symbol, i) => {
            if (symbol === "empty") {
                board[i] = spinResult.symbolReel.popFront()!;
                const c = tileCenter(stage, i);
                if (!firstFill) refills.push(slide(stage, board[i], { x: c.x, y: c.y - dropHeight }, i, ms, dropVars(i)));
            }
        });
        await Promise.all([...falls, ...refills]);

        await drawBoard(stage, board, firstFill ? 0 : ms);
        if (firstFill) {
            const isPrisoner = (_: Sprite, i: number) => board[i].startsWith("p_");
            await breakIn(boardContainer, sprites.filter(isPrisoner), sprites.filter((s, i) => !isPrisoner(s, i)));
        }
        firstFill = false;

        // Walk prisoners
        for (var _ = 0; _ < PRISONERS.length; _++) {
            const walk = spinResult.prisonerWalks.popFront()!;
            const startTile = walk[0].tile;
            const pSymbol = board[startTile];

            const emptyTexture = getSymbolTexture("empty");

            const particles = boardContainer.getChildByLabel("particles")!;
            const shadows = new Map(walk.slice(1).map(step => {
                const shadow = new DropShadowFilter({ color: particleColor(pSymbol), alpha: 0, blur: 4, offset: { x: 0, y: 4 } });
                getSpriteAtTile(stage, step.tile).filters = [shadow];
                gsap.to(shadow, { alpha: 1, duration: 0.4 });
                return [step.tile, shadow] as const;
            }));
            if (walk.length > 1) await sleep(glowMs);

            let facing = 0;
            for (var i = 1; i < walk.length; i++) {
                const prevStep = walk[i - 1];
                const curStep = walk[i];

                board[prevStep.tile] = "empty";
                let from = prevStep.tile;
                for (const next of walkPath(walk.slice(0, i).map(step => step.tile), from, curStep.tile)) {
                    setTexture(getSpriteAtTile(stage, from), emptyTexture);
                    facing = await slide(stage, pSymbol, tileCenter(stage, from), next, walkMs - TURN_MS, { ease: "power1.inOut" }, facing);
                    from = next;
                }
                board[curStep.tile] = pSymbol;
                const collected = getSpriteAtTile(stage, curStep.tile);
                gsap.to(shadows.get(curStep.tile)!, { alpha: 0, duration: 0.3, onComplete: () => { collected.filters = []; } });

                const diamond = getSymbolTexture(pSymbol.replace("p_", "d_") as SlotSymbol);
                const { x, y } = tileCenter(stage, curStep.tile);
                spawnBurst(particles, diamond, x, y, particleColor(pSymbol));
                
                const curPayoutLabel = payoutLabel.text;
                const updatedPayoutLabel = Number(curPayoutLabel.split(" ")[1]) + curStep.payout;
                payoutLabel.text = "Payout: " + updatedPayoutLabel.toFixed(2);
            }
            if (walk.length > 1 && _ < PRISONERS.length - 1) await sleep(prisonerDelay);
        }
        await sleep(fallDelay);

        // Push symbols down
        falls = [];
        for (var tile = board.length - BOARD_WIDTH - 1; tile >= 0; tile--) {
            var downTile = tile;
            while ((downTile += BOARD_WIDTH) < board.length && board[downTile] === "empty") { }
            downTile -= BOARD_WIDTH; // We have overshot by 1

            if (downTile === tile) continue;

            setTexture(getSpriteAtTile(stage, tile), getSymbolTexture("empty"));
            falls.push(slide(stage, board[tile], tileCenter(stage, tile), downTile, ms, dropVars(downTile)));

            board[downTile] = board[tile];
            board[tile] = "empty";
        }
    }

    await Promise.all(falls);
    await drawBoard(stage, board, ms);
}

function walkPath(visited: number[], from: number, to: number): number[] {
    const isNeighbour = (a: number, b: number) =>
        Math.abs(a - b) === BOARD_WIDTH ||
        (Math.abs(a - b) === 1 && Math.floor(a / BOARD_WIDTH) === Math.floor(b / BOARD_WIDTH));

    const nextTile = new Map<number, number>([[to, to]]);
    const queue = [to];
    for (const tile of queue) {
        for (const neighbour of visited) {
            if (nextTile.has(neighbour) || !isNeighbour(tile, neighbour)) continue;
            nextTile.set(neighbour, tile);
            queue.push(neighbour);
        }
    }

    const path: number[] = [];
    for (let tile = from; tile !== to;) {
        tile = nextTile.get(tile)!;
        path.push(tile);
    }
    return path;
}

async function drawBoard(stage: Container, board: SlotSymbol[], ms: number) {
    board.forEach((symbol, i) => {
        setTexture(getSpriteAtTile(stage, i), getSymbolTexture(symbol));
    });
    await sleep(ms);
}

async function slide(stage: Container, symbol: SlotSymbol, from: { x: number, y: number }, to: number, ms: number, vars: gsap.TweenVars = {}, facing?: number): Promise<number> {
    const walking = facing !== undefined;
    const target = getSpriteAtTile(stage, to);
    const sprite = new Sprite(walking ? Texture.from(`${symbol}_walk`) : getSymbolTexture(symbol));
    sprite.anchor.set(0.5);
    sprite.setSize(target.width, target.height);
    sprite.position.set(from.x, from.y);
    const boardContainer = stage.getChildByLabel("board")!;
    boardContainer.addChildAt(sprite, boardContainer.getChildIndex(boardContainer.getChildByLabel("particles")!));
    if (walking) {
        const dest = tileCenter(stage, to);
        const turn = Math.atan2(dest.y - from.y, dest.x - from.x) + Math.PI / 2 - facing;
        sprite.rotation = facing;
        await gsap.to(sprite, { rotation: facing + Math.atan2(Math.sin(turn), Math.cos(turn)), duration: TURN_MS / 1000, ease: "power1.inOut" });
    }
    const color = trailColor(symbol);
    let last = { x: sprite.x, y: sprite.y };

    await gsap.to(sprite, {
        ...tileCenter(stage, to),
        duration: ms / 1000,
        ...vars,
        onUpdate: () => {
            if (color === undefined || Math.hypot(sprite.x - last.x, sprite.y - last.y) < 2) return;
            last = { x: sprite.x, y: sprite.y };
            spawnTrail(boardContainer, sprite, color, 0.5);
        },
    });

    setTexture(target, getSymbolTexture(symbol));
    sprite.destroy();
    return sprite.rotation;
}

const TURN_MS = 20;

gsap.registerPlugin(CustomEase, CustomBounce);
CustomBounce.create("softBounce", { strength: 0.4 });

function dropVars(tile: number): gsap.TweenVars {
    return { ease: "softBounce", delay: (tile % BOARD_WIDTH) * 0.035, duration: 0.55 };
}

function setTexture(sprite: Sprite, texture: Texture) {
    const { width, height } = sprite;
    sprite.texture = texture;
    sprite.setSize(width, height);
}

function tileCenter(stage: Container, idx: number) {
    const sprite = getSpriteAtTile(stage, idx);
    return { x: sprite.parent!.x + sprite.x, y: sprite.parent!.y + sprite.y };
}

function getSpriteAtTile(stage: Container, idx: number): Sprite {
    const board = stage.getChildByLabel("board");
    const middleTiles = board!.getChildByLabel("middleTiles");
    const tile = middleTiles!.getChildAt<Container>(idx);

    const sprite = tile.getChildByLabel("tile_fg") as Sprite | null;
    if (!sprite) throw new Error(`No tile_fg at ${idx}`);

    return sprite;
}
