import { describe, expect, it } from "vitest";
import { datasetFormatGroups, datasetFormats, getDatasetFormatPreviewTier } from "./catalogue";

describe("dataset format catalogue", () => {
  it("contains 53 unique formats and retains the original format names", () => {
    expect(datasetFormats).toHaveLength(53);
    expect(new Set(datasetFormats.map((format) => format.value)).size).toBe(53);
    expect(datasetFormats.map((format) => format.value)).toEqual(expect.arrayContaining([
      "DWG", "DXF", "RVT", "SKP", "PLN", "DGN", "STEP", "IGES",
      "OBJ", "STL", "FBX", "glTF", "E57", "PTS", "XYZ",
      "KMZ", "GDB", "GML", "TopoJSON", "MBTiles", "PMTiles", "NetCDF", "HDF5", "GeoParquet",
      "JPG", "PNG", "TIFF", "MP4", "MOV", "MP3", "WAV",
      "DOCX", "PPTX", "TXT", "JSON", "XML", "ODS", "ODT", "MDB", "SAV", "DTA",
      "GeoTIFF", "PDF", "Shapefile", "GeoJSON", "CSV", "Excel",
      "KML", "GeoPackage", "ZIP", "IFC", "LAS", "LAZ",
    ]));
  });

  it("exposes the requested format groups and marks only real preview support", () => {
    expect(datasetFormatGroups.map((group) => group.label)).toEqual(expect.arrayContaining([
      "CAD/BIM", "3D", "GIS", "Imagery/Media", "Documents/Data",
    ]));
    expect(getDatasetFormatPreviewTier("PDF")).toBe("previewable");
    expect(getDatasetFormatPreviewTier("DWG")).toBe("download-only");
    expect(getDatasetFormatPreviewTier("unknown")).toBe("download-only");
  });
});
