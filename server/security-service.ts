import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface SecurityScanResult {
  safe: boolean;
  threats: string[];
  fileHash: string;
  fileSize: number;
  metadata: FileMetadata;
  recommendations?: string[];
}

export interface FileMetadata {
  mimeType: string;
  extension: string;
  realMimeType: string;
  dimensions?: { width: number; height: number };
  hasExif: boolean;
  suspiciousHeaders: string[];
  entropy: number;
}

export class SecurityService {
  private quarantinePath: string;
  private maxFileSize: number;
  private allowedMimeTypes: Set<string>;
  private dangerousExtensions: Set<string>;

  constructor() {
    this.quarantinePath = path.join(process.cwd(), 'quarantine');
    this.maxFileSize = 50 * 1024 * 1024; // 50MB
    this.allowedMimeTypes = new Set([
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'image/gif'
    ]);
    this.dangerousExtensions = new Set([
      '.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.js',
      '.jar', '.php', '.asp', '.jsp', '.py', '.pl', '.sh', '.ps1'
    ]);

    // Ensure quarantine directory exists
    if (!fs.existsSync(this.quarantinePath)) {
      fs.mkdirSync(this.quarantinePath, { recursive: true });
    }
  }

  async scanFile(filePath: string, originalName: string): Promise<SecurityScanResult> {
    const fileBuffer = fs.readFileSync(filePath);
    const fileHash = this.calculateFileHash(fileBuffer);
    const fileSize = fileBuffer.length;
    const metadata = await this.analyzeFileMetadata(fileBuffer, originalName);
    
    const threats: string[] = [];
    const recommendations: string[] = [];

    // Basic security checks
    const basicChecks = this.performBasicSecurityChecks(fileBuffer, originalName, fileSize);
    threats.push(...basicChecks.threats);
    recommendations.push(...basicChecks.recommendations);

    // MIME type validation
    const mimeCheck = this.validateMimeType(metadata);
    if (!mimeCheck.valid) {
      threats.push(...mimeCheck.threats);
    }

    // File signature analysis
    const signatureCheck = this.analyzeFileSignature(fileBuffer);
    if (!signatureCheck.valid) {
      threats.push(...signatureCheck.threats);
    }

    // Entropy analysis (detect encrypted/packed content)
    const entropyCheck = this.analyzeEntropy(fileBuffer);
    if (!entropyCheck.valid) {
      threats.push(...entropyCheck.threats);
      recommendations.push('High entropy detected - file may contain compressed or encrypted data');
    }

    // Advanced threat detection
    const advancedThreats = await this.detectAdvancedThreats(fileBuffer, originalName);
    threats.push(...advancedThreats);

    // External virus scanning (if available)
    try {
      const virusScanResult = await this.performVirusScan(filePath);
      if (!virusScanResult.clean) {
        threats.push(...virusScanResult.threats);
      }
    } catch (error) {
      console.warn('Virus scan unavailable:', error);
      recommendations.push('External virus scan unavailable - consider manual verification');
    }

    const safe = threats.length === 0;

    // Quarantine if threats detected
    if (!safe) {
      await this.quarantineFile(filePath, fileHash, threats);
    }

    return {
      safe,
      threats,
      fileHash,
      fileSize,
      metadata,
      recommendations: recommendations.length > 0 ? recommendations : undefined
    };
  }

  private calculateFileHash(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  private async analyzeFileMetadata(buffer: Buffer, filename: string): Promise<FileMetadata> {
    const extension = path.extname(filename).toLowerCase();
    const mimeType = this.getMimeTypeFromExtension(extension);
    const realMimeType = this.detectRealMimeType(buffer);
    const hasExif = this.hasExifData(buffer);
    const suspiciousHeaders = this.detectSuspiciousHeaders(buffer);
    const entropy = this.calculateEntropy(buffer);

    let dimensions: { width: number; height: number } | undefined;
    
    // Extract image dimensions for supported formats
    if (mimeType.startsWith('image/')) {
      dimensions = this.extractImageDimensions(buffer, realMimeType);
    }

    return {
      mimeType,
      extension,
      realMimeType,
      dimensions,
      hasExif,
      suspiciousHeaders,
      entropy
    };
  }

  private performBasicSecurityChecks(buffer: Buffer, filename: string, fileSize: number): {
    threats: string[];
    recommendations: string[];
  } {
    const threats: string[] = [];
    const recommendations: string[] = [];

    // File size check
    if (fileSize > this.maxFileSize) {
      threats.push(`File size exceeds maximum allowed (${fileSize} > ${this.maxFileSize})`);
    }

    // Dangerous extension check
    const ext = path.extname(filename).toLowerCase();
    if (this.dangerousExtensions.has(ext)) {
      threats.push(`Dangerous file extension detected: ${ext}`);
    }

    // Null byte injection check
    if (filename.includes('\0')) {
      threats.push('Null byte injection detected in filename');
    }

    // Path traversal check
    if (filename.includes('..') || filename.includes('\\') || filename.includes('/')) {
      threats.push('Path traversal attempt detected');
    }

    // Suspicious filename patterns
    const suspiciousPatterns = [
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i,
      /\.(bat|cmd|exe|scr|pif|com)$/i,
      /^\.ht/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(filename)) {
        threats.push(`Suspicious filename pattern: ${filename}`);
        break;
      }
    }

    return { threats, recommendations };
  }

