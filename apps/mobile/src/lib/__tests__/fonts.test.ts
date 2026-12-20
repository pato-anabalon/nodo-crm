import { fontFor } from "../fonts";

describe("fontFor", () => {
  it("draws each weight the classes ask for with its own file", () => {
    expect(fontFor({ weight: "400", italic: false })).toBe("PublicSans_400Regular");
    expect(fontFor({ weight: "500", italic: false })).toBe("PublicSans_500Medium");
    expect(fontFor({ weight: "600", italic: false })).toBe("PublicSans_600SemiBold");
    expect(fontFor({ weight: "700", italic: false })).toBe("PublicSans_700Bold");
  });

  it("reads the keywords and falls back to regular for anything it can't", () => {
    expect(fontFor({ weight: "bold", italic: false })).toBe("PublicSans_700Bold");
    expect(fontFor({ weight: "normal", italic: false })).toBe("PublicSans_400Regular");
    expect(fontFor({ weight: "nonsense", italic: false })).toBe("PublicSans_400Regular");
  });

  it("takes the nearest file there is", () => {
    expect(fontFor({ weight: 300, italic: false })).toBe("PublicSans_400Regular");
    expect(fontFor({ weight: 900, italic: false })).toBe("PublicSans_700Bold");
  });

  it("is italic only in regular, the one italic loaded", () => {
    expect(fontFor({ weight: 400, italic: true })).toBe("PublicSans_400Regular_Italic");
    expect(fontFor({ weight: 600, italic: true })).toBe("PublicSans_600SemiBold");
  });
});
