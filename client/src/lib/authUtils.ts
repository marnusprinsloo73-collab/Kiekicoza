export function isUnauthorizedError(error: any): boolean {
  if (!error) return false;
  
  // Check if it's a 401 status code error
  if (error.message && typeof error.message === 'string') {
    return error.message.includes('401') || error.message.includes('Unauthorized');
  }
  
  // Check if it's a response object with status
  if (error.response && error.response.status === 401) {
    return true;
  }
  
  // Check if it's a status code directly
  if (error.status === 401) {
    return true;
  }
  
  return false;
}