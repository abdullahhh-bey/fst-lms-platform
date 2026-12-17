import React from 'react';

export default function NotFound() {
  return <main style={{ maxWidth: 520, margin: '96px auto', padding: 20, fontFamily: 'system-ui, sans-serif' }}>
    <h1>Page not found</h1>
    <p>This address does not match a portal.</p>
    <a href="/">Back to the portal list</a>
  </main>;
}
