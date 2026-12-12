import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private returnUrl: string | null = null;

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  isLoading = this.authService.isLoading;
  error = this.authService.error;

  ngOnInit(): void {
    const paramReturnUrl = this.route.snapshot.queryParams['returnUrl'];
    if (paramReturnUrl && !String(paramReturnUrl).includes('/auth/login')) {
      this.returnUrl = paramReturnUrl;
    }
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { email, password } = this.loginForm.value;

    this.authService.login({ email: email!, password: password! }).subscribe({
      next: (res: any) => {
        let storedUser: any = null;
        try {
          storedUser = JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          storedUser = null;
        }

        const role = String(
          res?.user?.role || res?.role || storedUser?.role || 'USER'
        ).toUpperCase();

        this.loginForm.reset();

        if (role === 'ADMIN') {
          this.router.navigate(['/admin'], { replaceUrl: true });
        } else {
          const target = this.returnUrl && this.returnUrl !== '/admin' ? this.returnUrl : '/tasks';
          this.router.navigateByUrl(target, { replaceUrl: true });
        }
      },
      error: (error) => {
        console.error('Login failed:', error);
      },
    });
  }

  get f() {
    return this.loginForm.controls;
  }
}