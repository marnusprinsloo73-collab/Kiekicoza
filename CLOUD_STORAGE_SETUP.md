# Cloud Storage Implementation Guide

## Overview

Your photo marketplace now supports both local file storage and AWS S3 cloud storage with automatic fallback. The system intelligently handles image uploads, thumbnails, and HEIC conversion while providing scalable cloud storage capabilities.

## Storage Providers

### Local Storage (Default)
- Files stored in `/uploads/` directory
- Automatic thumbnail generation
- HEIC to JPEG conversion
- Direct file serving via Express

### AWS S3 Cloud Storage
- Scalable cloud storage with global CDN
- Automatic thumbnail generation
- Public read access for photos
- HEIC to JPEG conversion
- Secure file deletion

## Configuration

### Environment Variables

Add these to your environment variables to enable AWS S3:

```bash
# Storage Configuration
STORAGE_PROVIDER=aws          # "local" or "aws"
AWS_REGION=us-east-1         # Your preferred AWS region
AWS_S3_BUCKET=your-bucket-name
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

### Local Development
```bash
# Use local storage (default)
STORAGE_PROVIDER=local
```

## AWS S3 Setup Instructions

### 1. Create S3 Bucket
1. Log in to AWS Console
2. Navigate to S3 service
3. Create new bucket with unique name
4. Enable public read access for photos
5. Configure CORS for web uploads

### 2. Create IAM User
1. Navigate to IAM service
2. Create new user with programmatic access
3. Attach policy with S3 permissions:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": [
                "s3:GetObject",
                "s3:PutObject",
                "s3:DeleteObject",
                "s3:PutObjectAcl"
            ],
            "Resource": "arn:aws:s3:::your-bucket-name/*"
        },
        {
            "Effect": "Allow",
            "Action": [
                "s3:ListBucket"
            ],
            "Resource": "arn:aws:s3:::your-bucket-name"
        }
    ]
}
```

### 3. Configure Bucket Policy
```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::your-bucket-name/*"
        }
    ]
}
```

## Features

### Automatic Image Processing
- **HEIC/HEIF Support**: Automatically converts to JPEG
- **Thumbnail Generation**: Creates 300x300px thumbnails
- **Quality Optimization**: Balances file size and quality
- **Multiple Formats**: Supports JPEG, PNG, WebP, HEIC

### Database Integration
- **Storage Metadata**: Tracks provider, keys, file size
- **URL Management**: Consistent URLs across providers
- **Migration Support**: Easy switching between providers

### API Endpoints

#### Storage Configuration
```http
GET /api/storage/config
```
Returns current storage provider and configuration.

#### Photo Upload
```http
POST /api/photos/upload
Content-Type: multipart/form-data
```
Uploads photos to configured storage provider.

#### Photo Deletion
```http
DELETE /api/photos/:id
```
Deletes photos from both database and storage.

## Migration Strategy

### From Local to Cloud
1. Set up AWS S3 bucket and credentials
2. Update environment variables
3. Restart application
4. New uploads automatically use cloud storage
5. Existing local files remain accessible

### Batch Migration (Optional)
Future enhancement to migrate existing local files to cloud storage while updating database references.

## Cost Considerations

### AWS S3 Pricing (Approximate)
- **Storage**: $0.023/GB/month
- **Requests**: $0.0004/1000 PUT requests
- **Data Transfer**: $0.09/GB (first 10TB free)

### Estimated Monthly Costs
- **1GB photos**: ~$0.025/month
- **100GB photos**: ~$2.50/month
- **1TB photos**: ~$25/month

## Security Features

- **Access Control**: Photos require authentication
- **Secure Deletion**: Complete removal from cloud storage
- **Path Sanitization**: Prevents directory traversal attacks
- **CORS Configuration**: Secure cross-origin requests

## Performance Benefits

### Cloud Storage Advantages
- **Global CDN**: Faster image loading worldwide
- **Infinite Scalability**: No server storage limits
- **Automatic Backups**: Built-in redundancy
- **Bandwidth Offloading**: Reduces server load

### Local Storage Advantages
- **Zero External Costs**: No cloud provider fees
- **Simple Deployment**: No external dependencies
- **Full Control**: Complete data ownership
- **Low Latency**: Direct file access

## Monitoring & Maintenance

### Health Checks
- Storage provider connectivity
- File upload success rates
- Image processing errors
- Cloud storage quota monitoring

### Error Handling
- Automatic fallback to local storage
- Comprehensive error logging
- Graceful degradation for uploads
- User-friendly error messages

Your photo marketplace now has enterprise-grade cloud storage capabilities with intelligent fallback and seamless provider switching.