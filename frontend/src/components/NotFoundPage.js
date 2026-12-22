import React from 'react';

const NotFoundPage = () => (
  <main className="container py-5 text-center" role="main">
    <p className="display-1 fw-bold text-primary mb-0" aria-hidden="true">
      404
    </p>
    <h1 className="h2 mt-3">Page not found</h1>
    <p className="text-muted mb-4">
      The page may have moved, or the address may be incorrect.
    </p>
    <a className="btn btn-primary" href="/">
      Return to home
    </a>
  </main>
);

export default NotFoundPage;
