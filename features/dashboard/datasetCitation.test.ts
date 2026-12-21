import { describe, expect, it } from "vitest";
import { buildDatasetBibTeX, buildDatasetCitation } from "./datasetCitation";

const dataset = {
  id: "dataset-1",
  title: "Rainfall & rivers",
  year: 2024,
  format: "GeoJSON",
  publisher: null,
  owner_organization: "County GIS Office",
  licence: "CC BY 4.0",
};

describe("dataset citations", () => {
  it("uses the owner organization when no publisher is recorded", () => {
    expect(buildDatasetCitation(dataset)).toBe(
      "County GIS Office. (2024). Rainfall & rivers [GeoJSON]. Licence: CC BY 4.0. SSIH.",
    );
  });

  it("exports only recorded metadata to BibTeX", () => {
    expect(buildDatasetBibTeX(dataset)).toBe(
      "@misc{ssih_rainfall_rivers_2024,\n" +
        "  title = {Rainfall \\& rivers},\n" +
        "  publisher = {County GIS Office},\n" +
        "  year = {2024},\n" +
        "  howpublished = {GeoJSON},\n" +
        "  license = {CC BY 4.0},\n" +
        "  note = {SSIH},\n" +
        "}",
    );
  });

  it("omits missing year and licence instead of inventing metadata", () => {
    expect(
      buildDatasetCitation({
        ...dataset,
        year: null,
        publisher: "National Mapping Agency",
        licence: null,
      }),
    ).toBe("National Mapping Agency. Rainfall & rivers [GeoJSON]. SSIH.");
  });
});
