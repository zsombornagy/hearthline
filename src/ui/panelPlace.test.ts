import { describe, expect, it } from 'vitest';
import { placeAt, shownPlace } from './panelPlace';

const big = { w: 1600, h: 900 };
const small = { w: 900, h: 600 };

describe('where the Inspector is kept', () => {
  it('keeps a panel by the right edge by the right edge in any window', () => {
    const p = placeAt(1600 - 300 - 20, 40, 300, big, { w: 300 });
    expect(p).toEqual({ x: 20, y: 40, fromRight: true, w: 300 });
    expect(shownPlace(p, small, 280)).toEqual({ left: 900 - 300 - 20, top: 40, w: 300, h: undefined });
  });

  it('keeps a panel on the left measured from the left', () => {
    const p = placeAt(100, 40, 280, big);
    expect(p).toEqual({ x: 100, y: 40 });
    expect(shownPlace(p, small, 280).left).toBe(100);
  });

  it('only shrinks and moves it on screen in a smaller window', () => {
    const p = { x: 1200, y: 800, w: 600, h: 700 };
    const shown = shownPlace(p, { w: 500, h: 400 }, 280);
    expect(shown.w).toBe(476);
    expect(shown.h).toBe(376);
    expect(shown.left).toBe(440);
    expect(shown.top).toBe(340);
    expect(p).toEqual({ x: 1200, y: 800, w: 600, h: 700 });
  });

  it('leaves an untouched panel where the stylesheet puts it', () => {
    expect(shownPlace({}, big, 280)).toEqual({ w: undefined, h: undefined });
  });
});
