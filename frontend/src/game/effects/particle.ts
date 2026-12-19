import { Container, Particle, ParticleContainer, Texture } from "pixi.js";
import gsap from "gsap";

const PARTICLE_COLORS: Record<string, number> = {
    green: 0xbbff66,
    blue: 0x88eeff,
    red: 0xff99aa,
    orange: 0xffdd55,
};

const GRAVITY = 150;

export function particleColor(symbol: string): number {
    return PARTICLE_COLORS[symbol.split("_")[1]];
}

export function spawnBurst(parent: Container, texture: Texture, x: number, y: number, color: number, count = 20) {
    // halla particles med sin egen particle woop
    const container = new ParticleContainer({
        texture,
        blendMode: "add",
        dynamicProperties: {
            position: true,
            vertex: true, // scale
        },
    });
    parent.addChild(container);
    const timeline = gsap.timeline({ onComplete: () => container.destroy() });

    for (let i = 0; i < count; i++) {
        const size = 20 + Math.random() * 50;
        const particle = new Particle({
            texture,
            x,
            y,
            anchorX: 0.5,
            anchorY: 0.5,
            scaleX: size / texture.width,
            scaleY: size / texture.height,
            tint: color,
        });
        container.addParticle(particle);

        const angle = Math.random() * Math.PI * 2;
        const distance = 30 + Math.random() * 50;
        timeline.to(particle, {
            x: x + Math.cos(angle) * distance,
            y: y + Math.sin(angle) * distance,
            scaleX: 0,
            scaleY: 0,
            duration: 0.4 + Math.random() * 0.4,
            ease: "power2.out",
            // gravity fordi det ser sejt ud
            onUpdate() { particle.y += GRAVITY * this.time() ** 2; },
        }, 0);
    }
}
