// Every decoratable surface of the case. Sizes are canvas pixels.
// shape: 'rect' | 'ring' | 'strip' decides the dieline shown in the flat editor.
// view: which camera/case pose to use when this surface is selected (see editor/focus.js).

const PAPER = '#f3f1ea';

export const SURFACE_DEFS = [
  { id: 'front', label: 'Front', name: 'Front insert', w: 1024, h: 1024, shape: 'rect', base: PAPER },
  { id: 'inside', label: 'Inside', name: 'Inside booklet', w: 1024, h: 1024, shape: 'rect', base: PAPER },
  { id: 'back', label: 'Back', name: 'Back tray card', w: 1024, h: 1002, shape: 'rect', base: PAPER },
  { id: 'spineL', label: 'Spine L', name: 'Left spine (hinge side)', w: 1024, h: 48, shape: 'strip', base: PAPER },
  { id: 'spineR', label: 'Spine R', name: 'Right spine', w: 1024, h: 48, shape: 'strip', base: PAPER },
  // ring: inner = hub radius as a fraction of the outer radius
  { id: 'disc', label: 'Disc', name: 'Disc label', w: 1024, h: 1024, shape: 'ring', inner: 16.5 / 59.4, base: '#efeee9' },
  // data side: the canvas multiplies the metal, so white = untouched; ink tints the rainbow
  { id: 'under', label: 'Under', name: 'Disc underside', w: 512, h: 512, shape: 'ring', inner: 16.5 / 60, base: '#ffffff', material: false },
  { id: 'tray', label: 'Tray', name: 'Disc tray', kind: 'material' },
];

export const surfaceDef = (id) => SURFACE_DEFS.find((d) => d.id === id);
