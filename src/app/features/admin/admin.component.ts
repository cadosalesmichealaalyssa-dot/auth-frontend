import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  role: 'Admin' | 'User' | string;
  active: boolean;
  status: 'Active' | 'Disabled' | string;
  verified: boolean;
  joined: string;
  joinedAt: string;
}

export interface AdminTaskItem {
  id: number;
  title: string;
  description?: string;
  owner: string;
  assigneeName: string;
  assigneeEmail: string;
  priority: 'Low' | 'Medium' | 'High' | string;
  status: 'Pending' | 'Done' | 'Disabled' | string;
  dueDate?: string;
}

type AdminTab = 'overview' | 'users' | 'tasks';
type UserSegment = 'ALL' | 'ADMINS' | 'USERS' | 'DISABLED';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  private baseUrl = 'http://localhost:3001/api';

  activeTab = signal<AdminTab>('overview');
  pageTitle = computed(() => {
    const t = this.activeTab();
    if (t === 'overview') return 'Overview';
    if (t === 'users') return 'User Management';
    return 'All Tasks';
  });

  currentUserName = signal('Admin');
  currentUserEmail = signal('');
  currentUserRole = signal('Admin');
  accountCreated = signal('');
  avatarLetter = computed(() => (this.currentUserName() || 'A').charAt(0).toUpperCase());

  toast = signal<{ text: string; type: 'ok' | 'err' } | null>(null);
  private toastTimer: any;

  showToast(text: string, type: 'ok' | 'err' = 'ok'): void {
    this.toast.set({ text, type });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3200);
  }

  users = signal<AdminUserItem[]>([]);
  userSearch = signal('');
  userSegment = signal<UserSegment>('ALL');
  userRoleFilter = signal<'ALL' | 'ADMIN' | 'USER' | 'DISABLED'>('ALL');

  totalUsers = computed(() => this.users().length);
  adminCount = computed(() => this.users().filter((u) => u.role === 'Admin').length);
  disabledUsersCount = computed(() => this.users().filter((u) => !u.active).length);

  filteredUsers = computed(() => {
    const q = this.userSearch().trim().toLowerCase();
    const seg = this.userSegment();
    return this.users().filter((u) => {
      const matchesSearch =
        !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      const matchesSeg =
        seg === 'ALL' ||
        (seg === 'ADMINS' && u.role === 'Admin') ||
        (seg === 'USERS' && u.role === 'User') ||
        (seg === 'DISABLED' && !u.active);
      return matchesSearch && matchesSeg;
    });
  });

  userModalOpen = signal(false);
  addUserOpen = signal(false);
  savingUser = signal(false);
  creatingUser = signal(false);
  newUser = { name: '', email: '', password: '', role: 'USER' };
  newUserForm = { name: '', email: '', password: '', role: 'USER' };

  tasks = signal<AdminTaskItem[]>([]);
  taskSearch = signal('');
  taskUserFilter = signal('ALL');
  taskStatusFilter = signal('ALL');
  taskStateFilter = signal<'ALL' | 'PENDING' | 'DONE'>('ALL');
  taskPriorityFilter = signal<'ALL' | 'LOW' | 'MEDIUM' | 'HIGH'>('ALL');

  totalTasks = computed(() => this.tasks().length);
  pendingTasks = computed(() => this.tasks().filter((t) => t.status === 'Pending').length);
  doneTasks = computed(() => this.tasks().filter((t) => t.status === 'Done').length);
  disabledTasks = computed(() => this.tasks().filter((t) => t.status === 'Disabled').length);

  filteredTasks = computed(() => {
    const q = this.taskSearch().trim().toLowerCase();
    const uf = this.taskUserFilter();
    const sf = this.taskStatusFilter();
    const pr = this.taskPriorityFilter();

    return this.tasks().filter((t) => {
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.assigneeEmail.toLowerCase().includes(q);
      const matchesUser =
        uf === 'ALL' ||
        t.assigneeEmail.toLowerCase() === uf.toLowerCase() ||
        t.assigneeName.toLowerCase() === uf.toLowerCase();
      const matchesStatus =
        sf === 'ALL' || t.status.toUpperCase() === sf.toUpperCase();
      const matchesPrio = pr === 'ALL' || t.priority.toUpperCase() === pr;
      return matchesSearch && matchesUser && matchesStatus && matchesPrio;
    });
  });

  taskModalOpen = signal(false);
  savingTask = signal(false);
  editingTaskId: number | null = null;
  taskForm: {
    title: string;
    description: string;
    priority: string;
    dueDate: string;
    assigneeId: number | string | null;
  } = {
    title: '',
    description: '',
    priority: 'MEDIUM',
    dueDate: '',
    assigneeId: null,
  };

  summaryOpen = signal(false);
  summaryLines = signal<string[]>([]);

  ngOnInit(): void {
    this.loadSessionUser();
    this.verifySession(false);
    this.loadUsers();
    this.loadTasks();
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
  }

  setUserSegment(seg: UserSegment): void {
    this.userSegment.set(seg);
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
    this.currentUserName.set(u.name || u.username || 'Admin');
    this.currentUserEmail.set(u.email || '');
    this.currentUserRole.set(
      String(u.role || 'ADMIN').trim().toUpperCase() === 'ADMIN' ? 'Admin' : 'User'
    );
    if (u.createdAt) this.accountCreated.set(new Date(u.createdAt).toLocaleString());
  }

  private syncSessionUserIfSelf(updatedUser: any): void {
    const targetEmail = String(updatedUser?.email ?? '').toLowerCase();
    const currentEmail = this.currentUserEmail().toLowerCase();
    if (!targetEmail || targetEmail !== currentEmail) return;

    const normalizedRole =
      String(updatedUser?.role ?? 'USER').trim().toUpperCase() === 'ADMIN' ? 'Admin' : 'User';
    this.currentUserRole.set(normalizedRole);

    for (const key of ['user', 'currentUser', 'authUser', 'userData']) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.user && String(parsed.user.email ?? '').toLowerCase() === currentEmail) {
          parsed.user.role = normalizedRole;
          localStorage.setItem(key, JSON.stringify(parsed));
        } else if (String(parsed?.email ?? '').toLowerCase() === currentEmail) {
          parsed.role = normalizedRole;
          localStorage.setItem(key, JSON.stringify(parsed));
        }
      } catch {}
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

  loadUsers(): void {
    this.http.get<any>(`${this.baseUrl}/users`).subscribe({
      next: (res) => {
        const rawList = Array.isArray(res) ? res : (res?.data ?? res?.users ?? []);
        this.users.set(
          rawList.map((u: any, i: number) => {
            const roleUpper = String(u.role ?? 'USER').trim().toUpperCase();
            const isDisabled =
              u.isActive === false ||
              u.is_active === false ||
              u.active === false ||
              String(u.status ?? '').toLowerCase() === 'disabled';
            const isActive = !isDisabled;
            const verified = Boolean(u.isVerified ?? u.emailVerified ?? u.verified ?? true);
            const joinedDate = u.createdAt || u.created_at || '';
            const formattedDate = joinedDate
              ? new Date(joinedDate).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '—';
            return {
              id: u.id ?? i + 1,
              name: u.name || u.username || u.email?.split('@')[0] || 'User',
              email: u.email ?? '',
              role: roleUpper === 'ADMIN' ? 'Admin' : 'User',
              active: isActive,
              status: isActive ? 'Active' : 'Disabled',
              verified,
              joined: formattedDate,
              joinedAt: formattedDate,
            } as AdminUserItem;
          })
        );
      },
      error: () => this.showToast('Could not load users from the server.', 'err'),
    });
  }

  isCurrentUser(user: AdminUserItem): boolean {
    return (
      !!this.currentUserEmail() &&
      user.email.toLowerCase() === this.currentUserEmail().toLowerCase()
    );
  }

  isSelf(user: AdminUserItem): boolean {
    return this.isCurrentUser(user);
  }

  changeUserRole(user: AdminUserItem, nextRole: string): void {
    const normalized = String(nextRole).toUpperCase() === 'ADMIN' ? 'Admin' : 'User';
    this.http
      .put<any>(`${this.baseUrl}/users/${user.id}`, { role: normalized.toUpperCase() })
      .subscribe({
        next: () => {
          this.users.update((list) =>
            list.map((item) => (item.id === user.id ? { ...item, role: normalized } : item))
          );
          this.syncSessionUserIfSelf({ email: user.email, role: normalized });
          this.showToast(`Updated ${user.name}'s role to ${normalized}.`);
        },
        error: (err) => {
          this.showToast(err?.error?.message ?? 'Could not update user role.', 'err');
          this.loadUsers();
        },
      });
  }

  toggleUserActive(user: AdminUserItem): void {
    if (this.isCurrentUser(user)) {
      this.showToast('You cannot disable your own account.', 'err');
      return;
    }
    const nextActive = !user.active;
    const nextStatus = nextActive ? 'Active' : 'Disabled';

    this.http
      .put<any>(`${this.baseUrl}/users/${user.id}`, {
        isActive: nextActive,
        active: nextActive,
        status: nextStatus.toUpperCase(),
      })
      .subscribe({
        next: () => {
          this.users.update((list) =>
            list.map((item) =>
              item.id === user.id ? { ...item, active: nextActive, status: nextStatus } : item
            )
          );
          this.showToast(
            nextActive ? `${user.name} has been enabled.` : `${user.name} has been disabled.`
          );
        },
        error: () => this.showToast('Could not update account status.', 'err'),
      });
  }

  toggleUserDisabled(user: AdminUserItem): void {
    this.toggleUserActive(user);
  }

  openAddUser(): void {
    this.newUser = { name: '', email: '', password: '', role: 'USER' };
    this.newUserForm = { ...this.newUser };
    this.userModalOpen.set(true);
    this.addUserOpen.set(true);
  }

  closeUserModal(): void {
    this.userModalOpen.set(false);
    this.addUserOpen.set(false);
  }

  closeAddUser(): void {
    this.closeUserModal();
  }

  createUser(): void {
    const payload = this.newUser.name || this.newUser.email || this.newUser.password
      ? this.newUser
      : this.newUserForm;

    if (!payload.name.trim() || !payload.email.trim() || !payload.password.trim()) {
      this.showToast('Please fill out name, email, and password.', 'err');
      return;
    }
    this.savingUser.set(true);
    this.creatingUser.set(true);
    this.http
      .post<any>(`${this.baseUrl}/users`, {
        name: payload.name.trim(),
        email: payload.email.trim(),
        password: payload.password,
        role: payload.role,
      })
      .subscribe({
        next: () => {
          this.savingUser.set(false);
          this.creatingUser.set(false);
          this.closeUserModal();
          this.showToast('New user account created.');
          this.loadUsers();
        },
        error: (err) => {
          this.savingUser.set(false);
          this.creatingUser.set(false);
          this.showToast(err?.error?.message ?? 'Failed to create user.', 'err');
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
            const ownerName =
              item.assignee?.name ||
              item.user?.name ||
              item.ownerName ||
              item.owner ||
              'User';
            const ownerEmail =
              item.assignee?.email ||
              item.user?.email ||
              item.assigneeEmail ||
              '';
            return {
              id: item.id ?? i + 1,
              title: item.title ?? 'Untitled Task',
              description: item.description ?? '',
              owner: ownerName,
              assigneeName: ownerName,
              assigneeEmail: ownerEmail,
              priority: p === 'high' ? 'High' : p === 'low' ? 'Low' : 'Medium',
              status: s === 'done' ? 'Done' : s === 'disabled' ? 'Disabled' : 'Pending',
              dueDate: due ? String(due).slice(0, 10) : '',
            } as AdminTaskItem;
          })
        );
      },
      error: () => this.showToast('Could not load tasks.', 'err'),
    });
  }

  markTaskDone(task: AdminTaskItem): void {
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

  toggleTaskDisable(task: AdminTaskItem): void {
    const nextStatus = task.status === 'Disabled' ? 'PENDING' : 'DISABLED';
    this.http
      .put<any>(`${this.baseUrl}/tasks/${task.id}`, {
        title: task.title,
        description: task.description ?? '',
        priority: task.priority.toUpperCase(),
        dueDate: task.dueDate || null,
        status: nextStatus,
      })
      .subscribe({
        next: () => {
          this.showToast(
            nextStatus === 'DISABLED'
              ? `"${task.title}" has been disabled.`
              : `"${task.title}" has been enabled.`
          );
          this.loadTasks();
        },
        error: () => this.showToast('Could not update task status.', 'err'),
      });
  }

  openNewTask(): void {
    this.editingTaskId = null;
    this.taskForm = {
      title: '',
      description: '',
      priority: 'MEDIUM',
      dueDate: '',
      assigneeId: null,
    };
    this.taskModalOpen.set(true);
  }

  openEditTask(task: AdminTaskItem): void {
    this.editingTaskId = task.id;
    this.taskForm = {
      title: task.title,
      description: task.description ?? '',
      priority: task.priority.toUpperCase(),
      dueDate: task.dueDate ?? '',
      assigneeId: null,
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
      ...(this.taskForm.assigneeId ? { assigneeId: Number(this.taskForm.assigneeId) } : {}),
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
      this.summaryLines.set(['There are no tasks in the workspace yet.']);
    } else {
      const high = list.filter((t) => t.priority === 'High' && t.status === 'Pending').length;
      const overdue = list.filter(
        (t) => t.status === 'Pending' && t.dueDate && new Date(t.dueDate) < new Date()
      ).length;
      this.summaryLines.set([
        `There are ${this.totalTasks()} total tasks: ${this.pendingTasks()} pending, ${this.doneTasks()} done, and ${this.disabledTasks()} disabled.`,
        `${high} high-priority task(s) are still pending.`,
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