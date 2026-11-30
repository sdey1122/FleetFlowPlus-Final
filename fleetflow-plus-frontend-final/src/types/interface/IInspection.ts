export interface IInspection {
    description: string;
    condition: 'good' | 'damaged' | 'inadequate';
    weight: number;
    length: number;
    width: number;
    height: number;
    imageData?: string;
    hasImage?: boolean;
    at?: string;
}
