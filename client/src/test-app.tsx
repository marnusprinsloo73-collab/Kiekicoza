import { useState } from 'react';

function TestApp() {
  const [count, setCount] = useState(0);

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h1>Kieki Photo Marketplace - Test Mode</h1>
      <p>Application Status: Running</p>
      <button onClick={() => setCount(count + 1)}>
        Count: {count}
      </button>
      <div style={{ marginTop: '20px' }}>
        <h2>System Check</h2>
        <ul>
          <li>React: ✓ Working</li>
          <li>Hooks: ✓ Working</li>
          <li>State: ✓ Working</li>
        </ul>
      </div>
    </div>
  );
}

export default TestApp;