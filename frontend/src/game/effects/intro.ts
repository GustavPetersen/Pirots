import { Container, Graphics, Sprite } from "pixi.js";
import gsap from "gsap";

export function createDarkness(boardSize: number): Graphics {
    const darkness = new Graphics({ label: "darkness", alpha: 0 });
    return darkness.rect(0, 0, boardSize, boardSize).fill(0x000010);
}

export async function lightsOut(board: Container, sprites: Sprite[]) {
    const darkness = board.getChildByLabel("darkness")!;
    const spotlights = board.getChildByLabel("spotlights")!;

    await gsap.timeline()
        .to(sprites, { alpha: 0, duration: 0.3 }, 0)
        .to(darkness, { alpha: 0.8, duration: 0.3 }, 0)
        .to(spotlights, { alpha: 0, duration: 0.15 }, 0)
        .to(spotlights, { alpha: 1, duration: 0.1, repeat: 2, yoyo: true }, 0.4);
}

export async function breakIn(board: Container, prisoners: Sprite[], diamonds: Sprite[]) {
    const darkness = board.getChildByLabel("darkness")!;

    const timeline = gsap.timeline()
        .from(prisoners.map(s => s.scale), { x: 0, y: 0, duration: 0.35, ease: "back.out(2.5)", stagger: 0.12 }, 0)
        .to(darkness, { alpha: 0, duration: 0.3 }, 0.7)
        .from(diamonds.map(s => s.scale), { x: 0, y: 0, duration: 0.35, ease: "back.out(2)", stagger: { amount: 0.4, from: "random" } }, 0.7);
    gsap.set([...prisoners, ...diamonds], { alpha: 1 }); // everything is at scale 0 now, so nothing shows yet

    await timeline;
}
