import { describe, expect, it } from "vitest";
import { expandKeyword } from "./search-synonyms";

describe("expandKeyword", () => {
  it("expands road to highway", () => {
    const result = expandKeyword("road");
    expect(result.terms).toEqual(["road", "highway"]);
    expect(result.expandedTerms).toEqual(["highway"]);
  });

  it("expands highway to road", () => {
    const result = expandKeyword("highway");
    expect(result.terms).toEqual(["highway", "road"]);
    expect(result.expandedTerms).toEqual(["road"]);
  });

  it("expands parcel, plot and lr mutually", () => {
    expect(expandKeyword("parcel").expandedTerms).toEqual(["plot", "lr"]);
    expect(expandKeyword("plot").expandedTerms).toEqual(["parcel", "lr"]);
    expect(expandKeyword("lr").expandedTerms).toEqual(["parcel", "plot"]);
  });

  it("expands dem to elevation and elevation to dem", () => {
    expect(expandKeyword("DEM").terms).toEqual(["DEM", "elevation"]);
    expect(expandKeyword("elevation").expandedTerms).toEqual(["dem"]);
  });

  it("expands deed to title and title to deed", () => {
    expect(expandKeyword("deed").expandedTerms).toEqual(["title"]);
    expect(expandKeyword("title").expandedTerms).toEqual(["deed"]);
  });

  it("expands water, sewerage and sewage mutually", () => {
    expect(expandKeyword("water").expandedTerms).toEqual(["sewerage", "sewage"]);
    expect(expandKeyword("sewerage").expandedTerms).toEqual(["water", "sewage"]);
    expect(expandKeyword("sewage").expandedTerms).toEqual(["water", "sewerage"]);
  });

  it("expands school to education and education to school", () => {
    expect(expandKeyword("school").expandedTerms).toEqual(["education"]);
    expect(expandKeyword("education").expandedTerms).toEqual(["school"]);
  });

  it("expands hospital to health and health to hospital", () => {
    expect(expandKeyword("hospital").expandedTerms).toEqual(["health"]);
    expect(expandKeyword("health").expandedTerms).toEqual(["hospital"]);
  });

  it("keeps unknown terms and county names as-is", () => {
    const result = expandKeyword("Nairobi county");
    expect(result.terms).toEqual(["Nairobi county"]);
    expect(result.expandedTerms).toEqual([]);
  });

  it("dedups when all synonyms of a group are already present", () => {
    const result = expandKeyword("road highway");
    expect(result.terms).toEqual(["road highway"]);
    expect(result.expandedTerms).toEqual([]);
  });

  it("dedups multiple matches and adds all synonyms", () => {
    const result = expandKeyword("road water");
    expect(result.terms).toEqual(["road water", "highway", "sewerage", "sewage"]);
    expect(result.expandedTerms).toEqual(["highway", "sewerage", "sewage"]);
  });
});