  private validateMimeType(metadata: FileMetadata): { valid: boolean; threats: string[] } {
    const threats: string[] = [];

    // Check if declared MIME type matches file content
    if (metadata.mimeType !== metadata.realMimeType) {
      threats.push(`MIME type mismatch: declared ${metadata.mimeType}, actual ${metadata.realMimeType}`);
    }

    // Check if MIME type is allowed
    if (!this.allowedMimeTypes.has(metadata.realMimeType)) {
      threats.push(`Unauthorized MIME type: ${metadata.realMimeType}`);
    }

    return { valid: threats.length === 0, threats };
  }

  private analyzeFileSignature(buffer: Buffer): { valid: boolean; threats: string[] } {
    const threats: string[] = [];
    const header = buffer.slice(0, 16);

    // Check for executable signatures
    const executableSignatures = [
      [0x4D, 0x5A], // PE executable
      [0x7F, 0x45, 0x4C, 0x46], // ELF
      [0xCA, 0xFE, 0xBA, 0xBE], // Java class
      [0xFE, 0xED, 0xFA, 0xCE], // Mach-O
      [0x50, 0x4B, 0x03, 0x04], // ZIP (could contain executables)
    ];

    for (const signature of executableSignatures) {
      if (this.matchesSignature(header, signature)) {
        threats.push('Executable file signature detected');
        break;
      }
    }

    // Check for script signatures
    const scriptSignatures = [
      '#!/bin/sh',
      '#!/bin/bash',
      '<?php',
      '<script',
      'javascript:',
      'vbscript:'
    ];

    const headerString = buffer.slice(0, 100).toString('ascii');
    for (const script of scriptSignatures) {
      if (headerString.toLowerCase().includes(script.toLowerCase())) {
        threats.push(`Script content detected: ${script}`);
      }
    }

    return { valid: threats.length === 0, threats };
  }

  private analyzeEntropy(buffer: Buffer): { valid: boolean; threats: string[] } {
    const entropy = this.calculateEntropy(buffer);
    const threats: string[] = [];

    // High entropy might indicate encryption, compression, or random data
    if (entropy > 7.5) {
      threats.push(`Unusually high entropy detected: ${entropy.toFixed(2)}`);
    }

    // Very low entropy might indicate padding or repetitive data
    if (entropy < 1.0) {
      threats.push(`Unusually low entropy detected: ${entropy.toFixed(2)}`);
    }

    return { valid: threats.length === 0, threats };
  }

  private async detectAdvancedThreats(buffer: Buffer, filename: string): Promise<string[]> {
    const threats: string[] = [];

    // Polyglot file detection (files that are valid in multiple formats)
    if (this.isPolyglotFile(buffer)) {
      threats.push('Polyglot file detected - valid in multiple formats');
    }

    // Steganography detection (basic)
    if (await this.detectSteganography(buffer)) {
      threats.push('Possible steganographic content detected');
    }

    // Metadata anomalies
    const metadataThreats = this.analyzeMetadataAnomalies(buffer);
    threats.push(...metadataThreats);

    return threats;
  }

  private async performVirusScan(filePath: string): Promise<{ clean: boolean; threats: string[] }> {
    const threats: string[] = [];

    try {
      // Try ClamAV if available
      const { stdout, stderr } = await execAsync(`clamscan --no-summary "${filePath}"`);
      
      if (stderr || stdout.includes('FOUND')) {
        const match = stdout.match(/: (.+) FOUND/);
        if (match) {
          threats.push(`Virus detected: ${match[1]}`);
        } else {
          threats.push('Virus or malware detected');
        }
      }
    } catch (error) {
      // ClamAV not available - check with simple pattern matching
      const simpleCheck = await this.performSimpleVirusCheck(filePath);
      threats.push(...simpleCheck.threats);
    }

    return { clean: threats.length === 0, threats };
  }

