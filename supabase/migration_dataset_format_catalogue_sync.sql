begin;

alter table public.platform_datasets
  drop constraint if exists platform_datasets_format_check;

alter table public.platform_datasets
  add constraint platform_datasets_format_check
  check (format in (
    'DWG', 'DXF', 'RVT', 'SKP', 'PLN', 'DGN', 'STEP', 'IGES',
    'OBJ', 'STL', 'FBX', 'glTF', 'E57', 'PTS', 'XYZ', 'KMZ',
    'GDB', 'GML', 'TopoJSON', 'MBTiles', 'PMTiles', 'NetCDF',
    'HDF5', 'GeoParquet', 'JPG', 'PNG', 'TIFF', 'MP4', 'MOV',
    'MP3', 'WAV', 'DOCX', 'PPTX', 'TXT', 'JSON', 'XML', 'ODS',
    'ODT', 'MDB', 'SAV', 'DTA', 'GeoTIFF', 'PDF', 'Shapefile',
    'GeoJSON', 'CSV', 'Excel', 'KML', 'GeoPackage', 'ZIP', 'IFC',
    'LAS', 'LAZ'
  ));

alter table public.dataset_access_requests
  drop constraint if exists dataset_access_requests_requested_format_check;

alter table public.dataset_access_requests
  add constraint dataset_access_requests_requested_format_check
  check (requested_format in (
    'DWG', 'DXF', 'RVT', 'SKP', 'PLN', 'DGN', 'STEP', 'IGES',
    'OBJ', 'STL', 'FBX', 'glTF', 'E57', 'PTS', 'XYZ', 'KMZ',
    'GDB', 'GML', 'TopoJSON', 'MBTiles', 'PMTiles', 'NetCDF',
    'HDF5', 'GeoParquet', 'JPG', 'PNG', 'TIFF', 'MP4', 'MOV',
    'MP3', 'WAV', 'DOCX', 'PPTX', 'TXT', 'JSON', 'XML', 'ODS',
    'ODT', 'MDB', 'SAV', 'DTA', 'GeoTIFF', 'PDF', 'Shapefile',
    'GeoJSON', 'CSV', 'Excel', 'KML', 'GeoPackage', 'ZIP', 'IFC',
    'LAS', 'LAZ'
  ));

do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.platform_datasets'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%case format%'
      and pg_get_constraintdef(oid) ilike '%file_name%'
  loop
    execute format(
      'alter table public.platform_datasets drop constraint %I',
      constraint_row.conname
    );
  end loop;
end
$$;

alter table public.platform_datasets
  drop constraint if exists platform_datasets_format_filename_check;

alter table public.platform_datasets
  add constraint platform_datasets_format_filename_check
  check (
    case format
      when 'DWG' then lower(file_name) ~ '\.dwg$'
      when 'DXF' then lower(file_name) ~ '\.dxf$'
      when 'RVT' then lower(file_name) ~ '\.rvt$'
      when 'SKP' then lower(file_name) ~ '\.skp$'
      when 'PLN' then lower(file_name) ~ '\.pln$'
      when 'DGN' then lower(file_name) ~ '\.dgn$'
      when 'STEP' then lower(file_name) ~ '\.(step|stp)$'
      when 'IGES' then lower(file_name) ~ '\.(iges|igs)$'
      when 'OBJ' then lower(file_name) ~ '\.obj$'
      when 'STL' then lower(file_name) ~ '\.stl$'
      when 'FBX' then lower(file_name) ~ '\.fbx$'
      when 'glTF' then lower(file_name) ~ '\.gltf$'
      when 'E57' then lower(file_name) ~ '\.e57$'
      when 'PTS' then lower(file_name) ~ '\.pts$'
      when 'XYZ' then lower(file_name) ~ '\.xyz$'
      when 'KMZ' then lower(file_name) ~ '\.kmz$'
      when 'GDB' then lower(file_name) ~ '\.gdb$'
      when 'GML' then lower(file_name) ~ '\.gml$'
      when 'TopoJSON' then lower(file_name) ~ '\.topojson$'
      when 'MBTiles' then lower(file_name) ~ '\.mbtiles$'
      when 'PMTiles' then lower(file_name) ~ '\.pmtiles$'
      when 'NetCDF' then lower(file_name) ~ '\.(nc|netcdf)$'
      when 'HDF5' then lower(file_name) ~ '\.(h5|hdf5)$'
      when 'GeoParquet' then lower(file_name) ~ '\.(parquet|geoparquet)$'
      when 'JPG' then lower(file_name) ~ '\.(jpg|jpeg)$'
      when 'PNG' then lower(file_name) ~ '\.png$'
      when 'TIFF' then lower(file_name) ~ '\.(tif|tiff)$'
      when 'MP4' then lower(file_name) ~ '\.mp4$'
      when 'MOV' then lower(file_name) ~ '\.mov$'
      when 'MP3' then lower(file_name) ~ '\.mp3$'
      when 'WAV' then lower(file_name) ~ '\.wav$'
      when 'DOCX' then lower(file_name) ~ '\.docx$'
      when 'PPTX' then lower(file_name) ~ '\.pptx$'
      when 'TXT' then lower(file_name) ~ '\.txt$'
      when 'JSON' then lower(file_name) ~ '\.json$'
      when 'XML' then lower(file_name) ~ '\.xml$'
      when 'ODS' then lower(file_name) ~ '\.ods$'
      when 'ODT' then lower(file_name) ~ '\.odt$'
      when 'MDB' then lower(file_name) ~ '\.mdb$'
      when 'SAV' then lower(file_name) ~ '\.sav$'
      when 'DTA' then lower(file_name) ~ '\.dta$'
      when 'GeoTIFF' then lower(file_name) ~ '\.(tif|tiff)$'
      when 'PDF' then lower(file_name) ~ '\.pdf$'
      when 'Shapefile' then lower(file_name) ~ '\.zip$'
      when 'GeoJSON' then lower(file_name) ~ '\.geojson$'
      when 'CSV' then lower(file_name) ~ '\.csv$'
      when 'Excel' then lower(file_name) ~ '\.(xlsx|xls)$'
      when 'KML' then lower(file_name) ~ '\.kml$'
      when 'GeoPackage' then lower(file_name) ~ '\.gpkg$'
      when 'ZIP' then lower(file_name) ~ '\.zip$'
      when 'IFC' then lower(file_name) ~ '\.ifc$'
      when 'LAS' then lower(file_name) ~ '\.las$'
      when 'LAZ' then lower(file_name) ~ '\.laz$'
      else false
    end
  );

commit;
