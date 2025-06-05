const fs = require('fs');
const { createCanvas } = require('canvas');

// Fallback for basic icon creation without canvas dependency
const sizes = [16, 32, 72, 96, 128, 144, 152, 192, 384, 512];

// Create simple SVG icons that browsers can use
sizes.forEach(size => {
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#F39C12;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#E67E22;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="${size}" height="${size}" rx="${size * 0.16}" fill="url(#gradient)"/>
    <rect x="${size * 0.167}" y="${size * 0.375}" width="${size * 0.67}" height="${size * 0.42}" rx="${size * 0.08}" fill="#2C3E50"/>
    <circle cx="${size / 2}" cy="${size * 0.583}" r="${size * 0.167}" fill="#34495E"/>
    <circle cx="${size / 2}" cy="${size * 0.583}" r="${size * 0.125}" fill="#5D6D7E"/>
    <circle cx="${size / 2}" cy="${size * 0.583}" r="${size * 0.083}" fill="#2C3E50"/>
    <circle cx="${size / 2}" cy="${size * 0.583}" r="${size * 0.042}" fill="#1A252F"/>
    <rect x="${size * 0.375}" y="${size * 0.25}" width="${size * 0.25}" height="${size * 0.083}" rx="${size * 0.042}" fill="#2C3E50"/>
    <rect x="${size * 0.667}" y="${size * 0.438}" width="${size * 0.083}" height="${size * 0.042}" rx="${size * 0.021}" fill="#ECF0F1"/>
    <circle cx="${size * 0.75}" cy="${size * 0.5}" r="${size * 0.042}" fill="#95A5A6"/>
    <text x="${size / 2}" y="${size * 0.917}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${size * 0.094}" font-weight="bold" fill="white">KIEKI</text>
  </svg>`;
  
  fs.writeFileSync(`icon-${size}x${size}.svg`, svg);
});

console.log('SVG icons created successfully');
