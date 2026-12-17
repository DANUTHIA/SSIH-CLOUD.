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
  'GIS Dataset',
  'Survey Data',
  'Report',
  'Policy Document',
  'BIM Model',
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