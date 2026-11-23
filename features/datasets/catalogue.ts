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

export type Theme = {
  id: string;
  name: string;
  subThemes: { id: string; name: string }[];
};

export const themes: Theme[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'Roads & Transport',
    subThemes: [
      { id: 'b0000000-0000-0000-0000-000000000001', name: 'Highways' },
      { id: 'b0000000-0000-0000-0000-000000000002', name: 'Urban Roads' },
      { id: 'b0000000-0000-0000-0000-000000000003', name: 'Rural Roads' },
    ],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000002',
    name: 'Land & Cadastre',
    subThemes: [
      { id: 'b0000000-0000-0000-0000-000000000004', name: 'Survey & Deed Plans' },
      { id: 'b0000000-0000-0000-0000-000000000005', name: 'Land Use' },
      { id: 'b0000000-0000-0000-0000-000000000006', name: 'Parcels' },
    ],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000003',
    name: 'Water & Sanitation',
    subThemes: [
      { id: 'b0000000-0000-0000-0000-000000000007', name: 'Water Supply' },
      { id: 'b0000000-0000-0000-0000-000000000008', name: 'Sanitation' },
      { id: 'b0000000-0000-0000-0000-000000000009', name: 'Water Resources' },
    ],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000004',
    name: 'Environment & Natural Resources',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000005',
    name: 'Planning & Development',
    subThemes: [
      { id: 'b0000000-0000-0000-0000-000000000010', name: 'County Plans' },
      { id: 'b0000000-0000-0000-0000-000000000011', name: 'Urban Plans' },
      { id: 'b0000000-0000-0000-0000-000000000012', name: 'Development Control' },
    ],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000006',
    name: 'Agriculture',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000007',
    name: 'Health',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000008',
    name: 'Education',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000009',
    name: 'Energy',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000010',
    name: 'Boundaries & Administrative Units',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000011',
    name: 'Topography & Imagery',
    subThemes: [],
  },
  {
    id: 'a0000000-0000-0000-0000-000000000012',
    name: 'Climate & Disaster Risk',
    subThemes: [],
  },
];

export const themeNames = themes.map((t) => t.name);
export const subThemes: Record<string, { id: string; name: string }[]> = Object.fromEntries(
  themes.map((t) => [t.name, t.subThemes])
);

export function validateDatasetFile(file: File, format: DatasetFormat): string | null {
  const formatDef = datasetFormats.find((f) => f.value === format);
  if (!formatDef) return `Unknown format: ${format}`;
  const ext = file.name.toLowerCase().split('.').pop();
  if (!ext || !formatDef.extensions.some((e) => e.endsWith(ext))) {
    return `File extension .${ext} does not match ${format} (expected: ${formatDef.extensions.join(', ')})`;
  }
  return null;
}