  private async performSimpleVirusCheck(filePath: string): Promise<{ threats: string[] }> {
    const threats: string[] = [];
    const buffer = fs.readFileSync(filePath);
    const content = buffer.toString('ascii', 0, Math.min(buffer.length, 10000));

    // Simple pattern matching for known malicious patterns
    const maliciousPatterns = [
      'eval(',
      'exec(',
      'system(',
      'shell_exec(',
      'passthru(',
      'file_get_contents(',
      'curl_exec(',
      'base64_decode(',
      'gzinflate(',
      'str_rot13(',
      'javascript:',
      'vbscript:',
      'onclick=',
      'onload=',
      'onerror='
    ];

    for (const pattern of maliciousPatterns) {
      if (content.toLowerCase().includes(pattern.toLowerCase())) {
        threats.push(`Suspicious pattern detected: ${pattern}`);
      }
    }

    return { threats };
  }

  private async quarantineFile(filePath: string, fileHash: string, threats: string[]): Promise<void> {
    const quarantineFilePath = path.join(this.quarantinePath, `${fileHash}.quarantine`);
    const metadataPath = path.join(this.quarantinePath, `${fileHash}.metadata.json`);

    // Move file to quarantine
    fs.copyFileSync(filePath, quarantineFilePath);
    fs.unlinkSync(filePath);

    // Save metadata
    const metadata = {
      originalPath: filePath,
      quarantineTime: new Date().toISOString(),
      threats,
      fileHash
    };

    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

    console.warn(`File quarantined: ${filePath} -> ${quarantineFilePath}`, threats);
  }

