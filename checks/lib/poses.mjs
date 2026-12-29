// Moments at which the thumb and index tips of both hands are in plain sight, as [clip, second]. The first works for the "real hands moved along known paths" checks too.
// The demo clip that tools/setup.mjs fetches is 12 s long. A longer clip of your own in its place, and a second one, need moments of their own here.
import fs from 'node:fs';
const DEMO = '/footage/real/default.mp4', SECOND = '/footage/real/second.mp4', long = JSON.parse(fs.readFileSync('footage/real/default.hands.json')).frames.at(-1).t > 20;
export const second = fs.existsSync('.' + SECOND) ? SECOND : DEMO, isLong = long;
export const poses = long ? [[DEMO, 16.04], ...(second === SECOND ? [[SECOND, 5.35]] : []), [DEMO, 13.04]] : [[DEMO, 9.51], [DEMO, 5.76]];
