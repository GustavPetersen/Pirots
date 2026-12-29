import { BlurFilter, Container, Sprite } from "pixi.js";
import gsap from "gsap";

const GOLD = 0xffc400;

function thud(stage: Container | null) {
    if (!stage) return;
    gsap.to(stage, { keyframes: { x: [8, -6, 4, -2, 0], y: [5, -3, 2, -1, 0] }, duration: 0.25, ease: "none", overwrite: true });
}

export function createSpinButton(x: number, y: number, onClick: () => Promise<void>): Container {
    const button = new Container({ x, y, label: "spinButton" });

    const glow = Sprite.from("spin_button");
    glow.anchor.set(0.5);
    glow.scale.set(1.05);
    glow.tint = GOLD;
    glow.blendMode = "add";
    glow.filters = [new BlurFilter({ strength: 20 })];
    glow.alpha = 0.25;
    const glowHolder = new Container({ alpha: 0.6 });
    glowHolder.addChild(glow);

    const face = Sprite.from("spin_button");
    face.anchor.set(0.5);
    button.addChild(glowHolder, face);

    const breathing = gsap.timeline({ repeat: -1, yoyo: true })
        .to(face.scale, { x: 1.03, y: 1.03, duration: 0.9, ease: "sine.inOut" }, 0)
        .to(glow, { alpha: 0.5, duration: 0.9, ease: "sine.inOut" }, 0);

    button.eventMode = "static";
    button.cursor = "pointer";

    let isSpinning = false;
    let isHovered = false;
    let isPressed = false;

    const settle = () => {
        const size = isHovered ? 1.08 : 1;
        gsap.to(button.scale, { x: size, y: size, duration: 0.3, ease: "back.out(3)", overwrite: true });
        gsap.to(glowHolder, { alpha: isHovered ? 1 : 0.6, duration: 0.2, overwrite: true });
    };

    button.on("pointerover", () => {
        isHovered = true;
        if (!isSpinning) settle();
    });

    button.on("pointerout", () => {
        isHovered = false;
        isPressed = false;
        if (!isSpinning) settle();
    });

    button.on("pointerdown", () => {
        if (isSpinning) return;
        isPressed = true;
        gsap.to(button.scale, { x: 0.9, y: 0.9, duration: 0.08, ease: "power2.out", overwrite: true });
    });

    button.on("pointerupoutside", () => {
        isPressed = false;
        if (!isSpinning) settle();
    });

    button.on("pointertap", async () => {
        if (isSpinning || !isPressed) return;
        isPressed = false;
        isSpinning = true;
        breathing.pause();
        gsap.to(face.scale, { x: 1, y: 1, duration: 0.2 });

        gsap.timeline()
            .to(button.scale, { x: 1.12, y: 1.12, duration: 0.08, ease: "power2.out", overwrite: true })
            .to(button.scale, { x: 0.92, y: 0.92, duration: 0.07, ease: "power4.in" })
            .add(() => thud(button.parent))
            .to(button, { keyframes: { rotation: [0.08, -0.07, 0.05, -0.035, 0.02, -0.01, 0] }, duration: 0.45, ease: "none" })
            .to(glowHolder, { alpha: 0, duration: 0.2, overwrite: true }, "<")
            .to(face, { alpha: 0.7, duration: 0.3 }, "<")
            .to(button.scale, { x: 0.95, y: 0.95, duration: 0.15 }, "<");

        await onClick();

        isSpinning = false;
        breathing.restart();
        gsap.to(face, { alpha: 1, duration: 0.2 });
        settle();
    });

    return button;
}