  // Utility methods
  private getMimeTypeFromExtension(ext: string): string {
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.heic': 'image/heic',
      '.heif': 'image/heif',
      '.gif': 'image/gif'
    };
    return mimeMap[ext] || 'application/octet-stream';
  }

  private detectRealMimeType(buffer: Buffer): string {
    const header = buffer.slice(0, 16);
    
    // JPEG
    if (header[0] === 0xFF && header[1] === 0xD8) return 'image/jpeg';
    
    // PNG
    if (header.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) {
      return 'image/png';
    }
    
    // WebP
    if (header.slice(0, 4).equals(Buffer.from('RIFF', 'ascii')) && 
        header.slice(8, 12).equals(Buffer.from('WEBP', 'ascii'))) {
      return 'image/webp';
    }
    
    // GIF
    if (header.slice(0, 6).equals(Buffer.from('GIF87a', 'ascii')) ||
        header.slice(0, 6).equals(Buffer.from('GIF89a', 'ascii'))) {
      return 'image/gif';
    }
    
    // HEIC/HEIF (simplified detection)
    if (buffer.includes(Buffer.from('ftyp', 'ascii'))) {
      const ftypIndex = buffer.indexOf(Buffer.from('ftyp', 'ascii'));
      const brand = buffer.slice(ftypIndex + 4, ftypIndex + 8).toString('ascii');
      if (['heic', 'heix', 'hevc', 'hevx'].includes(brand)) {
        return 'image/heic';
      }
    }

    return 'application/octet-stream';
  }

  private hasExifData(buffer: Buffer): boolean {
    return buffer.includes(Buffer.from('Exif', 'ascii'));
  }

  private detectSuspiciousHeaders(buffer: Buffer): string[] {
    const suspicious: string[] = [];
    const header = buffer.slice(0, 1024).toString('ascii');

    const suspiciousStrings = [
      'javascript:',
      'vbscript:',
      '<script',
      '<?php',
      'eval(',
      'exec(',
      'shell_exec('
    ];

    for (const str of suspiciousStrings) {
      if (header.toLowerCase().includes(str)) {
        suspicious.push(str);
      }
    }

    return suspicious;
  }

  private calculateEntropy(buffer: Buffer): number {
    const frequencies = new Array(256).fill(0);
    
    for (let i = 0; i < buffer.length; i++) {
      frequencies[buffer[i]]++;
    }

    let entropy = 0;
    for (let i = 0; i < 256; i++) {
      if (frequencies[i] > 0) {
        const probability = frequencies[i] / buffer.length;
        entropy -= probability * Math.log2(probability);
      }
    }

    return entropy;
  }

  private extractImageDimensions(buffer: Buffer, mimeType: string): { width: number; height: number } | undefined {
    try {
      // Basic dimension extraction - would need more sophisticated parsing for production
      if (mimeType === 'image/png') {
        // PNG IHDR chunk starts at byte 16
        if (buffer.length >= 24) {
          const width = buffer.readUInt32BE(16);
          const height = buffer.readUInt32BE(20);
          return { width, height };
        }
      } else if (mimeType === 'image/jpeg') {
        // JPEG dimension extraction is more complex - simplified version
        for (let i = 0; i < buffer.length - 9; i++) {
          if (buffer[i] === 0xFF && buffer[i + 1] === 0xC0) {
            const height = buffer.readUInt16BE(i + 5);
            const width = buffer.readUInt16BE(i + 7);
            return { width, height };
          }
        }
      }
    } catch (error) {
      console.warn('Failed to extract image dimensions:', error);
    }
    return undefined;
  }

  private matchesSignature(header: Buffer, signature: number[]): boolean {
    if (header.length < signature.length) return false;
    
    for (let i = 0; i < signature.length; i++) {
      if (header[i] !== signature[i]) return false;
    }
    
    return true;
  }

  private isPolyglotFile(buffer: Buffer): boolean {
    // Check if file has multiple valid format signatures
    const formats = [
      this.detectRealMimeType(buffer),
      // Add more format checks here
    ];

    // Simple polyglot detection - in practice this would be more sophisticated
    const header = buffer.toString('ascii', 0, 100);
    return header.includes('GIF') && header.includes('JFIF');
  }

  private async detectSteganography(buffer: Buffer): Promise<boolean> {
    // Basic LSB steganography detection
    if (buffer.length < 1000) return false;

    // Check for unusual patterns in least significant bits
    let suspiciousLSBs = 0;
    for (let i = 0; i < Math.min(1000, buffer.length); i++) {
      if ((buffer[i] & 1) !== (buffer[i + 1] & 1)) {
        suspiciousLSBs++;
      }
    }

    // If LSBs are too random, might indicate steganography
    return suspiciousLSBs > 600; // Threshold needs tuning
  }

  private analyzeMetadataAnomalies(buffer: Buffer): string[] {
    const anomalies: string[] = [];

    // Check for suspicious metadata sizes
    if (this.hasExifData(buffer)) {
      const exifStart = buffer.indexOf(Buffer.from('Exif', 'ascii'));
      if (exifStart !== -1) {
        // Look for unusually large EXIF data
        const exifSize = this.estimateExifSize(buffer, exifStart);
        if (exifSize > 65536) { // 64KB is quite large for EXIF
          anomalies.push('Unusually large EXIF data detected');
        }
      }
    }

    return anomalies;
  }

  private estimateExifSize(buffer: Buffer, start: number): number {
    // Simplified EXIF size estimation
    try {
      const endMarkers = [0xFF, 0xD9]; // JPEG end marker
      for (let i = start; i < buffer.length - 1; i++) {
        if (buffer[i] === endMarkers[0] && buffer[i + 1] === endMarkers[1]) {
          return i - start;
        }
      }
    } catch (error) {
      // Fallback estimation
    }
    return 0;
  }

  async getQuarantinedFiles(): Promise<Array<{ hash: string; metadata: any }>> {
    const files: Array<{ hash: string; metadata: any }> = [];
    
    if (!fs.existsSync(this.quarantinePath)) {
      return files;
    }

    const quarantineFiles = fs.readdirSync(this.quarantinePath);
    
    for (const file of quarantineFiles) {
      if (file.endsWith('.metadata.json')) {
        const hash = file.replace('.metadata.json', '');
        const metadataPath = path.join(this.quarantinePath, file);
        const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
        files.push({ hash, metadata });
      }
    }

    return files;
  }

  async releaseFromQuarantine(hash: string): Promise<boolean> {
    const quarantineFile = path.join(this.quarantinePath, `${hash}.quarantine`);
    const metadataFile = path.join(this.quarantinePath, `${hash}.metadata.json`);

    if (fs.existsSync(quarantineFile) && fs.existsSync(metadataFile)) {
      fs.unlinkSync(quarantineFile);
      fs.unlinkSync(metadataFile);
      return true;
    }

    return false;
  }
}

export const securityService = new SecurityService();