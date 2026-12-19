import { BlurFilter, Container, FillGradient, Graphics } from "pixi.js";
import gsap from "gsap";

export function createSpotlights(boardSize: number, tileSize: number): Container {
    const lights = new Container({ label: "spotlights" });
    lights.filters = [new BlurFilter({ strength: 12, blendMode: "add" })]; // soft edges
    const near = tileSize / 2;
    const far = boardSize - near;
    const length = boardSize * 0.5;

    const gradient = new FillGradient({
        type: "linear",
        start: { x: 0, y: 0 },
        end: { x: 1, y: 0 },
        colorStops: [
            { offset: 0, color: "rgba(255, 205, 110, 0.4)" },
            { offset: 1, color: "rgba(255, 205, 110, 0)" },
        ],
    });

    for (const [x, y] of [[near, near], [far, far]]) {
        const cone = new Graphics().poly([0, 0, length, -length * 0.2, length, length * 0.2]).fill(gradient);
        cone.position.set(x, y);

        const toCenter = Math.atan2(boardSize / 2 - y, boardSize / 2 - x);
        cone.rotation = toCenter - 0.5;
        gsap.to(cone, { rotation: toCenter + 0.5, duration: 3 + Math.random() * 2, ease: "sine.inOut", yoyo: true, repeat: -1 });
        cone.on("destroyed", () => gsap.killTweensOf(cone));
        lights.addChild(cone);
    }

    return lights;
}
