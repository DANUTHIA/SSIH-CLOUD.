export type DatasetFormat =
  | 'GeoTIFF'
  | 'PDF'
  | 'Shapefile'
  | 'GeoJSON'
  | 'CSV'
  | 'Excel'
  | 'KML'
  | 'GeoPackage'
  | 'ZIP'
  | 'IFC'
  | 'LAS'
  | 'LAZ';

export const datasetFormats: { value: DatasetFormat; extensions: string[] }[] = [
  { value: 'GeoTIFF', extensions: ['.tif', '.tiff'] },
  { value: 'PDF', extensions: ['.pdf'] },
  { value: 'Shapefile', extensions: ['.zip'] },
  { value: 'GeoJSON', extensions: ['.geojson', '.json'] },
  { value: 'CSV', extensions: ['.csv'] },
  { value: 'Excel', extensions: ['.xlsx', '.xls'] },
  { value: 'KML', extensions: ['.kml'] },
  { value: 'GeoPackage', extensions: ['.gpkg'] },
  { value: 'ZIP', extensions: ['.zip'] },
  { value: 'IFC', extensions: ['.ifc'] },
  { value: 'LAS', extensions: ['.las'] },
  { value: 'LAZ', extensions: ['.laz'] },
];

export const documentTypes = [
  'CIDP',
  'County Spatial Plan',
  'Development Plan',
  'Master Plan',
  'Zoning Scheme',
  'Policy Document',
  'Strategy',
  'Action Plan',
  'Feasibility Study',
  'Environmental Impact Assessment',
  'Strategic Environmental Assessment',
  'Resettlement Action Plan',
  'GIS Dataset',
  'Vector Dataset',
  'Raster Dataset',
  'DEM/Elevation Model',
  'Satellite Imagery',
  'Aerial Photography',
  'Drone Imagery',
  'LiDAR Point Cloud',
  'Basemap',
  'Thematic Map',
  'Atlas',
  'Dashboard/Story Map',
  'Survey Data',
  'Deed Plan',
  'Survey Plan',
  'Beacon Certificate',
  'Mutation Form',
  'Subdivision Scheme',
  'Registry Index Map',
  'Control Point Schedule',
  'Architectural Drawing Set',
  'Floor Plan',
  'Elevations and Sections',
  'Site Plan',
  '3D Architectural Model',
  'Interior Layout',
  'Fit-Out Drawing',
  'Furniture and Finishes Schedule',
  'Landscape Design',
  'Structural Drawing',
  'Civil Engineering Drawing',
  'Mechanical Services Drawing',
  'Electrical Services Drawing',
  'Plumbing and Drainage Drawing',
  'BIM Model',
  'Bill of Quantities',
  'Cost Estimate',
  'Geotechnical Report',
  'Hydrological Report',
  'Traffic Study',
  'Construction Programme',
  'As-Built Drawing',
  'Method Statement',
  'Inspection Report',
  'Report',
  'Research Paper',
  'Thesis/Dissertation',
  'Baseline Study',
  'Monitoring and Evaluation Report',
  'Audit Report',
  'Valuation Report',
  'Market Study',
  'Register/Inventory',
  'Permit/Approval',
  'Certificate',
  'Minutes/Proceedings',
  'Correspondence',
  'Contract/Agreement',
  'Tender Document',
  'Photograph',
  'Video',
  'Presentation',
  'Spreadsheet/Table',
  'Other',
] as const;

export const datasetRelationships = [
  'Supersedes',
  'Derived from',
  'Part of',
] as const;

export const licences = [
  'Internal Use Only',
  'Attribution Required',
  'Attribution + Non-Commercial',
  'Custom Terms',
] as const;

export function validateDatasetFile(file: File, format: DatasetFormat): string | null {
  const formatDef = datasetFormats.find((f) => f.value === format);
  if (!formatDef) return `Unknown format: ${format}`;
  const ext = file.name.toLowerCase().split('.').pop();
  if (!ext || !formatDef.extensions.some((e) => e.endsWith(ext))) {
    return `File extension .${ext} does not match ${format} (expected: ${formatDef.extensions.join(', ')})`;
  }
  return null;
}