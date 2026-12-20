import { pageWindow } from "../pagination";

describe("pageWindow", () => {
  it("shows every page when there are few", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("keeps the ends and the current page's neighbours, with gaps between", () => {
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
  });

  it("slides near either end instead of shrinking", () => {
    expect(pageWindow(1, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });

  it("never shows more than seven slots", () => {
    for (let page = 1; page <= 40; page++) expect(pageWindow(page, 40).length).toBeLessThanOrEqual(7);
  });

  it("clamps a page out of range rather than inventing one", () => {
    expect(pageWindow(99, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });
});
