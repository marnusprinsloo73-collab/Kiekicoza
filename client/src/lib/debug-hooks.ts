// Enhanced React Hooks Debugging
console.log('🔍 Debug Hooks Logger Initialized');

// Track hook calls with detailed stack traces
const originalConsoleError = console.error;
console.error = (...args) => {
  const message = args.join(' ');
  
  if (message.includes('Invalid hook call') || message.includes('useState')) {
    console.group('🚨 REACT HOOKS ERROR DETECTED');
    console.error('Full Error Message:', message);
    console.error('Arguments:', args);
    console.error('Current URL:', window.location.href);
    console.error('User Agent:', navigator.userAgent);
    
    // Get detailed stack trace
    const stack = new Error().stack;
    console.error('Stack Trace:', stack);
    
    // Try to identify component
    const stackLines = stack?.split('\n') || [];
    const componentLines = stackLines.filter(line => 
      line.includes('.tsx') || line.includes('.jsx') || line.includes('Component')
    );
    console.error('Component Stack:', componentLines);
    
    // Check React version
    try {
      // @ts-ignore
      const reactVersion = window.React?.version || 'Not found';
      console.error('React Version:', reactVersion);
    } catch (e) {
      console.error('React Version Check Failed:', e);
    }
    
    console.groupEnd();
  }
  
  originalConsoleError.apply(console, args);
};

// Monitor component renders
const originalConsoleWarn = console.warn;
console.warn = (...args) => {
  const message = args.join(' ');
  
  if (message.includes('Warning:') && message.includes('hook')) {
    console.group('⚠️ REACT HOOK WARNING');
    console.warn('Warning Message:', message);
    console.warn('Stack:', new Error().stack);
    console.groupEnd();
  }
  
  originalConsoleWarn.apply(console, args);
};

// Log component mounting
console.log('🎯 Monitoring React component renders...');