Sentry: A tool that automatically captures and shows production errors with full context so you can fix bugs fast.

# Express + Sentry Integration - How It Works

## 1. Initialization (Lines 1-20)

**dotenv.config()** - Loads environment variables from `.env` file into `process.env` so you can access them.

**Sentry.init()** - This sets up Sentry with configuration:
- `dsn`: Your Sentry project URL (from `.env` file)
- `environment`: "development" or "production" 
- `release`: Version identifier for releases
- `serverName`: Server identifier
- `tracesSampleRate`: 1.0 in dev (100%), 0.1 in prod (10%)
- `ignoreErrors`: Errors to ignore (e.g., connection resets)
- `enabled`: Only true if DSN is set

## 2. Express Setup (Lines 22-37)

**Sentry Middleware (MUST be first):**
- `requestHandler()`: Wraps each request to capture context (URL, method, headers, IP)
- `tracingHandler()`: Creates performance traces for each request

**Express Middleware:**
- `express.json()`: Parses JSON request bodies

## 3. Request Flow Example

When a request comes in:

```
1. Request arrives → Sentry.requestHandler() captures request info
2. → Sentry.tracingHandler() starts performance tracking
3. → express.json() parses body if needed
4. → Route handler executes
5. If error → Sentry.errorHandler() captures it
6. → Final error handler sends safe response
```

## 4. Routes Explained

**GET /** - Lists all available endpoints.

**GET /success** - Returns `{ status: "ok" }`. No errors, so Sentry doesn't capture anything.

**GET /error** - Throws an error. Sentry automatically captures it because:
- The error bubbles up
- `Sentry.errorHandler()` catches it
- It's sent to Sentry with request context

**GET /async-error** - Async error handling:
- Uses `try/catch`
- Calls `next(err)` to pass the error to Express error handlers
- Sentry captures it the same way

**GET /manual-error** - Manual capture:
- Catches the error locally
- Calls `Sentry.captureException(err)` directly
- Sends a response without throwing

**GET /user-context** - Adds context:
- `Sentry.withScope()` creates a temporary scope
- Sets user info, tags, context, and breadcrumbs
- Captures a message with that scope
- Scope is discarded after the callback

**GET /performance** - Performance tracking:
- Simulates work (500ms + 300ms delays)
- Sentry measures the total time
- Shows up in Sentry Performance tab

## 5. Error Handling (Lines 119-131)

**Sentry.errorHandler()** (must be first):
- Catches errors from routes
- Captures them to Sentry
- Attaches the error ID to `res.sentry`
- Passes the error to the next handler

**Final error handler:**
- Catches any remaining errors
- Sends a safe JSON response (no sensitive info)
- Prevents error details from leaking to clients

## 6. How Sentry Captures Errors

**Automatic Capture:**
- Unhandled exceptions in routes
- Errors passed via `next(err)`
- Errors caught by `errorHandler()`

**Manual Capture:**
- `Sentry.captureException(error)` - explicit capture
- `Sentry.captureMessage(message, level)` - capture messages

**What Gets Sent:**
- Stack trace
- Request details (URL, method, headers, IP)
- User context (if set)
- Breadcrumbs (user actions)
- Tags and custom context
- Performance data

## 7. Real-World Example Flow

**User visits `/error`:**
1. Request → `requestHandler()` captures: `GET /error`, IP, headers
2. → Route throws `new Error("Test error...")`
3. → `errorHandler()` catches it
4. → Sentry receives: error message, stack trace, request context, user info (if any)
5. → Final handler sends `{ message: "Internal Server Error" }` to user
6. → You see the error in Sentry dashboard with full context

**User visits `/user-context`:**
1. Request → Sentry middleware captures request
2. → Route creates a scope with user info
3. → Captures a message with that scope
4. → Message appears in Sentry with user context attached
5. → Response sent to user

## 8. Why Middleware Order Matters

```
✅ CORRECT ORDER:
Sentry.requestHandler()  ← Must be first to wrap request
Sentry.tracingHandler()  ← Must be early to track performance
express.json()           ← Your app middleware
...routes...             ← Your routes
Sentry.errorHandler()    ← Must be before final handler
Final error handler      ← Last safety net
```

If Sentry middleware isn't first, it can't capture request context. If `errorHandler()` isn't before the final handler, errors won't be sent to Sentry.

## 9. Environment Variables

- `SENTRY_DSN`: Your Sentry project URL (required)
- `NODE_ENV`: "development" or "production" (affects sampling)
- `PORT`: Server port (defaults to 3000)

The code checks if `SENTRY_DSN` exists and warns if it's missing, so the app still runs without Sentry.

This setup captures errors automatically, tracks performance, and adds context to help debug issues in production.

