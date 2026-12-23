// Every file in a family folder is an effect. Drop one in and it appears in the picker.
const files = import.meta.glob('./*/*.js', { eager: true });
export const effects = new Map();
for (const [path, m] of Object.entries(files)) if (m.default?.id) effects.set(m.default.id, { family: path.split('/')[1], file: path, ...m.default });
