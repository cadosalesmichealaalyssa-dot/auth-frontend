import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Task } from '../models/task.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/tasks`;

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  getTasks(): Observable<{ data: Task[] }> {
    return this.http.get<{ data: Task[] }>(this.apiUrl, { headers: this.getAuthHeaders() });
  }

  createTask(task: Partial<Task>): Observable<{ data: Task }> {
    return this.http.post<{ data: Task }>(this.apiUrl, task, { headers: this.getAuthHeaders() });
  }

  updateTask(id: number, updates: Partial<Task>): Observable<{ data: Task }> {
    return this.http.put<{ data: Task }>(`${this.apiUrl}/${id}`, updates, {
      headers: this.getAuthHeaders(),
    });
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { headers: this.getAuthHeaders() });
  }
}