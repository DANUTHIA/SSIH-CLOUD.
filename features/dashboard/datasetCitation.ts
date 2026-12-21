export type DatasetCitationInput = {
  id: string;
  title: string;
  year: number | null;
  format: string;
  publisher: string | null;
  owner_organization: string;
  licence: string | null;
};

function getPublisher(dataset: DatasetCitationInput): string {
  return dataset.publisher?.trim() || dataset.owner_organization.trim();
}

function getYear(dataset: DatasetCitationInput): string {
  return dataset.year && Number.isFinite(dataset.year) ? String(dataset.year) : "";
}

function escapeBibTeX(value: string): string {
  const escapedCharacters: Record<string, string> = {
    "\\": "\\textbackslash{}",
    "{": "\\{",
    "}": "\\}",
    "&": "\\&",
    "%": "\\%",
    "$": "\\$",
    "#": "\\#",
    "_": "\\_",
  };
  return value.replace(/[\\{}&%$#_]/g, (character) => escapedCharacters[character]);
}

export function buildDatasetCitation(dataset: DatasetCitationInput): string {
  const publisher = getPublisher(dataset);
  const year = getYear(dataset);
  const details = [
    publisher ? `${publisher}.` : "",
    year ? `(${year}).` : "",
    dataset.title,
    dataset.format ? `[${dataset.format}]` : "",
  ].filter(Boolean);
  const citation = details.length > 0 ? `${details.join(" ")}.` : "";
  const licence = dataset.licence?.trim() ? ` Licence: ${dataset.licence.trim()}.` : "";
  return `${citation}${licence} SSIH.`;
}

export function buildDatasetBibTeX(dataset: DatasetCitationInput): string {
  const keyTitle = dataset.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const key = `ssih_${keyTitle || "dataset"}${getYear(dataset) ? `_${getYear(dataset)}` : ""}`;
  const fields = [
    ["title", dataset.title],
    ["publisher", getPublisher(dataset)],
    ["year", getYear(dataset)],
    ["howpublished", dataset.format],
    ["license", dataset.licence?.trim() ?? ""],
    ["note", "SSIH"],
  ].filter(([, value]) => Boolean(value));

  return `@misc{${key},\n${fields
    .map(([name, value]) => `  ${name} = {${escapeBibTeX(value)}},`)
    .join("\n")}\n}`;
}
