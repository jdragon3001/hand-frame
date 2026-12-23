const files = import.meta.glob(['./*.js', '!./index.js'], { eager: true });
export const transitions = new Map(Object.values(files).filter((m) => m.default?.id).map((m) => [m.default.id, m.default]));
