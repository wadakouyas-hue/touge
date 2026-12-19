import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const g = 0.055; const L = Math.hypot(g,1);
const world = { ground: (x, z) => ({ h: -z * g, nx: 0, ny: 1/L, nz: g/L, surf, bump: 0 }) };
const car = new Vehicle(EP3, world); car.place(0, 0, 0);
const dt = 1/500; let t=0;
for (let i=0;i<500*3;i++){car.step(dt);t+=dt;}
console.log('hold: v', car.speed.toFixed(3), 'gear', car.gearLabel);
car.input.throttle=1;
for (let i=0;i<500*4;i++){car.step(dt);t+=dt; if(i%250===0) console.log("engW",car.engW.toFixed(1),"wheels",car.wheels.map(w=>w.spin.toFixed(1)).join(","), (i/500).toFixed(1),'v',(car.speed*3.6).toFixed(1),'g',car.gearLabel,'rpm',car.rpm.toFixed(0),'locked',car.clutchLocked);}
