// react-native-svg shim for the DOM harness: emits real SVG so charts produce inspectable markup.
import React from 'react';
const el = (tag) => {
  const C = ({children, ...props}) => React.createElement(tag, props, children);
  C.displayName = 'Svg' + tag;
  return C;
};
export const Svg = el('svg');
export const G = el('g');
export const Path = el('path');
export const Circle = el('circle');
export const Rect = el('rect');
export const Line = el('line');
export const Text = el('text');
export const TSpan = el('tspan');
export const Defs = el('defs');
export const LinearGradient = el('linearGradient');
export const RadialGradient = el('radialGradient');
export const Stop = el('stop');
export const Polygon = el('polygon');
export const Polyline = el('polyline');
export const Ellipse = el('ellipse');
export const ClipPath = el('clipPath');
export const Mask = el('mask');
export const Use = el('use');
export const Symbol = el('symbol');
export default Svg;
