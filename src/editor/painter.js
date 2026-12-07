// The one place a tool stroke happens. Both the flat editor and paint-on-model feed it
// points in the surface's canvas pixels, so a stroke behaves identically in either view.
import { TOOLS } from '../tools/index.js';

export function createPainter({ getTool, getOptions, overrides = {} }) {
  let session = null;
  return {
    get active() { return !!session; },
    /** Start a stroke/placement at pt on surface. Returns true if something started. */
    begin(surface, pt) {
      if (!surface || session) return false;
      const tool = overrides[getTool()] ?? TOOLS[getTool()];
      if (!tool?.begin) return false;
      const s = tool.begin(surface, pt, getOptions());
      if (!s) return false;
      session = { ...s, tool, surface };
      return true;
    },
    move(pt) {
      if (session?.tool.move) session.tool.move(session, pt, session.surface);
    },
    end() {
      if (!session) return;
      const op = session.tool.end ? session.tool.end(session, session.surface) : session.op;
      if (op) session.surface.commit(op);
      session = null;
    },
  };
}
