# AuthFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.31.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

1. Three Main Modern Angular Features Used & Developer Experience (DX) Benefits
- Standalone Components: Used to structure the Angular 21 project (auth-frontend) and its feature views (login, register, verify-email, forgot-password, reset-password, dashboard) without relying on traditional NgModule boilerplate.
- Signals: Used for reactive state management across the app, keeping UI and auth state clear and lightweight.
- Functional Interceptors & Guards: Used to wire up HTTP interception (authInterceptor in provideHttpClient(withInterceptors([authInterceptor]))) and route protection cleanly through Angular's provider and routing configuration.
2. Signals vs. RxJS: Differences & When to Use Each
- Signals provide reactive state management for synchronous/current application state in the frontend.
- RxJS handles observable/asynchronous streams, such as subscribing to authService.login(...) calls (next, error) when communicating with the Node.js backend.Together in this project, RxJS drives the async HTTP requests while Signals manage reactive state.
3. Why Have Both an Auth Interceptor and an Error Interceptor?
- An auth interceptor (such as authInterceptor registered in app.config.ts) attaches authentication tokens consistently to outgoing HTTP requests rather than repeating token logic in every component or request.
- An error interceptor centralizes handling of HTTP errors across requests instead of duplicating failure handling throughout the app.
4. How Route Guards Improve Security and User Experience
- Security: Route guards protect restricted views like /dashboard so unauthenticated users cannot directly access protected routes.
- User Experience: When a logged-out user tries to visit /dashboard directly, they are redirected to /auth/login (and can be routed back to /dashboard after logging in), rather than hitting a broken page or dead end.
5. Lazy Loading & Performance Impact
- During ng serve, the feature views (register-component, reset-password-component, login-component, forgot-password-component, verify-email-component, and dashboard-component) were built as lazy chunk files rather than one giant initial bundle.
- Lazy loading keeps the initial bundle smaller (main.js and styles.css) and loads feature chunks when navigated to, improving initial load performance.
6. "Single Source of Truth" in AuthService
- AuthService centralizes authentication actions (such as login(...)) and auth state so components and guards rely on one consistent service rather than duplicating login/auth logic across the app.
7. Challenges Connecting Angular to the Node.js Backend & Solutions
- Folder & path confusion: Trying to cd professional-boilerplate from inside auth-frontend\auth-frontend failed (ENOENT / path not found), and checking package.json showed where projects actually lived; running ng serve in the Angular directory and starting the backend from its own directory in a separate terminal resolved this.
- Blank page on initial load (NG0908): The app rendered blank until <router-outlet /> was added to app.html and import 'zone.js'; was added at the top of main.ts after installing zone.js (while skipping @angular/animations due to Angular 21 peer dependency conflicts).
- TypeScript / form syntax issues: Fixed shorthand non-null assertions ({ email!, password! } -> { email: email!, password: password! }) in form submission and addressed outDir warnings in tsconfig.app.json.
- Double /api/api URL & CORS mismatch: Fixed apiUrl in environment.ts from http://localhost:3001/api/api to http://localhost:3001/api, and aligned the browser origin (http://localhost:4200) with the backend's Access-Control-Allow-Origin (http://localhost:4200) instead of opening on localhost:50659.
8. Adding a New Feature (e.g., User Profile Editing) Using These Patterns
- Create a lazy-loaded standalone feature component and route (protected with a route guard if it requires authentication).
- Add the profile API method(s) in a service using HttpClient so authInterceptor and environment apiUrl configuration apply automatically.
- Use reactive forms / Signals for form state, submit handling, and UI feedback, and test it end-to-end against the running Node.js backend.
9. Frontend Security Considerations
- Protected routes: Use route guards so /dashboard and other protected routes redirect unauthenticated users to login.
- Token & request handling: Use the HTTP auth interceptor (withInterceptors([authInterceptor])) to attach auth credentials consistently and use environment.ts / environment.prod.ts to separate dev and production URLs.
- CORS & origin alignment: Ensure requests come from allowed origins (http://localhost:4200) and rely on the Node.js backend to validate credentials, verify emails, handle password resets, and enforce authorization.
10. How This Demonstrates "Integrative Programming"
- It integrates an Angular 21 standalone frontend (http://localhost:4200) with a Node.js backend API (http://localhost:3001/api or 3000) to deliver complete end-to-end flows: registration, email verification via Ethereal links, login, forgot/reset password, and protected dashboard access.
- Getting them to work together required coordinating routing, HTTP interceptors, environment URLs, CORS headers, and running both services concurrently.

