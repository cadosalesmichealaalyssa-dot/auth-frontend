import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

export interface UserTaskItem {
  id: number;
  title: string;
  description?: string;
  priority: 'Low' | 'Medium' | 'High' | string;
  status: 'Pending' | 'Done' | 'Disabled' | string;
  dueDate?: string;
}

type Tab = 'overview' | 'tasks';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task.component.html',
  styleUrl: './task.component.css',
})
export class TasksComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  private baseUrl = 'http://localhost:3001/api';

  activeTab = signal<Tab>('overview');
  pageTitle = computed(() => (this.activeTab() === 'overview' ? 'Overview' : 'My Tasks'));

  currentUserName = signal('User');
  currentUserEmail = signal('');
  currentUserRole = signal('User');
  accountCreated = signal('');
  avatarLetter = computed(() => (this.currentUserName() || 'U').charAt(0).toUpperCase());

  toast = signal<{ text: string; type: 'ok' | 'err' } | null>(null);
  private toastTimer: any;

  showToast(text: string, type: 'ok' | 'err' = 'ok'): void {
    this.toast.set({ text, type });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3200);
  }

  tasks = signal<UserTaskItem[]>([]);
  taskSearch = signal('');
  taskStateFilter = signal<'ALL' | 'PENDING' | 'DONE'>('ALL');
  taskPriorityFilter = signal<'ALL' | 'LOW' | 'MEDIUM' | 'HIGH'>('ALL');

  totalTasks = computed(() => this.tasks().length);
  pendingTasks = computed(() => this.tasks().filter((t) => t.status === 'Pending').length);
  doneTasks = computed(() => this.tasks().filter((t) => t.status === 'Done').length);
  disabledTasks = computed(() => this.tasks().filter((t) => t.status === 'Disabled').length);

  filteredTasks = computed(() => {
    const q = this.taskSearch().trim().toLowerCase();
    const st = this.taskStateFilter();
    const pr = this.taskPriorityFilter();

    return this.tasks().filter((t) => {
      const matchesSearch = !q || t.title.toLowerCase().includes(q);
      const matchesState =
        st === 'ALL' ||
        (st === 'PENDING' && t.status === 'Pending') ||
        (st === 'DONE' && t.status === 'Done');
      const matchesPrio = pr === 'ALL' || t.priority.toUpperCase() === pr;
      return matchesSearch && matchesState && matchesPrio;
    });
  });

  taskModalOpen = signal(false);
  savingTask = signal(false);
  editingTaskId: number | null = null;
  taskForm = { title: '', description: '', priority: 'MEDIUM', dueDate: '' };

  summaryOpen = signal(false);
  summaryLines = signal<string[]>([]);

  ngOnInit(): void {
    this.loadSessionUser();
    this.verifySession(false);
    this.loadTasks();
  }

  setTab(tab: Tab): void {
    this.activeTab.set(tab);
  }

  loadSessionUser(): void {
    for (const key of ['user', 'currentUser', 'authUser', 'userData']) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        const u = parsed?.user ?? parsed?.data ?? parsed;
        if (u?.name || u?.email) {
          this.applySessionUser(u);
          return;
        }
      } catch {}
    }
  }

  private applySessionUser(u: any): void {
    const isAdmin = String(u.role || 'USER').trim().toUpperCase() === 'ADMIN';

    this.currentUserName.set(u.name || u.username || (isAdmin ? 'Admin' : 'User'));
    this.currentUserEmail.set(u.email || '');
    this.currentUserRole.set(isAdmin ? 'Admin' : 'User');
    if (u.createdAt) this.accountCreated.set(new Date(u.createdAt).toLocaleString());

    if (isAdmin) {
      this.router.navigate(['/admin'], { replaceUrl: true });
    }
  }

  verifySession(showMessage = true): void {
    this.http.get<any>(`${this.baseUrl}/auth/me`).subscribe({
      next: (res) => {
        const u = res?.user ?? res?.data ?? res;
        if (u?.email) this.applySessionUser(u);
        if (showMessage) {
          this.showToast('Session is valid. You are logged in as ' + (u?.email ?? '') + '.');
        }
      },
      error: () => {
        if (showMessage) this.showToast('Session check failed. Please log in again.', 'err');
      },
    });
  }

  loadTasks(): void {
    this.http.get<any>(`${this.baseUrl}/tasks`).subscribe({
      next: (res) => {
        const rawList = Array.isArray(res) ? res : (res?.data ?? res?.tasks ?? []);
        this.tasks.set(
          rawList.map((item: any, i: number) => {
            const p = String(item.priority ?? 'MEDIUM').toLowerCase();
            const s = String(item.status ?? 'PENDING').toLowerCase();
            const due = item.dueDate || item.createdAt || '';
            return {
              id: item.id ?? i + 1,
              title: item.title ?? 'Untitled Task',
              description: item.description ?? '',
              priority: p === 'high' ? 'High' : p === 'low' ? 'Low' : 'Medium',
              status: s === 'done' ? 'Done' : s === 'disabled' ? 'Disabled' : 'Pending',
              dueDate: due ? String(due).slice(0, 10) : '',
            } as UserTaskItem;
          })
        );
      },
      error: () => this.showToast('Could not load your tasks.', 'err'),
    });
  }

  markTaskDone(task: UserTaskItem): void {
    this.http
      .put<any>(`${this.baseUrl}/tasks/${task.id}`, {
        title: task.title,
        description: task.description ?? '',
        priority: task.priority.toUpperCase(),
        dueDate: task.dueDate || null,
        status: 'DONE',
      })
      .subscribe({
        next: () => {
          this.showToast(`"${task.title}" marked as done.`);
          this.loadTasks();
        },
        error: () => this.showToast('Could not mark the task as done.', 'err'),
      });
  }

  openNewTask(): void {
    this.editingTaskId = null;
    this.taskForm = { title: '', description: '', priority: 'MEDIUM', dueDate: '' };
    this.taskModalOpen.set(true);
  }

  openEditTask(task: UserTaskItem): void {
    this.editingTaskId = task.id;
    this.taskForm = {
      title: task.title,
      description: task.description ?? '',
      priority: task.priority.toUpperCase(),
      dueDate: task.dueDate ?? '',
    };
    this.taskModalOpen.set(true);
  }

  closeTaskModal(): void {
    this.taskModalOpen.set(false);
  }

  saveTask(): void {
    if (!this.taskForm.title.trim()) {
      this.showToast('Task title is required.', 'err');
      return;
    }
    const body: any = {
      title: this.taskForm.title.trim(),
      description: this.taskForm.description.trim(),
      priority: this.taskForm.priority,
      dueDate: this.taskForm.dueDate || null,
    };
    const editing = this.editingTaskId !== null;
    if (editing) {
      const existing = this.tasks().find((t) => t.id === this.editingTaskId);
      body.status = String(existing?.status ?? 'Pending').toUpperCase();
    }

    this.savingTask.set(true);
    const req$ = editing
      ? this.http.put<any>(`${this.baseUrl}/tasks/${this.editingTaskId}`, body)
      : this.http.post<any>(`${this.baseUrl}/tasks`, body);

    req$.subscribe({
      next: () => {
        this.savingTask.set(false);
        this.taskModalOpen.set(false);
        this.showToast(editing ? 'Task updated.' : 'Task created.');
        this.loadTasks();
      },
      error: (err) => {
        this.savingTask.set(false);
        this.showToast(err?.error?.message ?? 'Could not save the task.', 'err');
      },
    });
  }

  summarizeTasks(): void {
    const list = this.tasks();
    if (!list.length) {
      this.summaryLines.set(['You have no tasks to summarize yet.']);
    } else {
      const high = list.filter((t) => t.priority === 'High' && t.status === 'Pending').length;
      const overdue = list.filter(
        (t) => t.status === 'Pending' && t.dueDate && new Date(t.dueDate) < new Date()
      ).length;
      this.summaryLines.set([
        `You have ${this.totalTasks()} tasks: ${this.pendingTasks()} pending, ${this.doneTasks()} done.`,
        `${high} high-priority task(s) still pending.`,
        `${overdue} pending task(s) are past their due date.`,
      ]);
    }
    this.summaryOpen.set(true);
  }

  logout(): void {
    localStorage.clear();
    this.router.navigate(['/auth/login'], { replaceUrl: true }).then((ok) => {
      if (!ok) window.location.href = '/auth/login';
    });
  }
}