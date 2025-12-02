export enum ColumnType {
  Numeric = 'Numeric',
  Categorical = 'Categorical',
  Date = 'Date',
  Boolean = 'Boolean',
  Unknown = 'Unknown'
}

export interface DistributionBin {
  range: string;
  count: number;
  min: number;
  max: number;
}

export interface ColumnStats {
  name: string;
  type: ColumnType;
  count: number;
  missing: number;
  missingPercentage: number;
  unique: number;
  // Numeric specific
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  outliers?: number;
  distribution?: DistributionBin[];
  // Categorical specific
  topValues?: { value: string; count: number }[];
}

export interface CorrelationResult {
  columnA: string;
  columnB: string;
  value: number;
}

export interface EDAResult {
  rowCount: number;
  columnCount: number;
  columns: ColumnStats[];
  correlations: CorrelationResult[];
  preview: any[]; // First 10 rows
  rawData: any[]; // Full data for charts
}

export interface AIAnalysis {
  summary: string;
  recommendations: string[];
  dataQuality: string;
}
