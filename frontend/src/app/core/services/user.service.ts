import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User, CreateUserRequest, UpdateUserRequest, UserFilters, PaginatedResponse } from '../../shared/models/user.model';
import { ApiEnvelope, toParams, unwrap } from '../http/api';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1/users';

  getUsers(filters: UserFilters = {}): Observable<PaginatedResponse<User>> {
    return this.http.get<PaginatedResponse<User>>(this.API_URL, { params: toParams(filters) });
  }

  getUser(id: string): Observable<User> {
    return this.http.get<ApiEnvelope<User>>(`${this.API_URL}/${id}`).pipe(unwrap());
  }

  createUser(data: CreateUserRequest): Observable<User> {
    return this.http.post<ApiEnvelope<User>>(this.API_URL, data).pipe(unwrap());
  }

  updateUser(id: string, data: UpdateUserRequest): Observable<User> {
    return this.http.patch<ApiEnvelope<User>>(`${this.API_URL}/${id}`, data).pipe(unwrap());
  }

  updateStatus(id: string, isActive: boolean): Observable<User> {
    return this.http.patch<ApiEnvelope<User>>(`${this.API_URL}/${id}/status`, { isActive }).pipe(unwrap());
  }

  deleteUser(id: string): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }
}
