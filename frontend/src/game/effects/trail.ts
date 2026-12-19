import { Container, Sprite } from "pixi.js";
import gsap from "gsap";

const TRAIL_COLORS: Record<string, number> = {
    green: 0x44dd66,
    blue: 0x3399ff,
    red: 0xff4444,
    orange: 0xff9922,
};

export function trailColor(symbol: string): number | undefined {
    return TRAIL_COLORS[symbol.split("_")[1]];
}

// basically laver en masse kopier af spriten som lagger bag lortet halla, med sin egen farve
export function spawnTrail(parent: Container, sprite: Sprite, color: number, duration: number) {
    const ghost = new Sprite(sprite.texture);
    ghost.anchor.copyFrom(sprite.anchor);
    ghost.scale.copyFrom(sprite.scale);
    ghost.position.copyFrom(sprite.position);
    ghost.rotation = sprite.rotation;
    ghost.tint = color;
    ghost.alpha = 0.5;
    ghost.blendMode = "add";
    parent.addChildAt(ghost, 1);
    gsap.to(ghost.scale, { x: 0, y: 0, duration });
    gsap.to(ghost, { alpha: 0, duration, onComplete: () => ghost.destroy() });
}