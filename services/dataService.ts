import Papa from 'papaparse';
import { ColumnType, ColumnStats, EDAResult, CorrelationResult } from '../types';

export const parseCSV = (file: File): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        resolve(results.data);
      },
      error: (error) => {
        reject(error);
      },
    });
  });
};

const identifyType = (values: any[]): ColumnType => {
  const definedValues = values.filter(v => v !== null && v !== undefined && v !== '');
  if (definedValues.length === 0) return ColumnType.Unknown;

  const isNumeric = definedValues.every(v => typeof v === 'number');
  if (isNumeric) return ColumnType.Numeric;

  // Simple date check (can be improved)
  const isDate = definedValues.every(v => !isNaN(Date.parse(String(v))));
  if (isDate && definedValues.some(v => typeof v === 'string' && (v.includes('-') || v.includes('/')))) return ColumnType.Date;

  const isBool = definedValues.every(v => v === true || v === false || v === 'true' || v === 'false');
  if (isBool) return ColumnType.Boolean;

  return ColumnType.Categorical;
};

const calculateMedian = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const calculateNumericStats = (name: string, allValues: any[]): Partial<ColumnStats> => {
  const numericValues = allValues
    .filter(v => typeof v === 'number' && !isNaN(v))
    .sort((a, b) => a - b);

  if (numericValues.length === 0) return {};

  const sum = numericValues.reduce((a, b) => a + b, 0);
  const mean = sum / numericValues.length;
  const min = numericValues[0];
  const max = numericValues[numericValues.length - 1];
  const median = calculateMedian(numericValues);

  // Std Dev
  const squareDiffs = numericValues.map(value => Math.pow(value - mean, 2));
  const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / numericValues.length;
  const std = Math.sqrt(avgSquareDiff);

  // Quartiles & IQR
  const q1 = numericValues[Math.floor(numericValues.length * 0.25)];
  const q3 = numericValues[Math.floor(numericValues.length * 0.75)];
  const iqr = q3 - q1;

  // Outliers (Simple 1.5 IQR rule)
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;
  const outliers = numericValues.filter(v => v < lowerBound || v > upperBound).length;

  // Distribution (Histogram bins)
  const binCount = Math.min(10, Math.ceil(Math.sqrt(numericValues.length)));
  const range = max - min;
  const binSize = range / binCount;
  const distribution = [];

  for (let i = 0; i < binCount; i++) {
    const binMin = min + (i * binSize);
    const binMax = min + ((i + 1) * binSize);
    const count = numericValues.filter(v => v >= binMin && (i === binCount - 1 ? v <= binMax : v < binMax)).length;
    distribution.push({
      range: `${binMin.toFixed(1)} - ${binMax.toFixed(1)}`,
      count,
      min: binMin,
      max: binMax
    });
  }

  return { mean, median, std, min, max, q1, q3, iqr, outliers, distribution };
};

const calculateCategoricalStats = (allValues: any[]): Partial<ColumnStats> => {
  const counts: Record<string, number> = {};
  allValues.forEach(v => {
    const key = String(v);
    counts[key] = (counts[key] || 0) + 1;
  });

  const topValues = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([value, count]) => ({ value, count }));

  return { topValues };
};

export const performEDA = (data: any[]): EDAResult => {
  if (data.length === 0) {
    throw new Error("Dataset is empty");
  }

  const columnNames = Object.keys(data[0]);
  const rowCount = data.length;
  const columns: ColumnStats[] = [];

  // Analyze each column
  columnNames.forEach(name => {
    const values = data.map(row => row[name]);
    const type = identifyType(values);
    const missing = values.filter(v => v === null || v === undefined || v === '').length;
    const unique = new Set(values).size;

    let stats: ColumnStats = {
      name,
      type,
      count: rowCount,
      missing,
      missingPercentage: (missing / rowCount) * 100,
      unique
    };

    if (type === ColumnType.Numeric) {
      stats = { ...stats, ...calculateNumericStats(name, values) };
    } else {
      stats = { ...stats, ...calculateCategoricalStats(values) };
    }

    columns.push(stats);
  });

  // Correlations (Numeric only)
  const numericColumns = columns.filter(c => c.type === ColumnType.Numeric);
  const correlations: CorrelationResult[] = [];

  // Pearson Correlation calculation
  for (let i = 0; i < numericColumns.length; i++) {
    for (let j = i + 1; j < numericColumns.length; j++) {
      const colA = numericColumns[i];
      const colB = numericColumns[j];
      const valuesA = data.map(row => Number(row[colA.name]));
      const valuesB = data.map(row => Number(row[colB.name]));

      // Filter pairs where both exist
      const validPairs = valuesA.map((val, idx) => [val, valuesB[idx]]).filter(pair => !isNaN(pair[0]) && !isNaN(pair[1]));
      
      if (validPairs.length === 0) continue;

      const n = validPairs.length;
      const sumA = validPairs.reduce((acc, val) => acc + val[0], 0);
      const sumB = validPairs.reduce((acc, val) => acc + val[1], 0);
      const sumASq = validPairs.reduce((acc, val) => acc + val[0] ** 2, 0);
      const sumBSq = validPairs.reduce((acc, val) => acc + val[1] ** 2, 0);
      const sumAB = validPairs.reduce((acc, val) => acc + val[0] * val[1], 0);

      const numerator = n * sumAB - sumA * sumB;
      const denominator = Math.sqrt((n * sumASq - sumA ** 2) * (n * sumBSq - sumB ** 2));

      if (denominator !== 0) {
        correlations.push({
          columnA: colA.name,
          columnB: colB.name,
          value: parseFloat((numerator / denominator).toFixed(3))
        });
      }
    }
  }

  return {
    rowCount,
    columnCount: columnNames.length,
    columns,
    correlations,
    preview: data.slice(0, 10),
    rawData: data
  };
};

export const cleanData = (data: any[]): any[] => {
    // Basic cleaning: remove rows with any null values
    // In a real app, this would be more configurable
    return data.filter(row => {
        return Object.values(row).every(val => val !== null && val !== undefined && val !== '');
    });
};

export const downloadCSV = (data: any[], filename: string) => {
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};
