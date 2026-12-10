import { HttpParams } from '@angular/common/http';
import { map } from 'rxjs';

// Every successful API response is wrapped as { success, data, ...extras }.
export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

// Unwraps the envelope for single-resource calls. List calls keep the
// envelope because their `pagination` sibling is needed by the tables.
export const unwrap = <T>() => map((response: ApiEnvelope<T>) => response.data);

export function toParams(filters: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params = params.set(key, String(value));
    }
  }
  return params;
}
