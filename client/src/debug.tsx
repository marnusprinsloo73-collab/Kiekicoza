import React from 'react';

export function DebugApp() {
  console.log('Debug component is rendering');
  
  return (
    <div style={{ padding: '20px', fontFamily: 'Arial' }}>
      <h1>Debug Mode - App is Loading</h1>
      <p>If you can see this, React is working correctly.</p>
      <p>Timestamp: {new Date().toISOString()}</p>
    </div>
  );
}