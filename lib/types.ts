export interface Assumptions {
  /** All percentages are fractions: 0.074 means 7.40%. */
  rate: number;
  downPct: number;
  pmiPct: number;
  insPct: number;
  cap: number;
}

export interface Listing {
  /** MLS number, or the property text when there is no MLS number. Sent back on writes. */
  key: string;
  property: string;
  url: string | null;
  zip: string | null;
  mls: string;
  tier: string;
  /** From the Home Type column, else read from the notes. Empty when neither says. */
  homeType: string;
  /** From the Photo URL column. Street View is used when this is null. */
  photo: string | null;
  status: string;
  listPrice: number | null;
  dom: number | null;
  bdBa: string;
  sqft: string;
  sqftNote: string;
  annualTax: number | null;
  effTax: number | null;
  hoa: number;
  fairValue: string;
  targetOffer: string;
  noBrainer: string;
  walkAbove: string;
  trigger: string;
  keyNotes: string;
  rank: number | null;
  fitRating: string;
  pros: string;
  risks: string;
  nextMove: string;
  disqualified: boolean;
  disqualifyReason: string;
  disqualifiedDate: string;
}

export interface ChangeLog {
  headers: string[];
  rows: string[][];
}

export interface Board {
  source: "sheet" | "sample";
  /** True when the server can supply Street View images. */
  streetView: boolean;
  /** Commit the server was built from, or "local". */
  version: string;
  assumptions: Assumptions;
  listings: Listing[];
  log: ChangeLog;
  /** Anything in the Sheet that could not be read as expected. */
  warnings: string[];
}

export type Cell = string | number | boolean | null;

/** What Code.gs returns for a read. */
export interface RawBoard {
  offer: Cell[][];
  /** Property hyperlink for each row of `offer`. */
  links: (string | null)[];
  fit: Cell[][];
  log: Cell[][];
}
