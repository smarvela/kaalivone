export const EDUSKUNTA_API = "https://avoindata.eduskunta.fi/api/v1/tables";
export const USER_AGENT = "kaalivone/0.1 (eduskuntavaalit 2027; open-data ingest)";

export type TableResponse = {
  columnNames: string[];
  rowData: unknown[][];
  hasMore: boolean;
  rowCount?: number;
};

type Row = Record<string, string>;

function asText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

export function rowsOf(table: TableResponse): Row[] {
  return table.rowData.map((row) => {
    const out: Row = {};
    table.columnNames.forEach((name, index) => {
      out[name] = asText(row[index]);
    });
    return out;
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchTable(pathAndQuery: string, attempt = 0): Promise<TableResponse> {
  const url = pathAndQuery.startsWith("http") ? pathAndQuery : `${EDUSKUNTA_API}/${pathAndQuery}`;
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await sleep(500 * 2 ** attempt);
    return fetchTable(pathAndQuery, attempt + 1);
  }
  if (!response.ok) {
    throw new Error(`Eduskunta API ${response.status} for ${url}`);
  }
  return (await response.json()) as TableResponse;
}

export async function fetchAllRows(table: string, query = ""): Promise<Row[]> {
  const rows: Row[] = [];
  for (let page = 0; page < 80; page += 1) {
    const joiner = query ? "&" : "";
    const data = await fetchTable(`${table}/rows?page=${page}&perPage=100${query ? `${joiner}${query}` : ""}`);
    rows.push(...rowsOf(data));
    if (!data.hasMore || data.rowData.length === 0) break;
  }
  return rows;
}

export async function mapPool<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      out[index] = await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

export function xmlBlock(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return match?.[1] ?? "";
}

export function xmlText(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return decodeXml(match?.[1] ?? "").trim();
}

export function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function firstNimi(block: string): string {
  const match = block.match(/<Nimi>([^<]*)<\/Nimi>/);
  return decodeXml(match?.[1] ?? "").trim();
}
