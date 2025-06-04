# Kieki Photo Ecommerce API Documentation

## Authentication Endpoints

### POST /api/auth/register
Register a new user account
- **Body**: `{ email, password, role, firstName?, lastName? }`
- **Response**: User object without password

### POST /api/auth/login
Authenticate user login
- **Body**: `{ email, password }`
- **Response**: User object without password

### POST /api/auth/logout
Logout current user session
- **Response**: Success message

### GET /api/auth/me
Get current authenticated user
- **Headers**: Requires session authentication
- **Response**: User object without password

## Event Management

### GET /api/events
Get all public events or filtered events
- **Query**: `isPublic` (boolean, optional)
- **Response**: Array of event objects

### GET /api/events/:id
Get specific event by ID
- **Response**: Event object

### POST /api/events
Create new event (photographer only)
- **Headers**: Requires authentication, photographer role
- **Body**: Event data
- **Response**: Created event object

### PATCH /api/events/:id
Update event (owner only)
- **Headers**: Requires authentication, photographer role
- **Body**: Partial event data
- **Response**: Updated event object

### DELETE /api/events/:id
Delete event (owner only)
- **Headers**: Requires authentication, photographer role
- **Response**: 204 No Content

## Photo Management

### GET /api/events/:eventId/photos
Get photos for specific event
- **Query**: `folderId` (number, optional)
- **Response**: Array of photo objects

### GET /api/photos/:id
Get specific photo by ID
- **Response**: Photo object

### POST /api/photos
Create new photo (photographer only)
- **Headers**: Requires authentication, photographer role
- **Body**: Photo data
- **Response**: Created photo object

### PATCH /api/photos/:id
Update photo (owner only)
- **Headers**: Requires authentication, photographer role
- **Body**: Partial photo data
- **Response**: Updated photo object

### DELETE /api/photos/:id
Delete photo (owner only)
- **Headers**: Requires authentication, photographer role
- **Response**: 204 No Content

### GET /api/photos/search
Advanced photo search with filters
- **Query**: `q, eventId, minPrice, maxPrice, tags`
- **Response**: Array of filtered photo objects

### POST /api/photos/:id/watermark
Add watermark to photo (owner only)
- **Headers**: Requires authentication, photographer role
- **Body**: `{ watermarkText, opacity? }`
- **Response**: Updated photo object

## Folder Management

### GET /api/events/:eventId/folders
Get folders for specific event
- **Response**: Array of folder objects

### POST /api/folders
Create new folder (photographer only)
- **Headers**: Requires authentication, photographer role
- **Body**: Folder data
- **Response**: Created folder object

## Shopping Cart

### GET /api/cart/:sessionId
Get cart contents for session
- **Response**: Cart object with photo details

### POST /api/cart/:sessionId/add
Add photo to cart
- **Body**: `{ photoId }`
- **Response**: Updated cart object

### DELETE /api/cart/:sessionId/remove/:photoId
Remove photo from cart
- **Response**: Updated cart object

### DELETE /api/cart/:sessionId
Clear entire cart
- **Response**: Success message

## Order Management

### POST /api/orders
Create new order
- **Body**: Order data
- **Response**: Created order object

### GET /api/orders/:id
Get specific order by ID
- **Response**: Order object

### GET /api/orders/user/:email
Get orders for specific user email
- **Response**: Array of order objects

### PATCH /api/orders/:id
Update order status
- **Body**: Partial order data
- **Response**: Updated order object

### POST /api/checkout
Process checkout and create order
- **Body**: `{ sessionId, buyerEmail, buyerName, paymentMethod? }`
- **Response**: Order object with download links

## Download Management

### GET /api/orders/:orderId/downloads
Get download links for order
- **Response**: Array of download objects

### GET /api/download/:downloadUrl
Validate and process download
- **Response**: Photo and download information

## File Upload

### POST /api/upload
Upload photo files (photographer only)
- **Headers**: Requires authentication, photographer role
- **Body**: Form data with photo files
- **Response**: Array of uploaded file information

## Analytics

### GET /api/users/:userId/stats
Get user dashboard statistics
- **Headers**: Requires authentication (own stats only)
- **Response**: Statistics object with events, photos, and revenue data

## Error Responses

All endpoints return appropriate HTTP status codes:
- 200: Success
- 201: Created
- 204: No Content
- 400: Bad Request
- 401: Unauthorized
- 403: Forbidden
- 404: Not Found
- 500: Internal Server Error

Error responses include a JSON object with an `error` field describing the issue.