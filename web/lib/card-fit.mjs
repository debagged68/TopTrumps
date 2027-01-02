/**
 * Fit text vertically while preserving its entire visible horizontal width.
 * Layout at width / scale first, letting the text reflow, then scale the
 * measured layout back down. The displayed width is always exactly width.
 *
 * @param {number} width
 * @param {number} height
 * @param {(layoutWidth: number) => number} measureHeight
 */
export function fitFullWidth(width, height, measureHeight) {
  if (!(width > 0 && height > 0)) return { scale: 1, layoutWidth: width };
  const fits = scale => measureHeight(width / scale) * scale <= height;
  if (fits(1)) return { scale: 1, layoutWidth: width };

  // Reflowing text at a greater layout width also reduces the number of
  // lines. Find the largest scale that fits, rather than just dividing the
  // available height by the height of the original narrow column.
  let low = 0, high = 1;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  const scale = low || 1 / 4096;
  return { scale, layoutWidth: width / scale };
}
