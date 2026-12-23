# Frontend

React single-page application for taxpayer and tax-administration workflows. Routes are defined in `src/App.js`; unknown routes display a dedicated 404 page.

## Development

```powershell
npm install
npm start
```

The development server runs on `http://localhost:3000` by default. The `public/_redirects` file configures Netlify to serve the SPA entry point on direct route loads, allowing React Router to show its 404 page. `public/404.html` provides a standalone fallback on static hosts that support a custom 404 document. For other hosting providers, configure the equivalent SPA rewrite and/or custom 404 document. The API defaults to port `5000`.

## Checks

```powershell
npm test -- --watchAll=false
npm run build
```

This project uses Create React App. Review the browser console and test results; a successful static build does not validate API connectivity or role permissions.
