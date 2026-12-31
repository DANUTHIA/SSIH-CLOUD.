type DatasetFormatDefinition = {
  value: string;
  extensions: readonly string[];
  contentTypes: readonly string[];
  previewTier: "previewable" | "download-only";
};

type DatasetFormatGroup = {
  label: string;
  formats: readonly DatasetFormatDefinition[];
};

export const datasetFormatGroups = [
  {
    label: "CAD/BIM",
    formats: [
      { value: "DWG", extensions: [".dwg"], contentTypes: ["image/vnd.dwg", "application/acad", "application/x-dwg", "application/octet-stream"], previewTier: "download-only" },
      { value: "DXF", extensions: [".dxf"], contentTypes: ["image/vnd.dxf", "application/dxf", "application/x-dxf", "application/octet-stream"], previewTier: "download-only" },
      { value: "RVT", extensions: [".rvt"], contentTypes: ["application/octet-stream"], previewTier: "download-only" },
      { value: "SKP", extensions: [".skp"], contentTypes: ["application/vnd.sketchup.skp", "application/octet-stream"], previewTier: "download-only" },
      { value: "PLN", extensions: [".pln"], contentTypes: ["application/octet-stream", "application/x-pln", "application/x-archicad"], previewTier: "download-only" },
      { value: "DGN", extensions: [".dgn"], contentTypes: ["application/vnd.dgn", "application/octet-stream"], previewTier: "download-only" },
      { value: "STEP", extensions: [".step", ".stp"], contentTypes: ["model/step", "application/step", "application/octet-stream"], previewTier: "download-only" },
      { value: "IGES", extensions: [".iges", ".igs"], contentTypes: ["model/iges", "application/iges", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "3D",
    formats: [
      { value: "OBJ", extensions: [".obj"], contentTypes: ["model/obj", "text/plain", "application/octet-stream"], previewTier: "download-only" },
      { value: "STL", extensions: [".stl"], contentTypes: ["model/stl", "application/sla", "application/vnd.ms-pki.stl", "text/plain", "application/octet-stream"], previewTier: "download-only" },
      { value: "FBX", extensions: [".fbx"], contentTypes: ["application/vnd.autodesk.fbx", "application/octet-stream"], previewTier: "download-only" },
      { value: "glTF", extensions: [".gltf"], contentTypes: ["model/gltf+json", "application/json"], previewTier: "download-only" },
      { value: "E57", extensions: [".e57"], contentTypes: ["application/octet-stream"], previewTier: "download-only" },
      { value: "PTS", extensions: [".pts"], contentTypes: ["text/plain", "application/octet-stream"], previewTier: "download-only" },
      { value: "XYZ", extensions: [".xyz"], contentTypes: ["text/plain", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "GIS",
    formats: [
      { value: "KMZ", extensions: [".kmz"], contentTypes: ["application/vnd.google-earth.kmz", "application/zip", "application/octet-stream"], previewTier: "download-only" },
      { value: "GDB", extensions: [".gdb"], contentTypes: ["application/octet-stream"], previewTier: "download-only" },
      { value: "GML", extensions: [".gml"], contentTypes: ["application/gml+xml", "application/xml", "text/xml"], previewTier: "download-only" },
      { value: "TopoJSON", extensions: [".topojson"], contentTypes: ["application/topo+json", "application/json"], previewTier: "download-only" },
      { value: "MBTiles", extensions: [".mbtiles"], contentTypes: ["application/vnd.mbtiles", "application/x-sqlite3", "application/octet-stream"], previewTier: "download-only" },
      { value: "PMTiles", extensions: [".pmtiles"], contentTypes: ["application/vnd.pmtiles", "application/octet-stream"], previewTier: "download-only" },
      { value: "NetCDF", extensions: [".nc", ".netcdf"], contentTypes: ["application/x-netcdf", "application/netcdf", "application/octet-stream"], previewTier: "download-only" },
      { value: "HDF5", extensions: [".h5", ".hdf5"], contentTypes: ["application/x-hdf5", "application/x-hdf", "application/octet-stream"], previewTier: "download-only" },
      { value: "GeoParquet", extensions: [".parquet", ".geoparquet"], contentTypes: ["application/vnd.apache.parquet", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "Imagery/Media",
    formats: [
      { value: "JPG", extensions: [".jpg", ".jpeg"], contentTypes: ["image/jpeg"], previewTier: "download-only" },
      { value: "PNG", extensions: [".png"], contentTypes: ["image/png"], previewTier: "download-only" },
      { value: "TIFF", extensions: [".tif", ".tiff"], contentTypes: ["image/tiff", "application/octet-stream"], previewTier: "download-only" },
      { value: "MP4", extensions: [".mp4"], contentTypes: ["video/mp4", "application/octet-stream"], previewTier: "download-only" },
      { value: "MOV", extensions: [".mov"], contentTypes: ["video/quicktime", "video/mp4", "application/octet-stream"], previewTier: "download-only" },
      { value: "MP3", extensions: [".mp3"], contentTypes: ["audio/mpeg", "audio/mp3", "application/octet-stream"], previewTier: "download-only" },
      { value: "WAV", extensions: [".wav"], contentTypes: ["audio/wav", "audio/x-wav", "audio/wave", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "Documents/Data",
    formats: [
      { value: "DOCX", extensions: [".docx"], contentTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/octet-stream"], previewTier: "download-only" },
      { value: "PPTX", extensions: [".pptx"], contentTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/octet-stream"], previewTier: "download-only" },
      { value: "TXT", extensions: [".txt"], contentTypes: ["text/plain", "application/octet-stream"], previewTier: "download-only" },
      { value: "JSON", extensions: [".json"], contentTypes: ["application/json", "text/json"], previewTier: "download-only" },
      { value: "XML", extensions: [".xml"], contentTypes: ["application/xml", "text/xml"], previewTier: "download-only" },
      { value: "ODS", extensions: [".ods"], contentTypes: ["application/vnd.oasis.opendocument.spreadsheet", "application/octet-stream"], previewTier: "download-only" },
      { value: "ODT", extensions: [".odt"], contentTypes: ["application/vnd.oasis.opendocument.text", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "Statistical Data",
    formats: [
      { value: "MDB", extensions: [".mdb"], contentTypes: ["application/x-msaccess", "application/vnd.ms-access", "application/octet-stream"], previewTier: "download-only" },
      { value: "SAV", extensions: [".sav"], contentTypes: ["application/x-spss-sav", "application/octet-stream"], previewTier: "download-only" },
      { value: "DTA", extensions: [".dta"], contentTypes: ["application/x-stata-dta", "application/octet-stream"], previewTier: "download-only" },
    ],
  },
  {
    label: "Existing Formats",
    formats: [
      { value: "GeoTIFF", extensions: [".tif", ".tiff"], contentTypes: ["application/x-geotiff", "application/octet-stream"], previewTier: "download-only" },
      { value: "PDF", extensions: [".pdf"], contentTypes: ["application/pdf"], previewTier: "previewable" },
      { value: "Shapefile", extensions: [".zip"], contentTypes: ["application/x-zip-compressed"], previewTier: "download-only" },
      { value: "GeoJSON", extensions: [".geojson"], contentTypes: ["application/geo+json", "application/octet-stream"], previewTier: "download-only" },
      { value: "CSV", extensions: [".csv"], contentTypes: ["text/csv", "application/csv", "application/octet-stream"], previewTier: "download-only" },
      { value: "Excel", extensions: [".xlsx", ".xls"], contentTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "application/octet-stream"], previewTier: "download-only" },
      { value: "KML", extensions: [".kml"], contentTypes: ["application/vnd.google-earth.kml+xml", "application/xml", "text/xml"], previewTier: "download-only" },
      { value: "GeoPackage", extensions: [".gpkg"], contentTypes: ["application/geopackage+sqlite3", "application/octet-stream"], previewTier: "download-only" },
      { value: "ZIP", extensions: [".zip"], contentTypes: ["application/zip", "application/x-zip-compressed"], previewTier: "download-only" },
      { value: "IFC", extensions: [".ifc"], contentTypes: ["model/ifc", "application/octet-stream"], previewTier: "download-only" },
      { value: "LAS", extensions: [".las"], contentTypes: ["application/octet-stream"], previewTier: "download-only" },
      { value: "LAZ", extensions: [".laz"], contentTypes: ["application/octet-stream", "application/las+zip"], previewTier: "download-only" },
    ],
  },
] as const satisfies readonly DatasetFormatGroup[];

export type DatasetFormat =
  (typeof datasetFormatGroups)[number]["formats"][number]["value"];

export const datasetFormats: DatasetFormatDefinition[] = [];
for (const group of datasetFormatGroups) {
  for (const format of group.formats) {
    const contentTypes = (format.contentTypes as readonly string[]).includes("application/octet-stream")
      ? format.contentTypes
      : [...format.contentTypes, "application/octet-stream"];
    datasetFormats.push({ ...format, contentTypes });
  }
}

export function getDatasetFormat(format: string) {
  return datasetFormats.find((definition) => definition.value === format);
}

export function getDatasetFormatPreviewTier(format: string): "previewable" | "download-only" {
  return getDatasetFormat(format)?.previewTier ?? "download-only";
}

export const documentTypes = [
  "CIDP",
  "County Spatial Plan",
  "Development Plan",
  "Master Plan",
  "Zoning Scheme",
  "Policy Document",
  "Strategy",
  "Action Plan",
  "Feasibility Study",
  "Environmental Impact Assessment",
  "Strategic Environmental Assessment",
  "Resettlement Action Plan",
  "GIS Dataset",
  "Vector Dataset",
  "Raster Dataset",
  "DEM/Elevation Model",
  "Satellite Imagery",
  "Aerial Photography",
  "Drone Imagery",
  "LiDAR Point Cloud",
  "Basemap",
  "Thematic Map",
  "Atlas",
  "Dashboard/Story Map",
  "Survey Data",
  "Deed Plan",
  "Survey Plan",
  "Beacon Certificate",
  "Mutation Form",
  "Subdivision Scheme",
  "Registry Index Map",
  "Control Point Schedule",
  "Architectural Drawing Set",
  "Floor Plan",
  "Elevations and Sections",
  "Site Plan",
  "3D Architectural Model",
  "Interior Layout",
  "Fit-Out Drawing",
  "Furniture and Finishes Schedule",
  "Landscape Design",
  "Structural Drawing",
  "Civil Engineering Drawing",
  "Mechanical Services Drawing",
  "Electrical Services Drawing",
  "Plumbing and Drainage Drawing",
  "BIM Model",
  "Bill of Quantities",
  "Cost Estimate",
  "Geotechnical Report",
  "Hydrological Report",
  "Traffic Study",
  "Construction Programme",
  "As-Built Drawing",
  "Method Statement",
  "Inspection Report",
  "Report",
  "Research Paper",
  "Thesis/Dissertation",
  "Baseline Study",
  "Monitoring and Evaluation Report",
  "Audit Report",
  "Valuation Report",
  "Market Study",
  "Register/Inventory",
  "Permit/Approval",
  "Certificate",
  "Minutes/Proceedings",
  "Correspondence",
  "Contract/Agreement",
  "Tender Document",
  "Photograph",
  "Video",
  "Presentation",
  "Spreadsheet/Table",
  "Other",
] as const;

export const datasetRelationships = [
  "Supersedes",
  "Derived from",
  "Part of",
] as const;

export const licences = [
  "Internal Use Only",
  "Attribution Required",
  "Attribution + Non-Commercial",
  "Custom Terms",
] as const;

export function validateDatasetFile(file: File, format: DatasetFormat): string | null {
  const formatDef = getDatasetFormat(format);
  if (!formatDef) return `Unknown format: ${format}`;
  const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
  if (!extension || !formatDef.extensions.includes(extension)) {
    return `File extension ${extension ?? "none"} does not match ${format} (expected: ${formatDef.extensions.join(", ")}).`;
  }
  return null;
}
