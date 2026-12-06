export interface IDriverLocation {
  lat: number;
  lon: number;
  at?: string;
  source?: "gps" | "manual";
  label?: string;
  accuracy?: number;
  trackingMode?: "manual-trip";
}
