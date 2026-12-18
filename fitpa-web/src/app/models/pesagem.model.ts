export interface Pesagem {
  id?: number; // Opcional, pois pode ser gerado pelo backend
  operationId?: string;
  data: string;
  peso: number;
}
